'use server';

// ============================================================================
// MASTER FAKTOR REFERENSI (Fase 8.l)
// ============================================================================

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

async function getOrgAndUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' as const };
  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('org_id, role').eq('id', user.id).single();
  if (!profile?.org_id) return { error: 'No organization' as const };
  return { user, orgId: profile.org_id, role: profile.role, admin };
}

export async function listFaktorReferensi() {
  const ctx = await getOrgAndUser();
  if ('error' in ctx) return [];
  const { orgId, admin } = ctx;

  const { data } = await (admin.from('master_faktor_referensi') as any)
    .select('*')
    .eq('is_active', true)
    .order('kategori', { ascending: true })
    .order('display_order', { ascending: true });

  return data || [];
}

export async function getFaktorByKode(kode: string) {
  const ctx = await getOrgAndUser();
  if ('error' in ctx) return null;
  const { orgId, admin } = ctx;

  const { data } = await (admin.from('master_faktor_referensi') as any)
    .select('*')
    .eq('kode_tabel', kode)
    .maybeSingle();

  return data;
}

export async function updateFaktorJson(id: string, faktorJson: any) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { orgId, admin, role } = ctx;

    if (role !== 'owner') {
      return { ok: false, error: 'Hanya Owner yang bisa mengubah faktor referensi' };
    }

    const { error } = await (admin.from('master_faktor_referensi') as any)
      .update({ faktor_json: faktorJson })
      .eq('id', id)
      .eq('org_id', orgId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/settings/faktor-referensi');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}