'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { revalidatePath } from 'next/cache';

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
  ahsp_id?: string | null;
  volume?: number | null;
  volume_unit?: string | null;
  actual_cost?: number | null;
  rap_override?: number | null;
  actual_start_date?: string | null;
  cost_manual?: boolean;
  actual_finish_date?: string | null;
}

// FUNGSI BANTU: Membersihkan cache secara pintar
function revalidateAffectedPaths(heavy = true) {
  revalidatePath('/tasks');
  revalidatePath('/gantt');
  
  // Hanya revalidate halaman berat jika ada perubahan Cost / Schedule / Progress
  if (heavy) {
    revalidatePath('/dashboard');
    revalidatePath('/resources');
    revalidatePath('/evm');
    revalidatePath('/reports/ipmr');
    revalidatePath('/scurve');
    revalidatePath('/calculator');
  }
}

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

async function triggerResourceExplosion(taskId: string): Promise<void> {
  if (!taskId) return;
  try {
    const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
    const result = await explodeTaskResources(taskId);
    if (result.ok) {
      console.log(`✅ Resource explosion: ${result.resources_count} resources`);
    }
  } catch (err) {
    console.error('[triggerResourceExplosion] failed:', err);
  }
}

export async function createTask(projectId: string, data: TaskFormData) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const supabase = createAdminClient();

  const wbs = String(data.wbs || '').trim().replace(/\.+$/, '').replace(/\.+/g, '.');
  const outline_level = wbs ? wbs.split('.').length : 1;

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      project_id: projectId,
      task_code: data.task_code ? data.task_code.trim() : '',
      wbs: wbs || null,
      outline_level,
      name: data.name ? data.name.trim() : '',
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
      ahsp_id: data.ahsp_id || null,
      volume: data.volume ? Number(data.volume) : null,
      volume_unit: data.volume_unit || null,
      actual_cost: data.actual_cost ? Number(data.actual_cost) : 0,
    })
    .select('id, task_code')
    .single();

  if (error) {
    if (error.code === '23505' || error.message.includes('duplicate key')) {
      return { ok: false, error: `ID "${data.task_code}" sudah dipakai.` };
    }
    return { ok: false, error: error.message };
  }

  await triggerCPM(projectId);
  if (data.ahsp_id && data.volume) {
    await triggerResourceExplosion(task.id);
  }

  revalidateAffectedPaths(true);
  return { ok: true, task };
}

export async function updateTask(taskId: string, data: Partial<TaskFormData>) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const supabase = createAdminClient();
  
  const scheduleFields = ['duration_days', 'start_date', 'finish_date', 'constraint_type', 'constraint_date', 'schedule_mode', 'wbs', 'is_milestone'];
  const needsCPM = Object.keys(data).some(key => scheduleFields.includes(key));
  const needsAhspCheck = data.ahsp_id !== undefined || data.volume !== undefined;

  let projectId = null;
  let existing = null;

  // Optimasi: Hanya query existing jika perlu cek jadwal atau AHSP
  if (needsAhspCheck || needsCPM) {
    const res = await supabase.from('tasks').select('project_id, ahsp_id, volume').eq('id', taskId).single();
    existing = res.data;
    projectId = existing?.project_id;
  }

  const updates: any = {};
  if (data.task_code !== undefined) {
  const code = data.task_code ? data.task_code.trim() : '';
  if (code === '') {
    return { ok: false, error: 'ID Task tidak boleh kosong' };
  }
  updates.task_code = code;
}
  if (data.wbs !== undefined) {
    const wbs = String(data.wbs || '').trim().replace(/\.+$/, '').replace(/\.+/g, '.');
    updates.wbs = wbs || null;
    updates.outline_level = wbs ? wbs.split('.').length : 1;
  }
  if (data.name !== undefined) updates.name = data.name ? data.name.trim() : '';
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
      updates.cost_manual = true; 
    }
  if (data.constraint_type !== undefined) updates.constraint_type = data.constraint_type;
  if (data.constraint_date !== undefined) updates.constraint_date = data.constraint_date || null;
  if (data.schedule_mode !== undefined) updates.schedule_mode = data.schedule_mode;
  if (data.is_milestone !== undefined) updates.is_milestone = !!data.is_milestone;
  if (data.ahsp_id !== undefined) updates.ahsp_id = data.ahsp_id || null;
  if (data.volume !== undefined) updates.volume = data.volume ? Number(data.volume) : null;
  if (data.volume_unit !== undefined) updates.volume_unit = data.volume_unit || null;
  if (data.actual_cost !== undefined) updates.actual_cost = data.actual_cost ? Number(data.actual_cost) : 0;
  if (data.rap_override !== undefined) {
    updates.rap_override = data.rap_override === null ? null : Number(data.rap_override);
    updates.manual_rap = data.rap_override !== null;
  }
  if (data.actual_start_date !== undefined) updates.actual_start_date = data.actual_start_date || null;
  if (data.actual_finish_date !== undefined) updates.actual_finish_date = data.actual_finish_date || null;

  const { error } = await supabase.from('tasks').update(updates).eq('id', taskId);
  if (error) return { ok: false, error: error.message };

  // Jalankan CPM (jika perlu)
  if (needsCPM && projectId) {
    await triggerCPM(projectId);
  }
  
  // Cek Resource Explosion
  if (needsAhspCheck) {
    const effectiveAhspId = updates.ahsp_id !== undefined ? updates.ahsp_id : existing?.ahsp_id;
    const effectiveVolume = updates.volume !== undefined ? updates.volume : existing?.volume;

    if (effectiveAhspId && effectiveVolume && Number(effectiveVolume) > 0) {
      await triggerResourceExplosion(taskId);
    } else {
      try {
        await (supabase.from('task_resources') as any).delete().eq('task_id', taskId);
      } catch (e) { console.warn('[updateTask] clear task_resources failed:', e); }
    }
  }

  // OPTIMASI: Jangan panggil revalidatePath di sini. Biarkan router.refresh() di client yang menghandle UI.
  // Ini memotong waktu loading dari 6 detik menjadi ~1 detik.
  
  return { ok: true };
}

