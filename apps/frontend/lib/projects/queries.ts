import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSuperAdmin } from '@/lib/auth/project-access';

export interface VisibleProject {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  status: string | null;
  project_start: string | null;
  project_finish: string | null;
  created_by: string | null;
  created_at: string | null;
}

export async function getVisibleProjects(): Promise<VisibleProject[]> {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return [];

  const admin = createAdminClient();
  const superAdmin = await isSuperAdmin(user.id);

  let memberProjectIds: string[] = [];
  if (!superAdmin) {
    const { data: members } = await admin.from('project_members').select('project_id').eq('user_id', user.id);
    memberProjectIds = (members || []).map((m: any) => m.project_id);
  }

  let query = admin.from('projects').select('id, name, code, description, status, project_start, project_finish, created_by, created_at').is('deleted_at', null).order('created_at', { ascending: false });

  if (!superAdmin) {
    if (memberProjectIds.length > 0) {
      const idsList = memberProjectIds.map((id) => id).join(',');
      query = query.or('created_by.eq.' + user.id + ',id.in.(' + idsList + ')');
    } else {
      query = query.eq('created_by', user.id);
    }
  }

  try {
    const { data, error } = await query;
    if (error) return [];
    return (data || []) as VisibleProject[];
  } catch (err) { return []; }
}

export async function getUserRole(): Promise<'owner' | 'admin' | 'member'> {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return 'member';
  return (user.role as any) || 'member';
}

export async function getUserProjectRole(projectId: string): Promise<'owner' | 'member' | 'viewer' | null> {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return null;

  if (await isSuperAdmin(user.id)) return 'owner';

  const admin = createAdminClient();
  const { data: member } = await admin.from('project_members').select('role').eq('project_id', projectId).eq('user_id', user.id).maybeSingle();
  return (member?.role as any) || null;
}

export async function canEditProject(projectId: string): Promise<boolean> {
  const role = await getUserProjectRole(projectId);
  return role === 'owner';
}

export async function userIsSuperAdmin(): Promise<boolean> {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return false;
  return user.is_super_admin === true;
}
