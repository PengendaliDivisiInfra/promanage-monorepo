'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { revalidatePath } from 'next/cache';
import type { Database } from '@/lib/supabase/types';

// type TaskUpdate = Database['public']['Tables']['tasks']['Update']; // (regenerate Supabase types diperlukan)
type TaskUpdate = any;

export interface TaskFormData {
  task_code: string;
  wbs?: string;
  name: string;
  duration_days: number;
  start_date?: string;
  finish_date?: string;
  progress_pct?: number;
  priority?: string;
  assignee?: string;
  tags?: string[];
  notes?: string;
  cost?: number;
  constraint_type?: string;
  constraint_date?: string | null;
  schedule_mode?: string;
  is_milestone?: boolean;
  // Fase 7: AHSP + Volume
  ahsp_id?: string | null;
  volume?: number | null;
  volume_unit?: string | null;
  // Fase C: Actual Cost
  actual_cost?: number | null;
  rap_override?: number | null;
  // Session 31: actual progress dates (untuk Gantt dual bar)
  actual_start_date?: string | null;
  cost_manual?: boolean;
  actual_finish_date?: string | null;
}

// ============================================================
// HELPER: Auto-trigger CPM
// ============================================================
async function triggerCPM(projectId: string): Promise<void> {
  if (!projectId) return;
  try {
    const { recalculateSchedule } = await import('./cpm');
    const cpmResult = await recalculateSchedule(projectId);
    if (cpmResult.ok) {
      console.log(`✅ CPM auto-recalculated. Duration: ${cpmResult.project_duration} days`);
    }
  } catch (err) {
    console.error('[triggerCPM] failed:', err);
  }
}

// ============================================================
// HELPER: Auto-trigger Resource Explosion
// ============================================================
async function triggerResourceExplosion(taskId: string): Promise<void> {
  if (!taskId) return;
  try {
    const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
    const result = await explodeTaskResources(taskId);
    if (result.ok) {
      console.log(`✅ Resource explosion: ${result.resources_count} resources`);
    } else {
      console.warn(`⚠️ Resource explosion skipped: ${result.error}`);
    }
  } catch (err) {
    console.error('[triggerResourceExplosion] failed:', err);
  }
}

// ============================================================
// CREATE TASK
// ============================================================
export async function createTask(projectId: string, data: TaskFormData) {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const wbs = String(data.wbs || '').trim().replace(/\.+$/, '').replace(/\.+/g, '.');
  const outline_level = wbs ? wbs.split('.').length : 1;

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      project_id: projectId,
      task_code: data.task_code.trim(),
      wbs: wbs || null,
      outline_level,
      name: data.name.trim(),
      duration_days: Number(data.duration_days) || 0,
      start_date: data.start_date || null,
      finish_date: data.finish_date || null,
      progress_pct: Number(data.progress_pct) || 0,
      priority: data.priority || 'medium',
      assignee: data.assignee || null,
      tags: data.tags || [],
      notes: data.notes || null,
      cost: Number(data.cost) || 0,
      constraint_type: data.constraint_type || 'ASAP',
      schedule_mode: data.schedule_mode || 'auto',
      is_milestone: !!data.is_milestone,
      // Fase 7
      ahsp_id: data.ahsp_id || null,
      volume: data.volume ? Number(data.volume) : null,
      volume_unit: data.volume_unit || null,
      // Fase C
      actual_cost: data.actual_cost ? Number(data.actual_cost) : 0,
    })
    .select('id, task_code')
    .single();

  if (error) {
    console.error('[createTask]', error.message);
    if (error.code === '23505' || error.message.includes('duplicate key')) {
      return { ok: false, error: `ID "${data.task_code}" sudah dipakai.` };
    }
    return { ok: false, error: error.message };
  }

  // Auto-trigger CPM + Resource Explosion
  await triggerCPM(projectId);
  if (data.ahsp_id && data.volume) {
    await triggerResourceExplosion(task.id);
  }

  revalidatePath('/tasks');
  revalidatePath('/gantt');
  revalidatePath('/dashboard');
  revalidatePath('/resources');
  return { ok: true, task };
}

