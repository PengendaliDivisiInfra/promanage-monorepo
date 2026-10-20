'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import type {
  ObsTaskRow,
  DistinctObsCode,
  BulkAssignInput,
} from '@/lib/ipmr/types-obs-codes';

// ============================================================
// List tasks untuk bulk assign
// ============================================================
export async function listTasksForObsAssign(projectId: string): Promise<ObsTaskRow[]> {
  try {
    // Read-only -- konsisten dengan buildWbsPerformanceData yang pakai admin client
    // tanpa assertProjectAccess. Halaman sudah diproteksi oleh getCurrentProject() + auth.
    const admin = createAdminClient();
    const { data, error } = await (admin.from('tasks') as any)
      .select('id, wbs, name, outline_level, is_summary, obs_code, obs_name')
      .eq('project_id', projectId)
      .order('wbs', { ascending: true });

    if (error) {
      console.error('[listTasksForObsAssign] error:', error.message);
      return [];
    }

    return (data || []) as ObsTaskRow[];
  } catch (err) {
    console.error('[listTasksForObsAssign]', err);
    return [];
  }
}

// ============================================================
// List distinct OBS codes (untuk autocomplete / referensi)
// ============================================================
export async function listDistinctObsCodes(projectId: string): Promise<DistinctObsCode[]> {
  try {
    const admin = createAdminClient();
    const { data } = await (admin.from('tasks') as any)
      .select('obs_code, obs_name')
      .eq('project_id', projectId)
      .not('obs_code', 'is', null);

    const map = new Map<string, DistinctObsCode>();
    (data || []).forEach((r: any) => {
      const code = String(r.obs_code || '').trim();
      if (!code) return;
      const existing = map.get(code);
      if (existing) {
        existing.task_count += 1;
        if (!existing.obs_name && r.obs_name) existing.obs_name = r.obs_name;
      } else {
        map.set(code, {
          obs_code: code,
          obs_name: r.obs_name || null,
          task_count: 1,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.obs_code.localeCompare(b.obs_code));
  } catch (err) {
    console.error('[listDistinctObsCodes]', err);
    return [];
  }
}

// ============================================================
// Bulk assign obs_code + obs_name ke banyak task sekaligus
// ============================================================
export async function bulkAssignObs(
  input: BulkAssignInput
): Promise<{ ok: boolean; updated?: number; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Unauthorized' };

    const access = await assertProjectAccess(user.id, input.project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    if (!input.task_ids || input.task_ids.length === 0) {
      return { ok: false, error: 'Tidak ada task dipilih' };
    }

    const code = String(input.obs_code || '').trim();
    if (!code) return { ok: false, error: 'OBS Code wajib diisi' };
    if (code.length > 50) return { ok: false, error: 'OBS Code maksimal 50 karakter' };

    const name = String(input.obs_name || '').trim();

    const admin = createAdminClient();
    const { error } = await (admin.from('tasks') as any)
      .update({
        obs_code: code,
        obs_name: name || null,
        cam_name: input.cam_name,
        updated_at: new Date().toISOString(),
      })
      .in('id', input.task_ids)
      .eq('project_id', input.project_id);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/settings/projects/' + input.project_id + '/obs-codes');
    revalidatePath('/reports/ipmr/' + input.project_id + '/obs');
    revalidatePath('/tasks');

    return { ok: true, updated: input.task_ids.length };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}

// ============================================================
// Clear obs_code dari banyak task
// ============================================================
export async function clearObsFromTasks(
  projectId: string,
  taskIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Unauthorized' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    if (!taskIds || taskIds.length === 0) {
      return { ok: false, error: 'Tidak ada task dipilih' };
    }

    const admin = createAdminClient();
    const { error } = await (admin.from('tasks') as any)
      .update({
        obs_code: null,
        obs_name: null,
        cam_name: null,
        updated_at: new Date().toISOString(),
      })
      .in('id', taskIds)
      .eq('project_id', projectId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/settings/projects/' + projectId + '/obs-codes');
    revalidatePath('/reports/ipmr/' + projectId + '/obs');

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}