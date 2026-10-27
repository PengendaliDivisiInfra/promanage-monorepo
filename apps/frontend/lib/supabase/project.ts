import { cookies } from 'next/headers';
import { auth } from '@/auth';
import { createAdminClient } from './admin';

import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';

export async function getCurrentProject() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return null;

  const isSuper = user.is_super_admin === true;
  const org_id = user.org_id;

  if (!isSuper && !org_id) return null;

  const client = createAdminClient();
  const cookieStore = await cookies();
  const cookieId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;

  if (cookieId) {
    let q = client.from('projects').select('*').eq('id', cookieId).is('deleted_at', null);
    if (!isSuper) q = q.eq('org_id', org_id);
    const { data: byCookie } = await q.maybeSingle();
    if (byCookie) return byCookie;
  }

  let q2 = client.from('projects').select('*').eq('status', 'active').is('deleted_at', null);
  if (!isSuper) q2 = q2.eq('org_id', org_id);
  const { data: fallback } = await q2.order('created_at', { ascending: true }).limit(1).maybeSingle();

  return fallback;
}

export async function listUserProjects() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return [];

  const isSuper = user.is_super_admin === true;
  const org_id = user.org_id;

  if (!isSuper && !org_id) return [];

  const client = createAdminClient();
  let q = client.from('projects').select('*').is('deleted_at', null);
  if (!isSuper) q = q.eq('org_id', org_id);
  const { data } = await q.order('status', { ascending: true }).order('created_at', { ascending: false });

  return data || [];
}

export async function assertProjectBelongsToOrg(projectId: string): Promise<boolean> {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return false;

  const isSuper = user.is_super_admin === true;
  const org_id = user.org_id;

  if (!isSuper && !org_id) return false;

  const client = createAdminClient();
  let q = client.from('projects').select('id').eq('id', projectId);
  if (!isSuper) q = q.eq('org_id', org_id);
  const { data } = await q.maybeSingle();

  return !!data;
}