// ============================================================
// UPDATE TASK
// ============================================================
export async function updateTask(taskId: string, data: Partial<TaskFormData>) {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const { data: existing } = await supabase
    .from('tasks')
    .select('project_id')
    .eq('id', taskId)
    .single();

  const projectId = existing?.project_id;

  const updates: any = {};
  if (data.task_code !== undefined) updates.task_code = data.task_code.trim();
  if (data.wbs !== undefined) {
    const wbs = String(data.wbs || '').trim().replace(/\.+$/, '').replace(/\.+/g, '.');
    updates.wbs = wbs || null;
    updates.outline_level = wbs ? wbs.split('.').length : 1;
  }
  if (data.name !== undefined) updates.name = data.name.trim();
  if (data.duration_days !== undefined) updates.duration_days = Number(data.duration_days) || 0;
  if (data.start_date !== undefined) updates.start_date = data.start_date || null;
  if (data.finish_date !== undefined) updates.finish_date = data.finish_date || null;
  if (data.progress_pct !== undefined) updates.progress_pct = Number(data.progress_pct) || 0;
  if (data.priority !== undefined) updates.priority = data.priority;
  if (data.assignee !== undefined) updates.assignee = data.assignee || null;
  if (data.tags !== undefined) updates.tags = data.tags;
  if (data.notes !== undefined) updates.notes = data.notes || null;
  if (data.cost !== undefined) {
      updates.cost = Number(data.cost) || 0;
      updates.cost_manual = true; // Session 32: mark manual, skip auto-recompute
    }
  if (data.constraint_type !== undefined) updates.constraint_type = data.constraint_type;
    if (data.constraint_date !== undefined) updates.constraint_date = data.constraint_date || null;
  if (data.schedule_mode !== undefined) updates.schedule_mode = data.schedule_mode;
  if (data.is_milestone !== undefined) updates.is_milestone = !!data.is_milestone;
  // Fase 7
  if (data.ahsp_id !== undefined) updates.ahsp_id = data.ahsp_id || null;
  if (data.volume !== undefined) updates.volume = data.volume ? Number(data.volume) : null;
  if (data.volume_unit !== undefined) updates.volume_unit = data.volume_unit || null;
  // Fase C
  if (data.actual_cost !== undefined) updates.actual_cost = data.actual_cost ? Number(data.actual_cost) : 0;
    if (data.rap_override !== undefined) {
      updates.rap_override = data.rap_override === null ? null : Number(data.rap_override);
      updates.manual_rap = data.rap_override !== null;
    }
    if (data.actual_start_date !== undefined) updates.actual_start_date = data.actual_start_date || null;
    if (data.actual_finish_date !== undefined) updates.actual_finish_date = data.actual_finish_date || null;

  const { error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', taskId);

  if (error) {
    console.error('[updateTask]', error.message);
    return { ok: false, error: error.message };
  }

  // Auto-trigger
  if (projectId) await triggerCPM(projectId);
  // Fetch fresh state (post-update) untuk decide explosion.
  // Fix: trigger juga jalan kalau hanya volume yang berubah (bukan ahsp_id).
  const { data: freshTask } = await supabase.from('tasks').select('ahsp_id, volume').eq('id', taskId).single();
  if (freshTask?.ahsp_id && freshTask?.volume && Number(freshTask.volume) > 0) {
    await triggerResourceExplosion(taskId);
  } else {
    // Clear task_resources kalau AHSP/volume sudah tidak ada
    try {
      await (supabase.from('task_resources') as any).delete().eq('task_id', taskId);
    } catch (e) { console.warn('[updateTask] clear task_resources failed:', e); }
  }

  revalidatePath('/tasks');
  revalidatePath('/gantt');
  revalidatePath('/dashboard');
  revalidatePath('/resources');
  return { ok: true };
}

// ============================================================
// DELETE TASK
// ============================================================
export async function deleteTask(taskId: string) {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const { data: existing } = await supabase
    .from('tasks')
    .select('project_id')
    .eq('id', taskId)
    .single();

  const projectId = existing?.project_id;

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId);

  if (error) return { ok: false, error: error.message };

  if (projectId) await triggerCPM(projectId);

  revalidatePath('/tasks');
  revalidatePath('/gantt');
  revalidatePath('/dashboard');
  revalidatePath('/resources');
  return { ok: true };
}

// ============================================================
// UPDATE TASK PROGRESS
// ============================================================
export async function updateTaskProgress(taskId: string, progress: number) {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const { error } = await supabase
    .from('tasks')
    .update({ progress_pct: Math.max(0, Math.min(100, Number(progress) || 0)) })
    .eq('id', taskId);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/tasks');
  revalidatePath('/dashboard');
  return { ok: true };
}

// ============================================================
// LIST AHSP untuk dropdown Task (master + working copy project)
// ============================================================
export async function listAHSPForTask(projectId: string) {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('org_id').eq('id', user.id).single();
  if (!profile?.org_id) return [];

  // Task HARUS assign ke Working Copy, bukan Master langsung.
  // Master = reference; Working Copy = yang disesuaikan per-project.
  // Filter ketat: is_master=false + project_id=<aktif>.
  // (Working copy dari master global punya org_id=NULL, jadi tidak difilter org_id.)
  const { data } = await (admin.from('master_ahsp') as any)
    .select('id, ahsp_code, description, unit, is_master, project_id, project_label')
    .eq('is_master', false)
    .eq('project_id', projectId)
    .order('ahsp_code', { ascending: true });

  return data || [];
}

