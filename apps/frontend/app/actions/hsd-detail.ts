'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { calculateHSDAlat } from '@/lib/ahsp/types';

export async function getHSDAlatDetail(hsdId: string) {
  const adminClient = createAdminClient();
  const { data, error } = await (adminClient.from('hsd_alat_detail') as any)
    .select('*').eq('hsd_id', hsdId).maybeSingle();
  if (error || !data) return null;
  return calculateHSDAlat(data);
}

export async function saveHSDAlatDetail(hsdId: string, formData: FormData) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const adminClient = createAdminClient();
    const { data: profile } = await (adminClient.from('profiles') as any).select('org_id').eq('id', user.id).single();
    const { data: hsd } = await (adminClient.from('master_hsd') as any).select('id, org_id, category').eq('id', hsdId).single();

    if (!hsd || hsd.org_id !== profile?.org_id) return { ok: false, error: 'HSD bukan milik Anda' };
    if (hsd.category !== 'Alat') return { ok: false, error: 'HSD detail hanya untuk kategori Alat' };

    const payload = {
      hsd_id: hsdId,
      depreciation: Number(formData.get('depreciation')) || 0,
      insurance: Number(formData.get('insurance')) || 0,
      tax: Number(formData.get('tax')) || 0,
      hours_per_year: Number(formData.get('hours_per_year')) || 2000,
      fuel: Number(formData.get('fuel')) || 0,
      oil: Number(formData.get('oil')) || 0,
      maintenance: Number(formData.get('maintenance')) || 0,
      operator_wage: Number(formData.get('operator_wage')) || 0,
      helper_wage: Number(formData.get('helper_wage')) || 0,
      efficiency_factor: Math.max(0.3, Math.min(1.0, Number(formData.get('efficiency_factor')) || 1.0)),
      notes: (formData.get('notes') as string) || null,
      updated_at: new Date().toISOString(),
    };

    const { error } = await (adminClient.from('hsd_alat_detail') as any)
      .upsert([payload], { onConflict: 'hsd_id' });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/hsd');
    revalidatePath('/calculator');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}