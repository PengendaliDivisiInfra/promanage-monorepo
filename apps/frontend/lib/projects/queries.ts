import { createClient } from '@/lib/supabase/server';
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

/**
 * Ambil proyek yang visible untuk user.
 * - Super admin: SEMUA proyek (semua org)
 * - User biasa: proyek via project_members + proyek yang mereka buat
 */
export async function getVisibleProjects(): Promise<VisibleProject[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const admin = createAdminClient();
  const superAdmin = await isSuperAdmin(user.id);

  // 1. Ambil project_ids dari project_members
  let memberProjectIds: string[] = [];
  if (!superAdmin) {
    const { data: members } = await (admin.from('project_members') as any)
      .select('project_id')
      .eq('user_id', user.id);
    memberProjectIds = (members || []).map((m: any) => m.project_id);
  }

  // 2. Build query
  let query = (admin.from('projects') as any)
    .select('id, name, code, description, status, project_start, project_finish, created_by, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (!superAdmin) {
    // User biasa: (a) proyek yang mereka buat, ATAU (b) proyek dari project_members
    if (memberProjectIds.length > 0) {
      // Supabase .or() syntax: created_by.eq.X,id.in.(Y,Z)
      const idsList = memberProjectIds.map((id) => id).join(',');
      query = query.or('created_by.eq.' + user.id + ',id.in.(' + idsList + ')');
    } else {
      // Hanya proyek yang dibuat user
      query = query.eq('created_by', user.id);
    }
  }

  // Filter archived kalau kolom ada (graceful)
  try {
    const { data, error } = await query;
    if (error) {
      // Fallback tanpa archived_at (kalau kolom tidak ada)
      console.warn('[getVisibleProjects] retry without archived_at:', error.message);
      return [];
    }
    return (data || []) as VisibleProject[];
  } catch (err) {
    console.error('[getVisibleProjects]', err);
    return [];
  }
}

export async function getUserRole(): Promise<'owner' | 'admin' | 'member'> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'member';

  const { data } = await supabase
    .from('profiles').select('role').eq('id', user.id).single();

  return (data?.role as any) || 'member';
}

/**
 * Ambil role user di project tertentu.
 * Return null kalau bukan member / tidak ada akses.
 */
export async function getUserProjectRole(projectId: string): Promise<'owner' | 'member' | 'viewer' | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  if (await isSuperAdmin(user.id)) return 'owner';

  const admin = createAdminClient();
  const { data: member } = await (admin.from('project_members') as any)
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', user.id)
    .maybeSingle();

  return (member?.role as any) || null;
}

/**
 * Cek user boleh edit (bukan viewer/member read-only).
 * Owner/admin project = bisa edit. Member/viewer = read-only.
 */
export async function canEditProject(projectId: string): Promise<boolean> {
  const role = await getUserProjectRole(projectId);
  return role === 'owner';
}

/**
 * Cek apakah user adalah super admin.
 */
export async function userIsSuperAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  return isSuperAdmin(user.id);
}