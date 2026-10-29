'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';

async function clearCurrentProjectCookieIfMatch(projectId: string) {
  const cookieStore = await cookies();
  const current = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;
  if (current === projectId) {
    cookieStore.delete(CURRENT_PROJECT_COOKIE);
  }
}

async function assertOwner(supabase: any, projectId: string, userId: string) {
  const { data } = await supabase
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .maybeSingle();
  if (!data || data.role !== 'owner') {
    return { ok: false, error: 'Hanya owner yang dapat menghapus project' };
  }
  return { ok: true };
}

export async function softDeleteProject(projectId: string, notes?: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const access = await assertOwner(supabase, projectId, user.id);
  if (!access.ok) return access;

  const { data: proj } = await (supabase as any)
    .from('projects')
    .select('name')
    .eq('id', projectId)
    .single();
  if (!proj) return { ok: false, error: 'Project not found' };

  const { count } = await (supabase as any)
    .from('tasks')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId);

  const { error } = await (supabase as any)
    .from('projects')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', projectId);
  if (error) return { ok: false, error: error.message };

  await (supabase as any).from('project_deletion_log').insert({
    project_id: projectId,
    project_name: proj.name,
    deleted_by: user.id,
    mode: 'soft',
    task_count: count ?? 0,
    notes: notes ?? null,
  });

  await clearCurrentProjectCookieIfMatch(projectId);

  revalidatePath('/dashboard');
  revalidatePath('/settings/projects');
  return { ok: true, mode: 'soft' };
}

export async function hardDeleteProject(projectId: string, notes?: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const access = await assertOwner(supabase, projectId, user.id);
  if (!access.ok) return access;

  const { data: proj } = await (supabase as any)
    .from('projects')
    .select('name')
    .eq('id', projectId)
    .single();
  if (!proj) return { ok: false, error: 'Project not found' };

  const { count } = await (supabase as any)
    .from('tasks')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId);

  // Log SEBELUM delete (cascade hapus tasks)
  await (supabase as any).from('project_deletion_log').insert({
    project_id: projectId,
    project_name: proj.name,
    deleted_by: user.id,
    mode: 'hard',
    task_count: count ?? 0,
    notes: notes ?? null,
  });

  // Cascade manual
  await (supabase as any).from('daily_targets').delete().eq('project_id', projectId);
  await (supabase as any).from('progress_history').delete().eq('project_id', projectId);
  await (supabase as any).from('project_calendar').delete().eq('project_id', projectId);
  await (supabase as any).from('tasks').delete().eq('project_id', projectId);
  await (supabase as any).from('project_members').delete().eq('project_id', projectId);

  const { error } = await (supabase as any)
    .from('projects')
    .delete()
    .eq('id', projectId);
  if (error) return { ok: false, error: error.message };

  await clearCurrentProjectCookieIfMatch(projectId);

  revalidatePath('/dashboard');
  revalidatePath('/settings/projects');
  return { ok: true, mode: 'hard' };
}

export async function restoreProject(projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const access = await assertOwner(supabase, projectId, user.id);
  if (!access.ok) return access;

  const { error } = await (supabase as any)
    .from('projects')
    .update({ deleted_at: null })
    .eq('id', projectId);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/dashboard');
  revalidatePath('/settings/projects');
  return { ok: true };
}
export async function countTasksByProject(projectId: string): Promise<number> {
  const supabase = createAdminClient();
  const { count } = await (supabase as any)
    .from('tasks')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId);
  return count ?? 0;
}

