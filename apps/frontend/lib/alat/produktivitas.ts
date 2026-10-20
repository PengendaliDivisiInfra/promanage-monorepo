// ============================================================================
// ALAT PRODUKTIVITAS - Formula & Calculator (Fase 8.i Refactor)
// Referensi: Rochmanhadi + P2HSPP Suplemen P.5 Juli 1999
// Standar: AHSP PUPR (SE DJBK No. 47/SE/Dk/2026)
// ============================================================================

import { createAdminClient } from '@/lib/supabase/admin';
import {
  type AlatKategori,
  type AlatProduktivitasRow,
  type ProduktivitasInput,
  type ProduktivitasResult,
  DEFAULT_PRODUKTIVITAS_INPUT,
  PRODUKTIVITAS_FORMULA,
  PRODUKTIVITAS_LIMITS,
} from './types';

// ============================================================================
// CORE FORMULA - Pure function
// ============================================================================
export function calculateProduktivitas(
  input: Partial<ProduktivitasInput>
): ProduktivitasResult {
  const p: ProduktivitasInput = { ...DEFAULT_PRODUKTIVITAS_INPUT, ...input };
  const kategori = p.kategori;

  // Safety guard
  const efisiensi = p.efisiensi > 0 ? p.efisiensi : 1;

  let q_final = 0;
  let satuan: 'm3/jam' | 'm2/jam' | 'ton/jam' = 'm3/jam';
  const details: { label: string; value: number | string; unit?: string }[] = [];

  // ============================================================
  // 1. EXCAVATOR
  // Formula: Q = (q x 60 x Fb x Fa) / Ts
  // ============================================================
  if (kategori === 'excavator') {
    const Ts = p.cycle_time_menit > 0 ? p.cycle_time_menit : 1;
    const Fb = p.fill_factor > 0 ? p.fill_factor : 1;
    q_final = (p.kapasitas_bucket * 60 * Fb * efisiensi) / Ts;
    satuan = 'm3/jam';

    details.push({ label: 'q - Kapasitas', value: p.kapasitas_bucket, unit: 'm3' });
    details.push({ label: 'Fb - Faktor Bucket', value: Fb });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'Ts - Cycle Time', value: Ts, unit: 'menit' });
  }

  // ============================================================
  // 2. DUMP TRUCK
  // Formula: Q = (V x 60 x Fa) / (Ts x D)
  // ============================================================
  else if (kategori === 'dump_truck') {
    const Ts = p.cycle_time_menit > 0 ? p.cycle_time_menit : 1;
    const D = p.density > 0 ? p.density : 1;
    // V dalam m3, D dalam ton/m3 → hasil dalam m3/jam
    q_final = (p.dump_volume * 60 * efisiensi) / (Ts * D);
    satuan = 'm3/jam';

    details.push({ label: 'V - Kapasitas Bak', value: p.dump_volume, unit: 'm3' });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'Ts - Cycle Time', value: Ts, unit: 'menit' });
    details.push({ label: 'D - Density', value: D, unit: 'ton/m3' });
  }

  // ============================================================
  // 3. WHEEL LOADER
  // Formula: Q = (q x 60 x Fb x Fa) / Ts
  // ============================================================
  else if (kategori === 'wheel_loader') {
    const Ts = p.cycle_time_menit > 0 ? p.cycle_time_menit : 1;
    const Fb = p.fill_factor > 0 ? p.fill_factor : 1;
    q_final = (p.kapasitas_bucket * 60 * Fb * efisiensi) / Ts;
    satuan = 'm3/jam';

    details.push({ label: 'q - Kapasitas Bucket', value: p.kapasitas_bucket, unit: 'm3' });
    details.push({ label: 'Fb - Faktor Pengisian', value: Fb });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'Ts - Cycle Time', value: Ts, unit: 'menit' });
  }

  // ============================================================
  // 4. BULLDOZER
  // q = H^2 x L x Fd ; Q = (q x 60 x Fa) / Ts
  // ============================================================
  else if (kategori === 'bulldozer') {
    const Ts = p.cycle_time_menit > 0 ? p.cycle_time_menit : 1;
    const Fd = p.blade_factor > 0 ? p.blade_factor : 1;
    const q_per_siklus = Math.pow(p.blade_height, 2) * p.blade_length * Fd;
    q_final = (q_per_siklus * 60 * efisiensi) / Ts;
    satuan = 'm3/jam';

    details.push({ label: 'H - Tinggi Blade', value: p.blade_height, unit: 'm' });
    details.push({ label: 'L - Lebar Blade', value: p.blade_length, unit: 'm' });
    details.push({ label: 'Fd - Faktor Bilah', value: Fd });
    details.push({ label: 'q - Kapasitas per Siklus', value: round4(q_per_siklus), unit: 'm3' });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'Ts - Cycle Time', value: Ts, unit: 'menit' });
  }

  // ============================================================
  // 5. VIBRATORY ROLLER / TANDEM ROLLER
  // Formula: Q = (W x V x H x 1000 x Fa) / N
  // ============================================================
  else if (kategori === 'vibratory_roller' || kategori === 'tandem_roller') {
    const N = p.n_passes > 0 ? p.n_passes : 1;
    q_final = (p.roller_width * p.roller_speed * p.layer_thickness * 1000 * efisiensi) / N;
    satuan = 'm3/jam';

    details.push({ label: 'W - Lebar Drum', value: p.roller_width, unit: 'm' });
    details.push({ label: 'V - Kecepatan', value: p.roller_speed, unit: 'km/jam' });
    details.push({ label: 'H - Tebal Lapisan', value: p.layer_thickness, unit: 'm' });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'N - Jumlah Passes', value: N });
  }

  // ============================================================
  // 6. MOTOR GRADER
  // Formula: Q = V x (Le - Lo) x 1000 x Fa  → m2/jam
  // ============================================================
  else if (kategori === 'motor_grader') {
    const lebarEfektif = Math.max(p.effective_width - p.overlap_width, 0);
    q_final = p.grader_speed * lebarEfektif * 1000 * efisiensi;
    satuan = 'm2/jam';

    details.push({ label: 'V - Kecepatan', value: p.grader_speed, unit: 'km/jam' });
    details.push({ label: 'Le - Lebar Efektif', value: p.effective_width, unit: 'm' });
    details.push({ label: 'Lo - Overlap', value: p.overlap_width, unit: 'm' });
    details.push({ label: 'Lebar Bersih', value: round4(lebarEfektif), unit: 'm' });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
  }

  // ============================================================
  // 7. CRAWLER CRANE
  // Formula: Q = (q x 60 x Fa) / Ts  → ton/jam
  // ============================================================
  else if (kategori === 'crawler_crane') {
    const Ts = p.cycle_time_menit > 0 ? p.cycle_time_menit : 1;
    q_final = (p.kapasitas_bucket * 60 * efisiensi) / Ts;
    satuan = 'ton/jam';

    details.push({ label: 'q - Beban Angkat', value: p.kapasitas_bucket, unit: 'ton' });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'Ts - Cycle Time', value: Ts, unit: 'menit' });
  }

  // ============================================================
  // 8. CONCRETE MIXER
  // Formula: Q = (V x 60 x Fa) / Ts
  // ============================================================
  else if (kategori === 'concrete_mixer') {
    const Ts = p.cycle_time_menit > 0 ? p.cycle_time_menit : 1;
    q_final = (p.kapasitas_bucket * 60 * efisiensi) / Ts;
    satuan = 'm3/jam';

    details.push({ label: 'V - Kapasitas Output', value: p.kapasitas_bucket, unit: 'm3' });
    details.push({ label: 'Fa - Efisiensi', value: efisiensi });
    details.push({ label: 'Ts - Cycle Time', value: Ts, unit: 'menit' });
  }

  // ============================================================
  // 9. WATER PUMP
  // Formula: Q = q x 60 x Fa
  // ============================================================
  else if (kategori === 'water_pump') {
    q_final = p.pump_debit * 60 * efisiensi;
    satuan = 'm3/jam';

    details.push({ label: 'q - Debit Pompa', value: p.pump_debit, unit: 'm3/menit' });
    details.push({ label: 'Fa - Faktor Efisiensi (head loss)', value: efisiensi });
  }

  return {
    q_final: round2(q_final),
    satuan,
    formula_used: PRODUKTIVITAS_FORMULA[kategori],
    details,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

// ============================================================================
// VALIDATOR
// ============================================================================
export function validateProduktivitasInput(input: Partial<ProduktivitasInput>): string[] {
  const errors: string[] = [];

  const check = (key: keyof typeof PRODUKTIVITAS_LIMITS, label: string) => {
    const value = input[key as keyof ProduktivitasInput];
    if (value === undefined || value === null) return;
    const num = Number(value);
    if (!isFinite(num)) {
      errors.push(label + ' tidak valid');
      return;
    }
    const limits = PRODUKTIVITAS_LIMITS[key];
    if (num < limits.min || num > limits.max) {
      errors.push(label + ' harus antara ' + limits.min + ' - ' + limits.max);
    }
  };

  const kategori = input.kategori;

  // Universal
  check('efisiensi', 'Fa (Efisiensi)');

  // Per kategori - hanya validasi field yang relevan
  if (kategori === 'excavator' || kategori === 'wheel_loader') {
    check('kapasitas_bucket', 'q (Kapasitas)');
    check('fill_factor', 'Fb (Faktor Bucket)');
    check('cycle_time_menit', 'Ts (Cycle Time)');
  } else if (kategori === 'dump_truck') {
    check('dump_volume', 'V (Kapasitas Bak)');
    check('density', 'D (Density)');
    check('cycle_time_menit', 'Ts (Cycle Time)');
  } else if (kategori === 'bulldozer') {
    check('blade_height', 'H (Tinggi Blade)');
    check('blade_length', 'L (Lebar Blade)');
    check('blade_factor', 'Fd (Faktor Bilah)');
    check('cycle_time_menit', 'Ts (Cycle Time)');
  } else if (kategori === 'vibratory_roller' || kategori === 'tandem_roller') {
    check('roller_width', 'W (Lebar Drum)');
    check('roller_speed', 'V (Kecepatan)');
    check('layer_thickness', 'H (Tebal Lapisan)');
    check('n_passes', 'N (Passes)');
  } else if (kategori === 'motor_grader') {
    check('grader_speed', 'V (Kecepatan)');
    check('effective_width', 'Le (Lebar Efektif)');
    check('overlap_width', 'Lo (Overlap)');
  } else if (kategori === 'crawler_crane' || kategori === 'concrete_mixer') {
    check('kapasitas_bucket', 'q/V');
    check('cycle_time_menit', 'Ts (Cycle Time)');
  } else if (kategori === 'water_pump') {
    check('pump_debit', 'q (Debit)');
  }

  return errors;
}

// ============================================================================
// DB HELPERS
// ============================================================================
export async function listAlatProduktivitas(orgId: string): Promise<AlatProduktivitasRow[]> {
  const admin = createAdminClient();
  const { data } = await (admin.from('master_alat_produktivitas') as any)
    .select('*')
    .eq('org_id', orgId)
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  return data || [];
}

export async function getAlatProduktivitas(alatId: string): Promise<AlatProduktivitasRow | null> {
  const admin = createAdminClient();
  const { data } = await (admin.from('master_alat_produktivitas') as any)
    .select('*')
    .eq('id', alatId)
    .maybeSingle();
  return data || null;
}

// ============================================================================
// BUILD INPUT dari master_alat_produktivitas row
// ============================================================================
export function buildInputFromAlat(alat: AlatProduktivitasRow): Partial<ProduktivitasInput> {
  // NOTE: pakai `||` bukan `??` karena 0 = invalid untuk field di bawah
  // (kecuali overlap_width yang secara logika 0 = valid)
  return {
    kategori: alat.kategori,
    efisiensi: alat.efisiensi_default || 0.83,
    kapasitas_bucket: alat.kapasitas_bucket || 0.8,
    fill_factor: alat.fill_factor_default || 0.8,
    cycle_time_menit: alat.cycle_time_menit || (alat.cycle_time_detik / 60) || 0.42,
    dump_volume: alat.kapasitas_bucket || 5,
    density: 1.5,
    blade_height: alat.blade_height || 1.1,
    blade_length: alat.blade_length || 3.5,
    blade_factor: 0.8,
    roller_width: alat.roller_width || 2.1,
    roller_speed: alat.roller_speed || 4.0,
    layer_thickness: alat.layer_thickness || 0.2,
    n_passes: alat.n_passes || 6,
    grader_speed: alat.grader_speed || 4.0,
    effective_width: alat.effective_width || 3.1,
    overlap_width: alat.overlap_width || 0.3,
    pump_debit: alat.pump_debit || 0.5,
  };
}

// ============================================================================
// BUILD AHSP A.3 dari hasil produktivitas
// ============================================================================
export interface GenerateAHSPInput {
  alat: AlatProduktivitasRow;
  produktivitas: ProduktivitasResult;
  hsd_upah_operator_id?: string;
  hsd_bahan_bakar_id?: string;
  hsd_pelumas_id?: string;
  overhead_pct?: number;
}

export interface GenerateAHSPComponent {
  hsd_id: string;
  component_type: 'Upah' | 'Bahan' | 'Alat';
  coefficient: number;
  notes: string;
}

export interface GenerateAHSPPreview {
  ahsp_code: string;
  description: string;
  unit: string;
  components: GenerateAHSPComponent[];
  notes: string;
}

export function buildAHSPFromProduktivitas(input: GenerateAHSPInput): GenerateAHSPPreview {
  const { alat, produktivitas, hsd_upah_operator_id, hsd_bahan_bakar_id, hsd_pelumas_id } = input;

  const Q = produktivitas.q_final > 0 ? produktivitas.q_final : 1;
  const jam_per_unit = 1 / Q;

  const components: GenerateAHSPComponent[] = [];

  if (alat.hsd_id) {
    components.push({
      hsd_id: alat.hsd_id,
      component_type: 'Alat',
      coefficient: round4(jam_per_unit),
      notes: 'Alat: ' + alat.nama + ' (' + round2(Q) + ' ' + produktivitas.satuan + ')',
    });
  }

  if (hsd_upah_operator_id) {
    components.push({
      hsd_id: hsd_upah_operator_id,
      component_type: 'Upah',
      coefficient: round4(jam_per_unit),
      notes: 'Operator per unit (1 jam / ' + round2(Q) + ')',
    });
  }

  if (hsd_bahan_bakar_id) {
    components.push({
      hsd_id: hsd_bahan_bakar_id,
      component_type: 'Bahan',
      coefficient: round4(jam_per_unit),
      notes: 'BBM per unit (asumsi 1 L/jam)',
    });
  }

  if (hsd_pelumas_id) {
    components.push({
      hsd_id: hsd_pelumas_id,
      component_type: 'Bahan',
      coefficient: round4(jam_per_unit * 0.1),
      notes: 'Pelumas per unit (asumsi 0.1 L/jam)',
    });
  }

  const prefix = 'A.3.' + alat.kategori.toUpperCase().substring(0, 4) + '.';
  const suffix = Math.floor(Date.now() / 1000) % 10000;
  const ahsp_code = prefix + suffix;

  return {
    ahsp_code,
    description: 'Pekerjaan ' + alat.nama + ' - Q = ' + round2(Q) + ' ' + produktivitas.satuan,
    unit: produktivitas.satuan.replace('/jam', ''),
    components,
    notes: 'Auto-generate dari kalkulator produktivitas. Koefisien dapat di-tune manual.',
  };
}