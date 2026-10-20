'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export type IndirectCategory =
  | 'gaji' | 'smkk' | 'mess' | 'asuransi' | 'mobilisasi' | 'bank_jaminan' | 'lainnya';

export type IndirectCost = {
  id: string;
  project_id: string;
  category: IndirectCategory;
  label: string | null;
  amount: number;
  notes: string | null;
  created_at: string;
};

export async function listIndirectCosts(projectId: string): Promise<IndirectCost[]> {
  const sb = await createClient();
  // Cast: table baru belum di Supabase types (regenerate di session terpisah)
  const { data, error } = await (sb as any)
    .from('project_indirect_costs')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as IndirectCost[];
}

export async function createIndirectCost(input: {
  projectId: string;
  category: IndirectCategory;
  label?: string;
  amount: number;
  notes?: string;
}) {
  const sb = await createClient();
  const { error } = await (sb as any).from('project_indirect_costs').insert({
    project_id: input.projectId,
    category: input.category,
    label: input.label || null,
    amount: input.amount,
    notes: input.notes || null,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/reports/financial');
  return { ok: true };
}

export async function deleteIndirectCost(id: string) {
  const sb = await createClient();
  const { error } = await (sb as any)
    .from('project_indirect_costs').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/reports/financial');
  return { ok: true };
}

export async function updateContingencyPct(projectId: string, pct: number) {
  const sb = await createClient();
  const { error } = await (sb as any).from('projects')
    .update({ contingency_pct: pct }).eq('id', projectId);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/reports/financial');
  return { ok: true };
}