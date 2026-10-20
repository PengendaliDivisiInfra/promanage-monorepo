'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentProject } from '@/lib/supabase/project';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

export async function getCalculatorRows() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const adminClient = createAdminClient();
  const { data: profile } = await (adminClient
    .from('profiles') as any)
    .select('org_id')
    .eq('id', user.id)
    .single();

  if (!profile?.org_id) return [];

  const { data: project } = await (adminClient
    .from('projects') as any)
    .select('id')
    .eq('org_id', profile.org_id)
    .limit(1)
    .single();

  if (!project) return [];

  const { data, error } = await (adminClient
    .from('calculator_rows') as any)
    .select('*')
    .eq('project_id', project.id)
    .order('wbs', { ascending: true });

  if (error) {
    console.error('Error fetching Calculator rows:', error);
    return [];
  }

  return data || [];
}

export async function createCalculatorRow(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const adminClient = createAdminClient();
  const { data: profile } = await (adminClient
    .from('profiles') as any)
    .select('org_id')
    .eq('id', user.id)
    .single();

  if (!profile?.org_id) return { ok: false, error: 'No organization found' };

  const { data: project } = await (adminClient
    .from('projects') as any)
    .select('id')
    .eq('org_id', profile.org_id)
    .limit(1)
    .single();

  if (!project) return { ok: false, error: 'No project found' };

  const volume = Number(formData.get('volume')) || 0;
  const unitPrice = Number(formData.get('unit_price')) || 0;
  const totalPrice = volume * unitPrice;

  const payload = {
    org_id: profile.org_id,
    project_id: project.id,
    wbs: formData.get('wbs') as string,
    ahsp_code: formData.get('ahsp_code') as string,
    description: formData.get('description') as string,
    unit: formData.get('unit') as string,
    volume: volume,
    unit_price: unitPrice,
    total_price: totalPrice,
  };

  const { error } = await (adminClient
    .from('calculator_rows') as any)
    .insert([payload]);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/calculator');
  return { ok: true };
}