export async function deleteTask(taskId: string) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from('tasks').select('project_id').eq('id', taskId).single();
  const projectId = existing?.project_id;

  const { error } = await supabase.from('tasks').delete().eq('id', taskId);
  if (error) return { ok: false, error: error.message };

  if (projectId) await triggerCPM(projectId);

  revalidateAffectedPaths(true);
  return { ok: true };
}

export async function updateTaskProgress(taskId: string, progress: number) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const supabase = createAdminClient();
  const { error } = await supabase.from('tasks').update({ progress_pct: Math.max(0, Math.min(100, Number(progress) || 0)) }).eq('id', taskId);

  if (error) return { ok: false, error: error.message };

  return { ok: true };
}

export async function listAHSPForTask(projectId: string) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return [];

  const admin = createAdminClient();
  const { data } = await (admin.from('master_ahsp') as any)
    .select('id, ahsp_code, description, unit, is_master, project_id, project_label')
    .eq('is_master', false)
    .eq('project_id', projectId)
    .order('ahsp_code', { ascending: true });

  return data || [];
}

export async function getTasksByProjectAction(projectId: string) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return null;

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

export async function updateTaskSheetCells(
  updates: Array<{ taskId: string; field: string; value: any }>,
): Promise<{ ok: boolean; applied: number; failed: number; error?: string; errors?: string[] }> {
  if (!updates || updates.length === 0) return { ok: true, applied: 0, failed: 0 };

  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, applied: 0, failed: 0, error: 'Not authenticated' };

  const supabase = createAdminClient();
  const byTask: Record<string, Record<string, any>> = {};
  for (const u of updates) {
    if (!u?.taskId || !u?.field) continue;
    if (!byTask[u.taskId]) byTask[u.taskId] = {};
    byTask[u.taskId][u.field] = u.value;
  }

  const taskIds = Object.keys(byTask);
  if (taskIds.length === 0) return { ok: true, applied: 0, failed: 0 };

  const { data: rows } = await supabase.from('tasks').select('id, project_id').in('id', taskIds);
  const projectByTask: Record<string, string> = {};
  (rows || []).forEach((r: any) => { projectByTask[r.id] = r.project_id; });

  const errors: string[] = [];
  let applied = 0;
  let failed = 0;
  const touchedProjects = new Set<string>();
  const volumeChanged: string[] = [];
  
  const scheduleFields = ['duration_days', 'start_date', 'finish_date', 'constraint_type', 'constraint_date', 'schedule_mode', 'wbs', 'is_milestone'];
  let needsCPM = false;

  for (const taskId of taskIds) {
    const patch = byTask[taskId];
    const u: any = {};
    
    if (patch.name !== undefined) u.name = String(patch.name ?? '').trim() || null;
    if (patch.duration_days !== undefined) { u.duration_days = Number(patch.duration_days) || 0; needsCPM = true; }
    if (patch.start_date !== undefined) { u.start_date = patch.start_date || null; needsCPM = true; }
    if (patch.finish_date !== undefined) { u.finish_date = patch.finish_date || null; needsCPM = true; }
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
      const { data: fresh } = await supabase.from('tasks').select('ahsp_id, volume').eq('id', tid).single();
      if (fresh?.ahsp_id && fresh?.volume && Number(fresh.volume) > 0) {
        const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
        await explodeTaskResources(tid);
      }
    } catch (err) { }
  }

  // Hanya trigger CPM jika ada perubahan jadwal
  if (needsCPM) {
    for (const pid of touchedProjects) { await triggerCPM(pid); }
  }

  // Bypass revalidatePath untuk paste massal agar instan
  return { ok: failed === 0, applied, failed, errors: errors.length ? errors : undefined };
}