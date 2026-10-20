'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

// Cast (as any): table baru belum di Supabase types (regen di session terpisah).
type JenisKontrak = 'lump_sum' | 'unit_price' | 'turnkey' | 'design_build' | 'lainnya';

type Contract = {
  id: string;
  project_id: string;
  nomor_kontrak: string;
  jenis: JenisKontrak;
  nilai_awal: number;
  tanggal_spk: string | null;
  url_dokumen: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type Adendum = {
  id: string;
  contract_id: string;
  nomor_adendum: string;
  nilai_delta: number;
  tanggal: string | null;
  alasan: string | null;
  url_dokumen: string | null;
  created_at: string;
};

async function sb() {
  return (await createClient()) as any;
}

export async function listContracts(projectId: string) {
  const supabase = await sb();
  const { data, error } = await supabase
    .from('contracts')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });

  if (error) return { ok: false as const, error: error.message, data: [] as any[] };

  const ids = (data ?? []).map((c: Contract) => c.id);
  const adMap: Record<string, { count: number; sum: number; items: Adendum[] }> = {};
  if (ids.length) {
    const { data: ad } = await supabase
      .from('contract_adendums')
      .select('*')
      .in('contract_id', ids)
      .order('tanggal', { ascending: true });

    for (const a of (ad ?? []) as Adendum[]) {
      if (!adMap[a.contract_id]) adMap[a.contract_id] = { count: 0, sum: 0, items: [] };
      adMap[a.contract_id].count += 1;
      adMap[a.contract_id].sum += Number(a.nilai_delta) || 0;
      adMap[a.contract_id].items.push(a);
    }
  }

  const enriched = (data ?? []).map((c: Contract) => {
    const info = adMap[c.id] ?? { count: 0, sum: 0, items: [] };
    return {
      ...c,
      adendums_count: info.count,
      adendums_total: info.sum,
      total_nilai: (Number(c.nilai_awal) || 0) + info.sum,
      adendums: info.items,
    };
  });

  return { ok: true as const, data: enriched };
}

export async function createContract(input: {
  project_id: string;
  nomor_kontrak: string;
  jenis?: JenisKontrak;
  nilai_awal: number;
  tanggal_spk?: string | null;
  url_dokumen?: string | null;
  notes?: string | null;
}) {
  const supabase = await sb();
  const payload = {
    project_id: input.project_id,
    nomor_kontrak: input.nomor_kontrak.trim(),
    jenis: input.jenis ?? 'lump_sum',
    nilai_awal: Number(input.nilai_awal) || 0,
    tanggal_spk: input.tanggal_spk || null,
    url_dokumen: input.url_dokumen || null,
    notes: input.notes || null,
  };
  const { data, error } = await supabase.from('contracts').insert(payload).select().single();
  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/projects/' + input.project_id);
  revalidatePath('/reports/financial');
  return { ok: true as const, data: data as Contract };
}

export async function updateContract(id: string, patch: Partial<{
  nomor_kontrak: string;
  jenis: JenisKontrak;
  nilai_awal: number;
  tanggal_spk: string | null;
  url_dokumen: string | null;
  notes: string | null;
}>) {
  const supabase = await sb();
  const { data, error } = await supabase
    .from('contracts').update(patch).eq('id', id).select().single();
  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/projects/' + (data?.project_id ?? ''));
  revalidatePath('/reports/financial');
  return { ok: true as const, data: data as Contract };
}

export async function deleteContract(id: string) {
  const supabase = await sb();
  const { data: c } = await supabase.from('contracts').select('project_id').eq('id', id).single();
  const { error } = await supabase.from('contracts').delete().eq('id', id);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/projects/' + (c?.project_id ?? ''));
  revalidatePath('/reports/financial');
  return { ok: true as const };
}

export async function createAdendum(input: {
  contract_id: string;
  nomor_adendum: string;
  nilai_delta: number;
  tanggal?: string | null;
  alasan?: string | null;
  url_dokumen?: string | null;
}) {
  const supabase = await sb();
  const payload = {
    contract_id: input.contract_id,
    nomor_adendum: input.nomor_adendum.trim(),
    nilai_delta: Number(input.nilai_delta) || 0,
    tanggal: input.tanggal || null,
    alasan: input.alasan || null,
    url_dokumen: input.url_dokumen || null,
  };
  const { data, error } = await supabase.from('contract_adendums').insert(payload).select().single();
  if (error) return { ok: false as const, error: error.message };

  const { data: c } = await supabase.from('contracts').select('project_id').eq('id', input.contract_id).single();
  revalidatePath('/settings/projects/' + (c?.project_id ?? ''));
  revalidatePath('/reports/financial');
  return { ok: true as const, data: data as Adendum };
}

export async function deleteAdendum(id: string) {
  const supabase = await sb();
  const { data: a } = await supabase.from('contract_adendums').select('contract_id').eq('id', id).single();
  const { error } = await supabase.from('contract_adendums').delete().eq('id', id);
  if (error) return { ok: false as const, error: error.message };
  if (a?.contract_id) {
    const { data: c } = await supabase.from('contracts').select('project_id').eq('id', a.contract_id).single();
    revalidatePath('/settings/projects/' + (c?.project_id ?? ''));
  }
  revalidatePath('/reports/financial');
  return { ok: true as const };
}

export async function getProjectContractTotal(projectId: string) {
  const supabase = await sb();
  const { data: contracts } = await supabase
    .from('contracts').select('id, nilai_awal').eq('project_id', projectId);

  const ids = (contracts ?? []).map((c: any) => c.id);
  let adendumSum = 0;
  if (ids.length) {
    const { data: ads } = await supabase
      .from('contract_adendums').select('nilai_delta').in('contract_id', ids);
    adendumSum = (ads ?? []).reduce((s: number, a: any) => s + (Number(a.nilai_delta) || 0), 0);
  }

  const nilaiAwal = (contracts ?? []).reduce((s: number, c: any) => s + (Number(c.nilai_awal) || 0), 0);
  return {
    ok: true as const,
    nilai_awal: nilaiAwal,
    adendum_total: adendumSum,
    total: nilaiAwal + adendumSum,
    contracts_count: (contracts ?? []).length,
  };
}