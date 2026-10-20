// ============================================================================
// HSD ALAT - Formula & Calculator (Fase 8.m)
// Formula: Tabel II.1 Pasal 9 SE DJBK No. 47/SE/Dk/2026
// ============================================================================

import { createAdminClient } from '@/lib/supabase/admin';
import {
  type HsdAlatParams,
  type HsdAlatResult,
  type HsdAlatDetailRow,
  type ProjectAlatOverride,
  DEFAULT_HSD_ALAT_PARAMS,
} from './hsd-alat-types';

// ============================================================================
// CORE FORMULA - Pure function (bisa di-unit-test tanpa DB)
// ============================================================================
export function calculateHsdAlat(params: Partial<HsdAlatParams>): HsdAlatResult {
  const p: HsdAlatParams = { ...DEFAULT_HSD_ALAT_PARAMS, ...params };

  // Safety guard: divide-by-zero
  const jamPerTahun = p.jam_operasi_per_tahun > 0 ? p.jam_operasi_per_tahun : 0;
  const umurEkonomis = p.umur_ekonomis_tahun > 0 ? p.umur_ekonomis_tahun : 1;
  const totalJamEkonomis = jamPerTahun * umurEkonomis;

  // ============================================================
  // FIXED COST (G)
  // ============================================================
  const nilai_sisa = p.harga_pokok * (p.nilai_sisa_pct / 100);

  const depresiasi_per_jam = totalJamEkonomis > 0
    ? (p.harga_pokok - nilai_sisa) / totalJamEkonomis
    : 0;

  const pengembalian_modal = jamPerTahun > 0
    ? (((p.harga_pokok + nilai_sisa) / 2) * p.faktor_angsuran) / jamPerTahun
    : 0;

  const asuransi_pajak = jamPerTahun > 0
    ? (p.harga_pokok * (p.rate_asuransi_pct / 100)) / jamPerTahun
    : 0;

  const fixed_cost_per_hour = depresiasi_per_jam + pengembalian_modal + asuransi_pajak;

  // ============================================================
  // VARIABLE COST (P)
  // ============================================================
  const biaya_bahan_bakar = p.harga_bahan_bakar * p.konsumsi_bahan_bakar;
  const biaya_pelumas = p.harga_pelumas * p.konsumsi_pelumas;

  const biaya_perawatan = jamPerTahun > 0
    ? (p.harga_pokok * (p.biaya_perawatan_pct / 100)) / jamPerTahun
    : 0;

  const biaya_perbaikan = jamPerTahun > 0
    ? (p.harga_pokok * (p.biaya_perbaikan_pct / 100)) / jamPerTahun
    : 0;

  const biaya_upah = p.upah_operator + (p.upah_pembantu * p.jumlah_pembantu);

  const variable_cost_per_hour =
    biaya_bahan_bakar +
    biaya_pelumas +
    biaya_perawatan +
    biaya_perbaikan +
    biaya_upah;

  // ============================================================
  // FINAL: HSD = (G + P) / Faktor Efisiensi
  // ============================================================
  const subtotal_hsd = fixed_cost_per_hour + variable_cost_per_hour;
  const efisiensi = p.faktor_efisiensi > 0 ? p.faktor_efisiensi : 1;
  const calculated_hsd = subtotal_hsd / efisiensi;

  return {
    nilai_sisa: round2(nilai_sisa),
    depresiasi_per_jam: round2(depresiasi_per_jam),
    pengembalian_modal: round2(pengembalian_modal),
    asuransi_pajak: round2(asuransi_pajak),
    fixed_cost_per_hour: round2(fixed_cost_per_hour),

    biaya_bahan_bakar: round2(biaya_bahan_bakar),
    biaya_pelumas: round2(biaya_pelumas),
    biaya_perawatan: round2(biaya_perawatan),
    biaya_perbaikan: round2(biaya_perbaikan),
    biaya_upah: round2(biaya_upah),
    variable_cost_per_hour: round2(variable_cost_per_hour),

    subtotal_hsd: round2(subtotal_hsd),
    calculated_hsd: round2(calculated_hsd),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ============================================================================
// VALIDATOR
// ============================================================================
import { HSD_ALAT_LIMITS } from './hsd-alat-types';

export function validateHsdAlatParams(params: Partial<HsdAlatParams>): string[] {
  const errors: string[] = [];

  const check = (key: keyof typeof HSD_ALAT_LIMITS, label: string) => {
    const value = params[key as keyof HsdAlatParams];
    if (value === undefined || value === null) return;
    const num = Number(value);
    if (!isFinite(num)) {
      errors.push(label + ' tidak valid');
      return;
    }
    const limits = HSD_ALAT_LIMITS[key];
    if (num < limits.min || num > limits.max) {
      errors.push(label + ' harus antara ' + limits.min + ' - ' + limits.max);
    }
  };

  check('nilai_sisa_pct', 'Nilai sisa %');
  check('faktor_angsuran', 'Faktor angsuran');
  check('rate_asuransi_pct', 'Rate asuransi %');
  check('biaya_perawatan_pct', 'Biaya perawatan %');
  check('biaya_perbaikan_pct', 'Biaya perbaikan %');
  check('faktor_efisiensi', 'Faktor efisiensi');
  check('jam_operasi_per_tahun', 'Jam operasi/tahun');
  check('umur_ekonomis_tahun', 'Umur ekonomis');
  check('jumlah_pembantu', 'Jumlah pembantu');

  if (params.harga_pokok !== undefined && params.harga_pokok < 0) {
    errors.push('Harga pokok tidak boleh negatif');
  }

  return errors;
}

// ============================================================================
// DB HELPERS
// ============================================================================
export async function getHsdAlatDetail(hsdId: string): Promise<HsdAlatDetailRow | null> {
  const admin = createAdminClient();
  const { data } = await (admin.from('hsd_alat_detail') as any)
    .select('*')
    .eq('hsd_id', hsdId)
    .maybeSingle();
  return data || null;
}

export async function listHsdAlatDetails(orgId: string): Promise<any[]> {
  const admin = createAdminClient();
  const { data } = await (admin.from('master_hsd') as any)
    .select('id, code, name, category, unit, base_price, actual_price, is_project_specific, project_id, hsd_alat_detail (*)')
    .eq('org_id', orgId)
    .eq('category', 'Alat')
    .order('code', { ascending: true });
  return data || [];
}

export async function batchRecalculateHsdAlat(orgId: string): Promise<{
  ok: boolean;
  processed: number;
  skipped: number;
  errors: string[];
}> {
  const admin = createAdminClient();

  const { data: list } = await (admin.from('master_hsd') as any)
    .select('id, code, name, hsd_alat_detail (*)')
    .eq('org_id', orgId)
    .eq('category', 'Alat');

  let processed = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const hsd of list || []) {
    const detail = Array.isArray(hsd.hsd_alat_detail)
      ? hsd.hsd_alat_detail[0]
      : hsd.hsd_alat_detail;

    if (!detail) {
      skipped++;
      continue;
    }

    const result = calculateHsdAlat(detail);

    const { error: updErr } = await (admin.from('hsd_alat_detail') as any)
      .update({
        calculated_hsd: result.calculated_hsd,
        last_calculated_at: new Date().toISOString(),
      })
      .eq('id', detail.id);

    if (updErr) {
      errors.push('[' + hsd.code + '] ' + updErr.message);
      skipped++;
      continue;
    }

    const { error: syncErr } = await (admin.from('master_hsd') as any)
      .update({ actual_price: result.calculated_hsd })
      .eq('id', hsd.id);

    if (syncErr) {
      errors.push('[' + hsd.code + '] sync master_hsd: ' + syncErr.message);
    } else {
      processed++;
    }
  }

  return {
    ok: errors.length === 0,
    processed,
    skipped,
    errors: errors.slice(0, 20),
  };
}

// ============================================================================
// MERGE WITH OVERRIDE
// ============================================================================
export function mergeWithOverride(
  masterDetail: Partial<HsdAlatParams> | null,
  override: ProjectAlatOverride | null
): Partial<HsdAlatParams> {
  const base = { ...DEFAULT_HSD_ALAT_PARAMS, ...(masterDetail || {}) };
  if (!override || !override.override_params) return base;
  return { ...base, ...override.override_params };
}

export async function calculateProjectHsdAlat(
  projectId: string,
  hsdId: string
): Promise<{ result: HsdAlatResult; has_override: boolean } | null> {
  const admin = createAdminClient();

  const detail = await getHsdAlatDetail(hsdId);

  const { data: override } = await (admin.from('project_hsd_alat_overrides') as any)
    .select('*')
    .eq('project_id', projectId)
    .eq('hsd_id', hsdId)
    .maybeSingle();

  const merged = mergeWithOverride(detail, override);
  const result = calculateHsdAlat(merged);

  if (override?.override_calculated_hsd != null) {
    result.calculated_hsd = Number(override.override_calculated_hsd);
  }

  return { result, has_override: !!override };
}