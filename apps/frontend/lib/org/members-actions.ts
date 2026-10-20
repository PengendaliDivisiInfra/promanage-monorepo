'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

export async function promoteToAdmin(userId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: 'Unauthorized' };

  const { data: me } = await supabase
    .from('profiles').select('org_id, role').eq('id', user.id).single();
  if (me?.role !== 'owner') {
    return { ok: false as const, error: 'Hanya owner yang bisa promote' };
  }

  const admin = createAdminClient() as any;
  const { error } = await admin
    .from('profiles')
    .update({ role: 'admin' })
    .eq('id', userId)
    .eq('org_id', me.org_id)
    .eq('role', 'member');

  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/organization');
  return { ok: true as const };
}

export async function demoteToMember(userId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: 'Unauthorized' };

  const { data: me } = await supabase
    .from('profiles').select('org_id, role').eq('id', user.id).single();
  if (me?.role !== 'owner') {
    return { ok: false as const, error: 'Hanya owner yang bisa demote' };
  }

  if (userId === user.id) {
    return { ok: false as const, error: 'Tidak bisa demote diri sendiri' };
  }

  const admin = createAdminClient() as any;
  const { error } = await admin
    .from('profiles')
    .update({ role: 'member' })
    .eq('id', userId)
    .eq('org_id', me.org_id)
    .eq('role', 'admin');

  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/organization');
  return { ok: true as const };
}

export async function removeUserFromOrg(userId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: 'Unauthorized' };

  const { data: me } = await supabase
    .from('profiles').select('org_id, role').eq('id', user.id).single();
  if (me?.role !== 'owner') {
    return { ok: false as const, error: 'Hanya owner yang bisa remove user' };
  }

  if (userId === user.id) {
    return { ok: false as const, error: 'Tidak bisa hapus diri sendiri' };
  }

  const admin = createAdminClient() as any;

  await admin.from('project_members').delete().eq('user_id', userId);

  const { error } = await admin
    .from('profiles')
    .update({ org_id: null, role: 'member' })
    .eq('id', userId)
    .eq('org_id', me.org_id);

  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/organization');
  return { ok: true as const };
}
