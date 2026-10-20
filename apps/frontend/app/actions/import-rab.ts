'use server';

// ============================================================================
// IMPORT RAB FROM EXCEL (Fase 8.f)
// ============================================================================

import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { revalidatePath } from 'next/cache';
import type { ParsedRABRow } from '@/lib/import/types';

interface ImportResult {
  ok: boolean;
  imported?: number;
  updated?: number;
  skipped?: number;
  error?: string;
}

export async function importRABToTasks(
  projectId: string,
  rows: ParsedRABRow[],
  options: { overwrite: boolean }
): Promise<ImportResult> {
  try {
    // 1. Auth
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    // 2. Access guard
    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();

    // 3. Cek existing tasks di project ini (by task_code)
    const { data: existing } = await (admin.from('tasks') as any)
      .select('id, task_code, name')
      .eq('project_id', projectId);

    const existingMap = new Map<string, { id: string; name: string }>();
    (existing || []).forEach((t: any) => {
      existingMap.set(String(t.task_code), { id: t.id, name: t.name });
    });

    // 4. Prepare insert vs update
    const toInsert: any[] = [];
    const toUpdate: any[] = [];
    const today = new Date().toISOString().split('T')[0];

    for (const row of rows) {
      const taskCode = `T${row.wbs_code}`;
      const existingTask = existingMap.get(taskCode);

      if (existingTask) {
        if (options.overwrite) {
          toUpdate.push({
            id: existingTask.id,
            name: row.uraian,
            outline_level: row.outline_level,
          });
        }
        // else: skip
      } else {
        toInsert.push({
          project_id: projectId,
          task_code: taskCode,            // REQUIRED: unique per project
          wbs: row.wbs_code,              // schema pakai 'wbs', bukan 'wbs_code'
          name: row.uraian,
          outline_level: row.outline_level,
          duration_days: 1,
          start_date: today,
          finish_date: today,
          schedule_mode: 'auto',
          constraint_type: 'ASAP',
          progress_pct: 0,
          physical_progress_pct: 0,
          priority: 'medium',
          is_summary: false,
          is_milestone: false,
          is_critical: false,
          is_active: true,
        });
      }
    }

    // 5. Bulk insert
    if (toInsert.length > 0) {
      const { error: insertErr } = await (admin.from('tasks') as any).insert(toInsert);
      if (insertErr) return { ok: false, error: `Insert gagal: ${insertErr.message}` };
    }

    // 6. Bulk update (kalau overwrite)
    let updatedCount = 0;
    if (toUpdate.length > 0) {
      for (const upd of toUpdate) {
        const { id, ...patch } = upd;
        const { error: updErr } = await (admin.from('tasks') as any)
          .update(patch)
          .eq('id', id);
        if (updErr) return { ok: false, error: `Update ${patch.wbs_code}: ${updErr.message}` };
        updatedCount++;
      }
    }

    // 7. Revalidate
    revalidatePath('/tasks');
    revalidatePath('/gantt');

    return {
      ok: true,
      imported: toInsert.length,
      updated: updatedCount,
      skipped: rows.length - toInsert.length - toUpdate.length,
    };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Unknown error' };
  }
}

/**
 * Get master AHSP untuk auto-match di client
 */
export async function getMasterAHSPForMatching() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated', data: [] };

    const admin = createAdminClient();
    const { data: profile } = await (admin.from('profiles') as any)
      .select('org_id').eq('id', user.id).single();
    if (!profile?.org_id) return { ok: false, error: 'No org', data: [] };

    const { data } = await (admin.from('master_ahsp') as any)
      .select('id, ahsp_code, description')
      .eq('org_id', profile.org_id)
      .order('ahsp_code', { ascending: true })
      .limit(2000);

    return { ok: true, data: data || [] };
  } catch (err: any) {
    return { ok: false, error: err.message, data: [] };
  }
}