'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { getProjectResources, getProjectCostRollup } from '@/lib/resources/project-resources';

export async function listProjectResources(projectId: string, opts?: { manualOnly?: boolean }) {
  const supabase = createAdminClient();
  let q = supabase.from('resources').select('*').eq('project_id', projectId).eq('is_active', true);
  if (opts?.manualOnly) q = q.is('hsd_id', null);
  const { data, error } = await q.order('category').order('name');
  if (error) return { ok: false as const, error: error.message, data: [] };
  return { ok: true as const, data: data ?? [] };
}

export async function updateResource(projectId: string, resourceId: string, updates: { name?: string; std_rate?: number; unit?: string }) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const patch: any = {};
    if (updates.name !== undefined) patch.name = updates.name.trim();
    if (updates.std_rate !== undefined) patch.std_rate = Number(updates.std_rate) || 0;
    if (updates.unit !== undefined) patch.unit = updates.unit.trim() || null;

    if (Object.keys(patch).length === 0) return { ok: false, error: 'No updates provided' };

    const admin = createAdminClient();
    const { error } = await admin.from('resources').update(patch).eq('id', resourceId).eq('project_id', projectId);
    if (error) return { ok: false, error: error.message };

    revalidatePath(`/settings/projects/${projectId}/resources`);
    revalidatePath('/resources');
    return { ok: true };
  } catch (err: any) { return { ok: false, error: err.message }; }
}

export async function deleteResource(projectId: string, resourceId: string) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();
    const { count } = await admin.from('assignments').select('id', { count: 'exact', head: true }).eq('resource_id', resourceId);

    if (count && count > 0) return { ok: false, error: `Resource masih dipakai di ${count} assignment.` };

    const { error } = await admin.from('resources').update({ is_active: false }).eq('id', resourceId).eq('project_id', projectId);
    if (error) return { ok: false, error: error.message };

    revalidatePath(`/settings/projects/${projectId}/resources`);
    return { ok: true };
  } catch (err: any) { return { ok: false, error: err.message }; }
}

export async function getProjectCostRollupAction(projectId: string) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return { ok: false, error: access.error };

  const data = await getProjectCostRollup(projectId);
  return { ok: true, data };
}

export async function syncProjectResources(projectId: string) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();
    const { data: tasks } = await admin.from('task_resources').select('task_id').eq('project_id', projectId);
    const uniqueTaskIds = Array.from(new Set((tasks || []).map((t: any) => t.task_id)));

    let processed = 0;
    for (const taskId of uniqueTaskIds) {
      const { error } = await admin.rpc('sync_task_resources_to_assignments', { p_task_id: taskId });
      if (!error) processed++;
    }

    revalidatePath(`/settings/projects/${projectId}/resources`);
    revalidatePath('/resources');
    return { ok: true, processed, total: uniqueTaskIds.length };
  } catch (err: any) { return { ok: false, error: err.message }; }
}

export async function updateResourceCapacity(projectId: string, resourceId: string, maxUnits: number) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();
    const { error } = await admin.from('resources').update({ max_units: Number(maxUnits) || 100 }).eq('id', resourceId).eq('project_id', projectId);
    if (error) return { ok: false, error: error.message };

    revalidatePath('/resources/graph');
    revalidatePath(`/settings/projects/${projectId}/resources`);
    return { ok: true };
  } catch (err: any) { return { ok: false, error: err.message }; }
}

export async function addManualResource(input: { projectId: string; name: string; category: 'upah' | 'bahan' | 'alat'; unit: string; stdRate: number; source: 'manual' | 'sewa' | 'jasa'; }) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const supabase = createAdminClient();
  const { error } = await supabase.from('resources').insert({ project_id: input.projectId, name: input.name, category: input.category, unit: input.unit, std_rate: input.stdRate, source: input.source, is_active: true });
  if (error) return { ok: false, error: error.message };

  revalidatePath('/resources');
  return { ok: true };
}

export async function bulkDeleteResources(resourceIds: string[]) {
  if (!resourceIds.length) return { ok: true, deleted: 0 };
  const supabase = createAdminClient();
  const { error } = await supabase.from('resources').update({ is_active: false }).in('id', resourceIds);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/resources');
  return { ok: true, deleted: resourceIds.length };
}

export async function getResourceAssignments(resourceId: string) {
  const supabase = createAdminClient();
  const { data } = await supabase.from('assignments').select('id, task_id, units, source, tasks(task_code, name)').eq('resource_id', resourceId);
  return data ?? [];
}

export async function getAssignmentsByHsdId(projectId: string, hsdId: string) {
  const supabase = createAdminClient();
  const { data: res } = await supabase.from('resources').select('id').eq('project_id', projectId).eq('hsd_id', hsdId);
  if (!res?.length) return [];
  const ids = res.map((r: any) => r.id);
  const { data } = await supabase.from('assignments').select('id, task_id, units, source, tasks(task_code, name)').in('resource_id', ids);
  return data ?? [];
}
