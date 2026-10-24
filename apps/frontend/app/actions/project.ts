'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { CURRENT_PROJECT_COOKIE } from '@/lib/supabase/project';

/**
 * Set current project untuk session user.
 * Set cookie + revalidate layout agar semua tab refresh.
 */
export async function setCurrentProject(projectId: string) {
  if (!projectId) return { ok: false, error: 'Project ID required' };

  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('org_id, is_super_admin')
    .eq('id', user.id)
    .single();
  const isSuperAdmin = !!(profile as any)?.is_super_admin;
  if (!isSuperAdmin && !profile?.org_id) return { ok: false, error: 'No organization' };

  let projQ = supabase.from('projects').select('id').eq('id', projectId).is('deleted_at', null);
  if (!isSuperAdmin) projQ = projQ.eq('org_id', profile.org_id);
  const { data: project } = await projQ.maybeSingle();

  if (!project) return { ok: false, error: 'Project tidak ditemukan di organisasi Anda' };

  // Set cookie (1 tahun, httpOnly=false supaya bisa dibaca client kalau perlu)
  const cookieStore = await cookies();
  cookieStore.set(CURRENT_PROJECT_COOKIE, projectId, {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath('/', 'layout');

  // Revalidate layout untuk semua page di dashboard group
  revalidatePath('/', 'layout');
  return { ok: true };
}

/**
 * Get projects + currentProjectId untuk ProjectSwitcher dropdown.
 * Dipanggil dari client component (Topbar).
 */
export async function getProjectsForSwitcher() {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, projects: [], currentProjectId: null };

  const { data: profile } = await supabase
    .from('profiles')
    .select('org_id, is_super_admin')
    .eq('id', user.id)
    .single();
  const isSuperAdmin = !!(profile as any)?.is_super_admin;
  if (!isSuperAdmin && !profile?.org_id) return { ok: false, projects: [], currentProjectId: null };

  let swQ = supabase
    .from('projects')
    .select('id, name, code, status, start_date, project_finish')
    .is('deleted_at', null);
  if (!isSuperAdmin) swQ = swQ.eq('org_id', profile.org_id);
  const { data: projects } = await swQ
    .order('status', { ascending: true })
    .order('created_at', { ascending: false });

  const cookieStore = await cookies();
  const cookieId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value || null;
  const validCookie = cookieId && (projects || []).some((p: any) => p.id === cookieId);
  const currentProjectId = validCookie ? cookieId : (projects?.[0]?.id || null);

  return {
    ok: true,
    projects: projects || [],
    currentProjectId,
  };
}