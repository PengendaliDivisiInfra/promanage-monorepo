'use server';

import { cookies } from 'next/headers';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';
import { revalidatePath } from 'next/cache';

export async function getProjectsForSwitcher() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated', projects: [], currentProjectId: null };
  
  const isSuperAdmin = user.is_super_admin === true;
  const org_id = user.org_id;

  if (!isSuperAdmin && !org_id) return { ok: false, error: 'No organization', projects: [], currentProjectId: null };

  const adminClient = createAdminClient();
  let q = adminClient.from('projects').select('*').is('deleted_at', null);
  if (!isSuperAdmin) q = q.eq('org_id', org_id);
  
  const { data, error } = await q.order('name', { ascending: true });
  
  const cookieStore = await cookies();
  const currentProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value || null;

  if (error) return { ok: false, error: error.message, projects: [], currentProjectId };
  return { ok: true, projects: data || [], currentProjectId };
}

export async function setCurrentProject(id: string) {
  try {
    const cookieStore = await cookies();
    cookieStore.set(CURRENT_PROJECT_COOKIE, id, {
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 hari
      sameSite: 'lax',
    });
    revalidatePath('/', 'layout'); // Force refresh seluruh layout
    return { ok: true };
  } catch (error: any) {
    console.error('[setCurrentProject Error]', error);
    return { ok: false, error: error.message || 'Gagal set project' };
  }
}

