'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

export async function createOrganization(data: { name: string; slug: string }) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('org_id')
      .eq('id', user.id)
      .single();

    if (existingProfile?.org_id) {
      return { ok: false, error: 'User already has an organization' };
    }

    const adminClient = createAdminClient();
    
    let finalSlug = data.slug;
    let attempt = 0;
    while (attempt < 10) {
      const { data: existing } = await (adminClient
        .from('organizations') as any)
        .select('id')
        .eq('slug', finalSlug)
        .maybeSingle();
      if (!existing) break;
      attempt++;
      finalSlug = data.slug + '-' + attempt;
    }

    const { data: newOrg, error: orgError } = await (adminClient
      .from('organizations') as any)
      .insert([{ name: data.name, slug: finalSlug }])
      .select('id')
      .single();

    if (orgError) throw new Error(orgError.message);

    const { error: profileError } = await (adminClient
      .from('profiles') as any)
      .update({ org_id: newOrg.id, role: 'owner' })
      .eq('id', user.id);

    if (profileError) throw new Error(profileError.message);

    revalidatePath('/dashboard');
    return { ok: true };
  } catch (error: any) {
    console.error("Error creating organization:", error);
    return { ok: false, error: error.message || 'Terjadi kesalahan pada server' };
  }
}

// Terima objek biasa { name, slug }, cari org_id dari profil user
export async function updateOrganization(data: { name: string; slug: string }) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const adminClient = createAdminClient();
    
    // Cari org_id dari profil user
    const { data: profile } = await (adminClient
      .from('profiles') as any)
      .select('org_id')
      .eq('id', user.id)
      .single();

    if (!profile?.org_id) return { ok: false, error: 'Organisasi tidak ditemukan' };

    const { error } = await (adminClient
      .from('organizations') as any)
      .update({ name: data.name, slug: data.slug })
      .eq('id', profile.org_id);

    if (error) throw new Error(error.message);
    
    revalidatePath('/settings/organization');
    revalidatePath('/dashboard');
    return { ok: true };
  } catch (error: any) {
    console.error("Error updating organization:", error);
    return { ok: false, error: error.message || 'Gagal memperbarui organisasi' };
  }
}