import { createClient } from '@/lib/supabase/server';

export interface ProjectMember {
  id: string;
  user_id: string;
  role: string;
  joined_at: string;
  profile: { id: string; full_name: string | null; email: string; avatar_url: string | null } | null;
}

export interface ProjectInvite {
  id: string;
  token: string;
  email: string | null;
  role: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export async function getProjectMembers(projectId: string): Promise<ProjectMember[]> {
  const supabase = (await createClient()) as any;

  // Step 1: members (tanpa join)
  const { data: members, error: memErr } = await supabase
    .from('project_members')
    .select('id, user_id, role, joined_at')
    .eq('project_id', projectId)
    .order('joined_at', { ascending: true });

  if (memErr) {
    console.error('[getProjectMembers]', memErr.message);
    return [];
  }
  if (!members || members.length === 0) return [];

  // Step 2: profiles untuk user_id unik
  const userIds = [...new Set(members.map((m: any) => m.user_id))];
  const { data: profiles, error: profErr } = await supabase
    .from('profiles')
    .select('id, full_name, email, avatar_url')
    .in('id', userIds);

  if (profErr) {
    console.error('[getProjectMembers/profiles]', profErr.message);
  }

  const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));

  return members.map((m: any) => ({
    id: m.id,
    user_id: m.user_id,
    role: m.role,
    joined_at: m.joined_at,
    profile: profileMap.get(m.user_id) || null,
  }));
}

export async function getProjectInvites(projectId: string): Promise<ProjectInvite[]> {
  const supabase = (await createClient()) as any;
  const { data, error } = await supabase
    .from('project_invites')
    .select('id, token, email, role, expires_at, used_at, revoked_at, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[getProjectInvites]', error.message);
    return [];
  }
  return (data || []) as ProjectInvite[];
}

export async function getInviteByToken(token: string) {
  const supabase = (await createClient()) as any;

  // Step 1: invite tanpa join
  const { data: invite, error } = await supabase
    .from('project_invites')
    .select('id, token, email, role, expires_at, used_at, revoked_at, created_by, project_id')
    .eq('token', token)
    .maybeSingle();

  if (error || !invite) return null;

  // Step 2: project terpisah
  const { data: project } = await supabase
    .from('projects')
    .select('id, name, code, description, org_id')
    .eq('id', invite.project_id)
    .maybeSingle();

  return { ...invite, project: project || null };
}
