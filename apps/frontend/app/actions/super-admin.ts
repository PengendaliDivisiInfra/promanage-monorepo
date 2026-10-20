'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

async function requireSuperAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' as const };

  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('is_super_admin')
    .eq('id', user.id)
    .single();
  if (!profile?.is_super_admin) return { error: 'Akses ditolak: bukan super admin' as const };

  return { user, admin };
}

export async function listAllUsers() {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return [];

  const { data: profiles } = await (ctx.admin.from('profiles') as any)
    .select('id, email, full_name, role, is_super_admin, created_at, org_id')
    .order('created_at', { ascending: false });

  const { data: orgs } = await (ctx.admin.from('organizations') as any)
    .select('id, name, slug');

  const orgMap = new Map(((orgs as any[]) || []).map((o: any) => [o.id, o]));

  return ((profiles as any[]) || []).map((p: any) => ({
    ...p,
    org_name: p.org_id ? (orgMap.get(p.org_id) as any)?.name || '—' : null,
    org_slug: p.org_id ? (orgMap.get(p.org_id) as any)?.slug || null : null,
  }));
}

export async function listAllOrganizations() {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return [];

  const { data: orgs } = await (ctx.admin.from('organizations') as any)
    .select('id, name, slug, created_at')
    .order('created_at', { ascending: false });

  const withCounts = await Promise.all(
    ((orgs as any[]) || []).map(async (o: any) => {
      const [{ count: members }, { count: projects }] = await Promise.all([
        ctx.admin.from('profiles').select('id', { count: 'exact', head: true }).eq('org_id', o.id),
        ctx.admin.from('projects').select('id', { count: 'exact', head: true }).eq('org_id', o.id).is('deleted_at', null),
      ]);
      return { ...o, member_count: members || 0, project_count: projects || 0 };
    })
  );

  return withCounts;
}

export async function listSuperAdmins() {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return [];

  const { data } = await (ctx.admin.from('profiles') as any)
    .select('id, email, full_name, created_at')
    .eq('is_super_admin', true)
    .order('created_at', { ascending: true });

  return (data as any[]) || [];
}

export async function updateUserRole(userId: string, role: string) {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return { ok: false, error: ctx.error };
  if (!['owner', 'admin', 'member'].includes(role)) return { ok: false, error: 'Role tidak valid' };

  const { error } = await (ctx.admin.from('profiles') as any)
    .update({ role })
    .eq('id', userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/settings/super-admin');
  return { ok: true };
}

export async function moveUserToOrg(userId: string, orgId: string | null) {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await (ctx.admin.from('profiles') as any)
    .update({ org_id: orgId })
    .eq('id', userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/settings/super-admin');
  return { ok: true };
}

export async function deleteUser(userId: string) {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return { ok: false, error: ctx.error };
  if (userId === ctx.user.id) return { ok: false, error: 'Tidak bisa hapus akun sendiri' };

  const { error } = await (ctx.admin.from('profiles') as any)
    .delete()
    .eq('id', userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/settings/super-admin');
  return { ok: true };
}

export async function addSuperAdmin(email: string) {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const clean = email.toLowerCase().trim();
  if (!clean) return { ok: false, error: 'Email wajib diisi' };

  const { data: profile } = await (ctx.admin.from('profiles') as any)
    .select('id, is_super_admin')
    .eq('email', clean)
    .maybeSingle();
  if (!profile) return { ok: false, error: 'User dengan email ini tidak ditemukan' };
  if ((profile as any).is_super_admin) return { ok: false, error: 'User sudah super admin' };

  const { error } = await (ctx.admin.from('profiles') as any)
    .update({ is_super_admin: true })
    .eq('id', (profile as any).id);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/settings/super-admin');
  return { ok: true };
}

export async function removeSuperAdmin(userId: string) {
  const ctx = await requireSuperAdmin();
  if ('error' in ctx) return { ok: false, error: ctx.error };
  if (userId === ctx.user.id) return { ok: false, error: 'Tidak bisa hapus status super admin diri sendiri' };

  const { error } = await (ctx.admin.from('profiles') as any)
    .update({ is_super_admin: false })
    .eq('id', userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/settings/super-admin');
  return { ok: true };
}