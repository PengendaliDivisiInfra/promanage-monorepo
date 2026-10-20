import { createAdminClient } from '@/lib/supabase/admin';

/**
 * ProjectRole -- role di level PROYEK (dari tabel project_members.role).
 *
 * PENTING: jangan bingung dengan profiles.role (Platform-level):
 *   - ProjectRole = 'owner'  => PEMILIK PROYEK (PM yang ditugaskan)
 *   - ProjectRole = 'member' => ANGGOTA PROYEK (read-only untuk freeze/narrative)
 *   - ProjectRole = 'viewer' => AUDITOR / VIEWER (read-only total)
 *
 * Platform-level (profiles.role) adalah "owner/admin/member" untuk organisasi.
 * assertProjectAccess() SELALU cek project-level, BUKAN platform-level.
 * Kecuali user adalah Super Admin -> otomatis return role 'owner'.
 */
export type ProjectRole = 'owner' | 'member' | 'viewer';

const RANK: Record<ProjectRole, number> = { viewer: 1, member: 2, owner: 3 };

/**
 * Check if user is a super admin (platform owner).
 * Super admins bypass org filters and can access all projects.
 */
export async function isSuperAdmin(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await (admin.from('profiles') as any)
    .select('is_super_admin')
    .eq('id', userId)
    .maybeSingle();
  return !!(data as any)?.is_super_admin;
}

/**
 * Cek akses user ke PROJECT (bukan platform).
 *
 * Sumber role:
 *   - Super Admin (profiles.is_super_admin = true) -> bypass, selalu 'owner'
 *   - Lainnya -> cek project_members.role (owner/member/viewer)
 *
 * Catatan: parameter minRole adalah PROJECT role, bukan PLATFORM role.
 *   minRole = 'owner' -> hanya Project Owner (PM) atau Super Admin
 *   minRole = 'member' -> Project Owner + Project Member
 *   minRole = 'viewer' -> semua yang punya akses proyek
 */
export async function assertProjectAccess(
  userId: string,
  projectId: string,
  minRole: ProjectRole = 'viewer',
): Promise<{ ok: true; role: ProjectRole } | { ok: false; error: string }> {
  if (await isSuperAdmin(userId)) {
    return { ok: true, role: 'owner' };
  }

  const admin = createAdminClient();
  const { data: member } = await (admin.from('project_members') as any)
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .maybeSingle();

  if (!member) {
    return { ok: false, error: 'Akses ditolak: Anda bukan member proyek ini' };
  }
  const role = member.role as ProjectRole;
  if (RANK[role] < RANK[minRole]) {
    return { ok: false, error: `Akses ditolak: butuh role minimal ${minRole}` };
  }
  return { ok: true, role };
}

/**
 * Ambil daftar project_id yang user jadi member.
 * Super admin: return SEMUA project id (semua org).
 */
export async function listUserProjectIds(userId: string): Promise<string[]> {
  const admin = createAdminClient();

  if (await isSuperAdmin(userId)) {
    const { data } = await (admin.from('projects') as any)
      .select('id')
      .is('deleted_at', null);
    return (data || []).map((r: any) => r.id);
  }

  const { data } = await (admin.from('project_members') as any)
    .select('project_id')
    .eq('user_id', userId);
  return (data || []).map((r: any) => r.project_id);
}