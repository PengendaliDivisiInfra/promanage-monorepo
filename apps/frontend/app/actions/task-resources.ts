'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { assertProjectAccess } from '@/lib/auth/project-access';
import {
  explodeTaskResources,
  rollupProjectResources,
  explodeAllProjectTasks,
} from '@/lib/ahsp/resource-explosion';

// ============================================================
// ASSIGN AHSP + VOLUME ke task → auto-explode
// ============================================================
export async function assignAHSPToTask(
  taskId: string,
  ahspId: string | null,
  volume: number | null,
  volumeUnit?: string,
) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: task } = await (admin.from('tasks') as any)
      .select('id, project_id').eq('id', taskId).single();
    if (!task) return { ok: false, error: 'Task tidak ditemukan' };

    const access = await assertProjectAccess(user.id, task.project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    // Update task
    const { error: updErr } = await (admin.from('tasks') as any)
      .update({
        ahsp_id: ahspId || null,
        volume: volume !== null ? Number(volume) : null,
        volume_unit: volumeUnit || null,
      })
      .eq('id', taskId);
    if (updErr) return { ok: false, error: updErr.message };

    // Auto-explode
    let exploded: any = null;
    if (ahspId && volume && Number(volume) > 0) {
      exploded = await explodeTaskResources(taskId);
    } else {
      // Hapus resource lama kalau AHSP/volume dihapus
      await (admin.from('task_resources') as any).delete().eq('task_id', taskId);
    }

    revalidatePath('/tasks');
    revalidatePath('/resources');
    revalidatePath(`/settings/projects/${task.project_id}`);

    return {
      ok: true,
      exploded_count: exploded?.resources_count || 0,
      explode_error: exploded?.ok === false ? exploded.error : undefined,
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// GET RESOURCES satu task
// ============================================================
export async function getTaskResources(taskId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return null;

  const admin = createAdminClient();
  const { data: task } = await (admin.from('tasks') as any)
    .select('project_id').eq('id', taskId).single();
  if (!task) return null;

  const access = await assertProjectAccess(user.id, task.project_id, 'viewer');
  if (!access.ok) return null;

  const { data } = await (admin.from('task_resources') as any)
    .select('id, component_type, coefficient, volume, total_native, native_unit, total_normalized, normalized_unit, conversion_factor, hsd:master_hsd(code, name, category)')
    .eq('task_id', taskId)
    .order('component_type')
    .order('hsd(code)');
  return data || [];
}

// ============================================================
// GET ROLLUP project (semua task → total resource)
// ============================================================
export async function getProjectResourceRollup(projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return null;

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return null;

  return rollupProjectResources(projectId);
}

// ============================================================
// RECALCULATE semua task di project (massal)
// ============================================================
export async function recalculateProjectResources(projectId: string) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const result = await explodeAllProjectTasks(projectId);

    revalidatePath('/resources');
    revalidatePath(`/settings/projects/${projectId}`);

    return {
      ok: true,
      processed: result.processed,
      failed: result.failed,
      errors: result.errors,
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// RECALCULATE BATCH (Session 40L) — client-loop, hindari Worker 1102
// ============================================================
export async function recalculateTaskBatch(taskIds: string[]) {
  try {
    if (!taskIds || taskIds.length === 0) {
      return { ok: true, processed: 0, failed: 0, errors: [] as string[] };
    }
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated', processed: 0, failed: taskIds.length };

    const admin = createAdminClient();
    const { data: firstTask } = await (admin.from('tasks') as any)
      .select('project_id').eq('id', taskIds[0]).single();
    if (!firstTask) return { ok: false, error: 'Task tidak ditemukan', processed: 0, failed: taskIds.length };

    const access = await assertProjectAccess(user.id, firstTask.project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error, processed: 0, failed: taskIds.length };

    let processed = 0;
    let failed = 0;
    const errors: string[] = [];
    for (const taskId of taskIds) {
      const r = await explodeTaskResources(taskId);
      if (r.ok) processed++;
      else { failed++; if (errors.length < 3) errors.push(r.error || 'unknown'); }
    }

    revalidatePath('/resources');
    revalidatePath(`/settings/projects/${firstTask.project_id}`);
    return { ok: true, processed, failed, errors };
  } catch (err: any) {
    return { ok: false, error: err.message, processed: 0, failed: taskIds.length };
  }
}