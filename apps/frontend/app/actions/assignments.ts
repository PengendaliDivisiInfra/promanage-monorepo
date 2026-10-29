'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { getTaskAssignments, getTaskCostSummary } from '@/lib/resources/assignments';

// ============================================================
// LIST
// ============================================================
export async function listTaskAssignments(taskId: string, mode: 'plan' | 'actual' = 'plan') {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated', data: [], summary: null };

  const admin = createAdminClient();
  const { data: task } = await (admin.from('tasks') as any)
    .select('project_id').eq('id', taskId).single();
  if (!task) return { ok: false, error: 'Task tidak ditemukan', data: [], summary: null };

  const access = await assertProjectAccess(user.id, task.project_id, 'viewer');
  if (!access.ok) return { ok: false, error: access.error, data: [], summary: null };

  const [data, summary] = await Promise.all([
    getTaskAssignments(taskId, mode),
    getTaskCostSummary(taskId, mode),
  ]);
  return { ok: true, data, summary };
}

// ============================================================
// UPSERT (edit units / work_hours / notes)
// ============================================================
export async function updateAssignment(
  assignmentId: string,
  updates: { units?: number; work_hours?: number; notes?: string },
) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: existing } = await (admin.from('assignments') as any)
      .select('id, task_id, source, tasks:task_id (project_id)')
      .eq('id', assignmentId)
      .single();
    if (!existing) return { ok: false, error: 'Assignment tidak ditemukan' };

    const projectId = (existing as any).tasks?.project_id;
    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const patch: any = {};
    if (updates.units !== undefined) patch.units = Number(updates.units) || 0;
    if (updates.work_hours !== undefined) patch.work_hours = Number(updates.work_hours) || 0;
    if (updates.notes !== undefined) patch.notes = updates.notes || null;
    // Edit dari user = pindah source ke manual
    if (existing.source === 'ahsp_auto') patch.source = 'manual';

    const { error } = await (admin.from('assignments') as any)
      .update(patch)
      .eq('id', assignmentId);
    if (error) return { ok: false, error: error.message };

    revalidatePath('/tasks');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// ADD (tambah assignment manual ke task)
// ============================================================
export async function addTaskAssignment(
  taskId: string,
  resourceId: string,
  units: number,
  workHours: number,
) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: task } = await (admin.from('tasks') as any)
      .select('project_id').eq('id', taskId).single();
    if (!task) return { ok: false, error: 'Task tidak ditemukan' };

    const access = await assertProjectAccess(user.id, task.project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    // Cek resource milik project yang sama
    const { data: res } = await (admin.from('resources') as any)
      .select('id').eq('id', resourceId).eq('project_id', task.project_id).maybeSingle();
    if (!res) return { ok: false, error: 'Resource tidak ditemukan di project ini' };

    const { error } = await (admin.from('assignments') as any)
      .upsert({
        task_id: taskId,
        resource_id: resourceId,
        units: Number(units) || 0,
        work_hours: Number(workHours) || 0,
        effort_driven: false,
        source: 'manual',
      }, { onConflict: 'task_id,resource_id' });
    if (error) return { ok: false, error: error.message };

    revalidatePath('/tasks');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// DELETE
// ============================================================
export async function deleteAssignment(assignmentId: string) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: existing } = await (admin.from('assignments') as any)
      .select('id, task_id, source, tasks:task_id (project_id)')
      .eq('id', assignmentId)
      .single();
    if (!existing) return { ok: false, error: 'Assignment tidak ditemukan' };

    const projectId = (existing as any).tasks?.project_id;
    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    if (existing.source === 'ahsp_auto') {
      return { ok: false, error: 'Assignment otomatis dari AHSP. Klik "Reset ke AHSP" untuk restore semua.' };
    }

    const { error } = await (admin.from('assignments') as any)
      .delete()
      .eq('id', assignmentId);
    if (error) return { ok: false, error: error.message };

    revalidatePath('/tasks');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// RESET to AHSP (hapus semua manual + re-explode)
