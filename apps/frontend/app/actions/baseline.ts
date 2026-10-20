'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';

export async function saveBaseline(
  projectId: string,
  slot: number,
  name: string,
  description?: string | null,
) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();

    // Snapshot tasks
    const { data: tasks } = await (admin.from('tasks') as any)
      .select('id, task_code, name, wbs, start_date, finish_date, duration_days, cost, progress_pct, is_critical')
      .eq('project_id', projectId)
      .order('wbs', { ascending: true });

    const snapshot = {
      captured_at: new Date().toISOString(),
      task_count: (tasks || []).length,
      tasks: tasks || [],
    };

    // Upsert baseline_slots (unique on project_id + slot)
    const { error } = await (admin.from('baseline_slots') as any)
      .upsert({
        project_id: projectId,
        slot,
        name,
        description: description || null,
        snapshot_data: snapshot,
        created_by: user.id,
        is_active: false,
      }, { onConflict: 'project_id,slot' });

    if (error) return { ok: false, error: error.message };

    // Populate tasks.baseline_* for Gantt ghost bars
    if (tasks && (tasks as any[]).length > 0) {
      for (const t of (tasks as any[])) {
        await (admin.from('tasks') as any)
          .update({
            baseline_start: t.start_date,
            baseline_finish: t.finish_date,
            baseline_cost: t.cost || 0,
          })
          .eq('id', t.id);
      }
    }

    revalidatePath('/baseline');
    revalidatePath('/gantt');
    return { ok: true, task_count: snapshot.task_count };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function deleteBaseline(projectId: string, slotId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();
    const { error } = await (admin.from('baseline_slots') as any)
      .delete()
      .eq('id', slotId)
      .eq('project_id', projectId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/baseline');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