// ============================================================
// Session 26 FIX — getTasksByProjectAction (CSR lazy /gantt)
// Dynamic import supaya tidak sentuh import section di top
// ============================================================
export async function getTasksByProjectAction(projectId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    // Cek super admin — pakai admin client untuk bypass RLS
    const { isSuperAdmin } = await import('@/lib/auth/project-access');
    const isSuper = await isSuperAdmin(user.id);

    if (!isSuper) {
      const access = await assertProjectAccess(user.id, projectId, 'member');
      if (!access.ok) return null;
    }

    const { getTasksByProject } = await import('@/lib/supabase/tasks');
    return await getTasksByProject(projectId, isSuper);
  } catch (err) {
    console.error('[getTasksByProjectAction]', err);
    return null;
  }
}

// ============================================================
// SESSION 40R — Batch update untuk Task Sheet (paste / formula bar)
// ============================================================
export async function updateTaskSheetCells(
  updates: Array<{ taskId: string; field: string; value: any }>,
): Promise<{ ok: boolean; applied: number; failed: number; error?: string; errors?: string[] }> {
  if (!updates || updates.length === 0) return { ok: true, applied: 0, failed: 0 };

  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, applied: 0, failed: 0, error: 'Not authenticated' };

  const byTask: Record<string, Record<string, any>> = {};
  for (const u of updates) {
    if (!u?.taskId || !u?.field) continue;
    if (!byTask[u.taskId]) byTask[u.taskId] = {};
    byTask[u.taskId][u.field] = u.value;
  }

  const taskIds = Object.keys(byTask);
  if (taskIds.length === 0) return { ok: true, applied: 0, failed: 0 };

  const { data: rows } = await supabase
    .from('tasks').select('id, project_id').in('id', taskIds);
  const projectByTask: Record<string, string> = {};
  (rows || []).forEach((r: any) => { projectByTask[r.id] = r.project_id; });

  const errors: string[] = [];
  let applied = 0;
  let failed = 0;
  const touchedProjects = new Set<string>();
  const volumeChanged: string[] = [];

  for (const taskId of taskIds) {
    const patch = byTask[taskId];
    const u: any = {};
    if (patch.name !== undefined) u.name = String(patch.name ?? '').trim() || null;
    if (patch.duration_days !== undefined) u.duration_days = Number(patch.duration_days) || 0;
    if (patch.start_date !== undefined) u.start_date = patch.start_date || null;
    if (patch.finish_date !== undefined) u.finish_date = patch.finish_date || null;
    if (patch.actual_start_date !== undefined) u.actual_start_date = patch.actual_start_date || null;
    if (patch.actual_finish_date !== undefined) u.actual_finish_date = patch.actual_finish_date || null;
    if (patch.actual_cost !== undefined) u.actual_cost = Number(patch.actual_cost) || 0;
    if (patch.progress_pct !== undefined) u.progress_pct = Math.max(0, Math.min(100, Number(patch.progress_pct) || 0));
    if (patch.priority !== undefined) u.priority = patch.priority || 'medium';
    if (patch.assignee !== undefined) u.assignee = patch.assignee || null;
    if (patch.volume !== undefined) {
      u.volume = patch.volume == null ? null : Number(patch.volume);
      if (u.volume !== null && u.volume > 0) volumeChanged.push(taskId);
    }

    if (Object.keys(u).length === 0) continue;

    const { error } = await supabase.from('tasks').update(u).eq('id', taskId);
    if (error) {
      failed++;
      errors.push(`${taskId}: ${error.message}`);
    } else {
      applied++;
      const pid = projectByTask[taskId];
      if (pid) touchedProjects.add(pid);
    }
  }

  for (const tid of volumeChanged) {
    try {
      const { data: fresh } = await supabase.from('tasks')
        .select('ahsp_id, volume').eq('id', tid).single();
      if (fresh?.ahsp_id && fresh?.volume && Number(fresh.volume) > 0) {
        const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
        await explodeTaskResources(tid);
      }
    } catch (err) {
      console.warn('[updateTaskSheetCells] explosion failed:', err);
    }
  }

  for (const pid of touchedProjects) {
    await triggerCPM(pid);
  }

  revalidatePath('/tasks');
  revalidatePath('/gantt');
  revalidatePath('/dashboard');
  revalidatePath('/resources');

  return {
    ok: failed === 0,
    applied,
    failed,
    errors: errors.length ? errors : undefined,
  };
}