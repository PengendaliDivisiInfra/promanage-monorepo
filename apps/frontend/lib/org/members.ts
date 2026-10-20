import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface OrgMember {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: 'owner' | 'admin' | 'member';
  created_at: string;
}

export interface PendingInvite {
  id: string;
  token: string;
  email: string | null;
  role: string;
  project_id: string;
  project_name: string | null;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
  expires_at: string;
}

export async function getOrganizationMembers(): Promise<OrgMember[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: me } = await supabase
    .from('profiles').select('org_id').eq('id', user.id).single();
  if (!me?.org_id) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, role, created_at')
    .eq('org_id', me.org_id)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('[getOrganizationMembers]', error.message);
    return [];
  }
  return (data || []) as OrgMember[];
}

export async function getPendingInvites(): Promise<PendingInvite[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: me } = await supabase
    .from('profiles').select('org_id, role').eq('id', user.id).single();
  if (!me?.org_id || me.role !== 'owner') return [];

  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from('project_invites')
    .select(`
      id, token, email, role, project_id, created_by, created_at, expires_at,
      project:projects(name),
      creator:profiles!project_invites_created_by_fkey(email)
    `)
    .eq('status', 'pending_approval')
    .is('used_at', null)
    .is('revoked_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[getPendingInvites]', error.message);
    return [];
  }

  return (data || []).map((r: any) => ({
    id: r.id,
    token: r.token,
    email: r.email,
    role: r.role,
    project_id: r.project_id,
    project_name: r.project?.name || null,
    created_by: r.created_by,
    created_by_email: r.creator?.email || null,
    created_at: r.created_at,
    expires_at: r.expires_at,
  }));
}
