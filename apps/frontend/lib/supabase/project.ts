import { cookies } from 'next/headers';
import { createClient } from './server';
import { createAdminClient } from './admin';

export const CURRENT_PROJECT_COOKIE = 'pm_current_project';

/**
 * Get current project untuk user yang login.
 * Super admin: bisa akses semua project (semua org).
 * Regular user: hanya project di org sendiri.
 */
export async function getCurrentProject() {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('org_id, is_super_admin')
    .eq('id', user.id)
    .single();

  const isSuper = !!(profile as any)?.is_super_admin;
  if (!isSuper && !profile?.org_id) return null;

  const client = isSuper ? createAdminClient() : supabase;

  const cookieStore = await cookies();
  const cookieId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;

  if (cookieId) {
    let q = client.from('projects').select('*').eq('id', cookieId).is('deleted_at', null);
    if (!isSuper) q = q.eq('org_id', profile.org_id);
    const { data: byCookie } = await q.maybeSingle();
    if (byCookie) return byCookie;
  }

  let q2 = client.from('projects').select('*').eq('status', 'active').is('deleted_at', null);
  if (!isSuper) q2 = q2.eq('org_id', profile.org_id);
  const { data: fallback, error } = await q2
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('[getCurrentProject]', error.message);
    return null;
  }
  return fallback;
}

/**
 * List semua project dalam org user (active + archived).
 * Super admin: semua project di semua org.
 */
export async function listUserProjects() {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: profile } = await supabase
    .from('profiles')
    .select('org_id, is_super_admin')
    .eq('id', user.id)
    .single();

  const isSuper = !!(profile as any)?.is_super_admin;
  if (!isSuper && !profile?.org_id) return [];

  const client = isSuper ? createAdminClient() : supabase;
  let q = client.from('projects').select('*').is('deleted_at', null);
  if (!isSuper) q = q.eq('org_id', profile.org_id);
  const { data } = await q
    .order('status', { ascending: true })
    .order('created_at', { ascending: false });

  return data || [];
}

/**
 * Helper: verify bahwa projectId accessible untuk user.
 * Super admin: selalu true.
 * NOTE: retained original !data semantics.
 */
export async function assertProjectBelongsToOrg(projectId: string): Promise<boolean> {
  const supabase: any = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: profile } = await supabase
    .from('profiles')
    .select('org_id, is_super_admin')
    .eq('id', user.id)
    .single();

  const isSuper = !!(profile as any)?.is_super_admin;
  if (!isSuper && !profile?.org_id) return false;

  const client = isSuper ? createAdminClient() : supabase;
  let q = client.from('projects').select('id').eq('id', projectId);
  if (!isSuper) q = q.eq('org_id', profile.org_id);
  const { data } = await q.maybeSingle();

  return !data;
}