// ============================================================
export async function resetTaskToAHSP(taskId: string) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: task } = await (admin.from('tasks') as any)
      .select('project_id, ahsp_id, volume').eq('id', taskId).single();
    if (!task) return { ok: false, error: 'Task tidak ditemukan' };

    const access = await assertProjectAccess(user.id, task.project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    if (!task.ahsp_id || !task.volume) {
      return { ok: false, error: 'Task belum punya AHSP + Volume' };
    }

    // Hapus semua assignment (auto + manual)
    await (admin.from('assignments') as any).delete().eq('task_id', taskId);

    // Re-explode via RPC
    const { error } = await (admin.rpc as any)('sync_task_resources_to_assignments', {
      p_task_id: taskId,
    });
    if (error) return { ok: false, error: error.message };

    revalidatePath('/tasks');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// LIST project resources untuk picker di AddResourceDialog
// ============================================================
export async function listProjectResourcesForPicker(projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return [];

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return [];

  const admin = createAdminClient();
  const { data } = await (admin.from('resources') as any)
    .select('id, code, name, category, unit, std_rate, source')
    .eq('project_id', projectId)
    .eq('is_active', true)
    .order('category', { ascending: true })
    .order('code', { ascending: true });

  return data || [];
}
// ============================================================
// GET SUMMARY COST BREAKDOWN — untuk summary task & project goal
// Return: direct children + aggregated resources dari semua descendant
// ============================================================
export async function getSummaryCostBreakdown(taskId: string) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();

    // 1. Get target task
    const { data: task } = await (admin.from('tasks') as any)
      .select('id, project_id, task_code, name, wbs, is_summary, outline_level')
      .eq('id', taskId)
      .single();
    if (!task) return { ok: false, error: 'Task tidak ditemukan' };

    const access = await assertProjectAccess(user.id, task.project_id, 'viewer');
    if (!access.ok) return { ok: false, error: access.error };

    // 2. Get all project tasks
    const { data: allTasks } = await (admin.from('tasks') as any)
      .select('id, task_code, name, wbs, parent_task_id, is_summary, outline_level, cost')
      .eq('project_id', task.project_id)
      .order('wbs', { ascending: true });

    if (!allTasks) return { ok: false, error: 'Tasks fetch failed' };

    // 3. Build children map (parent_task_id + WBS fallback)
    const taskById: Record<string, any> = {};
    allTasks.forEach((t: any) => { taskById[t.id] = t; });

    const childrenMap: Record<string, string[]> = {};
    allTasks.forEach((t: any) => {
      if (t.parent_task_id) {
        if (!childrenMap[t.parent_task_id]) childrenMap[t.parent_task_id] = [];
        childrenMap[t.parent_task_id].push(t.id);
      }
    });
    // WBS fallback
    allTasks.forEach((t: any) => {
      if (t.parent_task_id || !t.wbs) return;
      const parts = String(t.wbs).split('.');
      if (parts.length <= 1) return;
      const parentWbs = parts.slice(0, -1).join('.');
      const parent = allTasks.find((p: any) => p.wbs === parentWbs);
      if (parent) {
        if (!childrenMap[parent.id]) childrenMap[parent.id] = [];
        if (!childrenMap[parent.id].includes(t.id)) childrenMap[parent.id].push(t.id);
      }
    });

    // 4. Collect ALL descendants (recursive)
    function collectDescendants(id: string, acc: string[] = []): string[] {
      const children = childrenMap[id] || [];
      children.forEach((cid) => {
        acc.push(cid);
        collectDescendants(cid, acc);
      });
      return acc;
    }
    const descendantIds = collectDescendants(taskId);
    const allIds = [taskId, ...descendantIds];

    // 5. Get assignments untuk semua id (target + descendants)
    const { data: assigns } = await (admin.from('assignments') as any)
      .select(`
        task_id, units,
        resource:resources (id, code, name, category, unit, std_rate)
      `)
      .in('task_id', allIds);

    // 6. Cost per leaf task (fallback manual cost untuk leaf tanpa assignment)
    const leafCost: Record<string, { total: number; upah: number; bahan: number; alat: number }> = {};
    (assigns || []).forEach((a: any) => {
      const r = a.resource;
      if (!r) return;
      const cost = (Number(a.units) || 0) * (Number(r.std_rate) || 0);
      if (!leafCost[a.task_id]) leafCost[a.task_id] = { total: 0, upah: 0, bahan: 0, alat: 0 };
      leafCost[a.task_id].total += cost;
      if (r.category === 'Upah') leafCost[a.task_id].upah += cost;
      else if (r.category === 'Bahan') leafCost[a.task_id].bahan += cost;
      else if (r.category === 'Alat') leafCost[a.task_id].alat += cost;
    });

    // Fallback manual cost untuk leaf tanpa assignment
    allTasks.forEach((t: any) => {
      const hasKids = (childrenMap[t.id] || []).length > 0;
      if (hasKids || t.is_summary) return;
      if (!leafCost[t.id]) {
        const manual = Number(t.cost) || 0;
        if (manual > 0) leafCost[t.id] = { total: manual, upah: 0, bahan: 0, alat: 0 };
      }
    });

    // 7. Rollup cost per task (recursive)
    const rollupCache: Record<string, { total: number; upah: number; bahan: number; alat: number }> = {};
    function rollup(id: string): { total: number; upah: number; bahan: number; alat: number } {
      if (rollupCache[id]) return rollupCache[id];
      const t = taskById[id];
      if (!t) return { total: 0, upah: 0, bahan: 0, alat: 0 };
      const hasKids = (childrenMap[id] || []).length > 0;
      const isSum = hasKids || t.is_summary;
      if (!isSum) {
        const c = leafCost[id] || { total: 0, upah: 0, bahan: 0, alat: 0 };
        rollupCache[id] = c;
        return c;
      }
      const result = { total: 0, upah: 0, bahan: 0, alat: 0 };
      (childrenMap[id] || []).forEach((cid) => {
        const childCost = rollup(cid);
        result.total += childCost.total;
        result.upah += childCost.upah;
        result.bahan += childCost.bahan;
        result.alat += childCost.alat;
      });
      rollupCache[id] = result;
      return result;
    }

    // 8. Direct children breakdown
    const directChildIds = childrenMap[taskId] || [];
    const totalCost = rollup(taskId).total;
    const children = directChildIds.map((cid) => {
      const child = taskById[cid];
      const childCost = rollup(cid);
      return {
        id: cid,
        task_code: child?.task_code || '',
        name: child?.name || '',
        wbs: child?.wbs || '',
        outline_level: child?.outline_level || 0,
        is_summary: !!child?.is_summary || (childrenMap[cid] || []).length > 0,
        cost: childCost.total,
        percent: totalCost > 0 ? (childCost.total / totalCost) * 100 : 0,
      };
    }).sort((a, b) => (a.wbs || '').localeCompare(b.wbs || ''));

    // 9. Aggregated resources dari SEMUA descendants
    const resAgg: Record<string, { code: string; name: string; category: string; unit: string; std_rate: number; total_units: number; total_cost: number; task_count: Set<string> }> = {};
    (assigns || []).forEach((a: any) => {
      const r = a.resource;
      if (!r) return;
      const key = r.code || r.id;
      if (!resAgg[key]) {
        resAgg[key] = {
          code: r.code || '',
          name: r.name || '',
          category: r.category || 'Bahan',
          unit: r.unit || '',
          std_rate: Number(r.std_rate) || 0,
          total_units: 0,
          total_cost: 0,
          task_count: new Set(),
        };
      }
      resAgg[key].total_units += Number(a.units) || 0;
      resAgg[key].total_cost += (Number(a.units) || 0) * (Number(r.std_rate) || 0);
      resAgg[key].task_count.add(a.task_id);
    });

    const resources = Object.values(resAgg).map((r) => ({
      code: r.code,
      name: r.name,
      category: r.category,
      unit: r.unit,
      std_rate: r.std_rate,
      total_units: r.total_units,
      total_cost: r.total_cost,
      task_count: r.task_count.size,
    })).sort((a, b) => (a.category || '').localeCompare(b.category || '') || (a.code || '').localeCompare(b.code || ''));

    const totals = rollup(taskId);

    return {
      ok: true,
      task: {
        id: task.id,
        task_code: task.task_code,
        name: task.name,
        is_summary: task.is_summary,
      },
      children,
      resources,
      totals,
      descendant_count: descendantIds.length,
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}