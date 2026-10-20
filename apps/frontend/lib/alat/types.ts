// ============================================================================
// ALAT PRODUKTIVITAS - Type Definitions (Fase 8.i Refactor)
// Referensi: Rochmanhadi + P2HSPP Suplemen P.5 Juli 1999
// Standar: AHSP PUPR (SE DJBK No. 47/SE/Dk/2026)
// ============================================================================

export type AlatKategori =
  | 'excavator'
  | 'dump_truck'
  | 'wheel_loader'
  | 'bulldozer'
  | 'vibratory_roller'
  | 'tandem_roller'
  | 'motor_grader'
  | 'crawler_crane'
  | 'concrete_mixer'
  | 'water_pump';

export interface AlatProduktivitasRow {
  id: string;
  org_id: string;
  kategori: AlatKategori;
  nama: string;
  deskripsi: string | null;

  // Kolom legacy (tetap ada untuk backward compat)
  kapasitas_bucket: number;
  cycle_time_detik: number;
  fill_factor_default: number;
  efisiensi_default: number;
  swell_factor_default: number;

  // Kolom baru (migration 016)
  cycle_time_menit: number | null;
  blade_height: number | null;
  blade_length: number | null;
  roller_width: number | null;
  roller_speed: number | null;
  layer_thickness: number | null;
  n_passes: number | null;
  grader_speed: number | null;
  effective_width: number | null;
  overlap_width: number | null;
  pump_debit: number | null;

  hsd_id: string | null;
  catatan: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// INPUT - semua field optional, tinggal isi sesuai kategori
// ============================================================================
export interface ProduktivitasInput {
  kategori: AlatKategori;

  // === Universal ===
  efisiensi: number;              // Fa (0.3 - 1.0)

  // === Bucket-based (Excavator, WL, Bulldozer, Crane, Mixer) ===
  kapasitas_bucket: number;       // q atau V (m3)
  cycle_time_menit: number;       // Ts (MENIT, bukan detik)
  fill_factor: number;            // Fb - hanya Excavator & WL

  // === Khusus Bulldozer ===
  blade_height: number;           // H (m)
  blade_length: number;           // L (m)
  blade_factor: number;           // Fd

  // === Khusus Dump Truck ===
  dump_volume: number;            // V - kapasitas bak (m3)
  density: number;                // D (ton/m3)

  // === Khusus Roller (Vibratory/Tandem) ===
  roller_width: number;           // W (m)
  roller_speed: number;           // V (km/jam)
  layer_thickness: number;        // H (m)
  n_passes: number;               // N (passes)

  // === Khusus Motor Grader ===
  grader_speed: number;           // V (km/jam)
  effective_width: number;        // Le (m)
  overlap_width: number;          // Lo (m)

  // === Khusus Water Pump ===
  pump_debit: number;             // q (m3/menit)
}

export interface ProduktivitasResult {
  // Debug / intermediate
  formula_used: string;
  satuan: 'm3/jam' | 'm2/jam' | 'ton/jam';

  // Final
  q_final: number;

  // Detail komponen
  details: {
    label: string;
    value: number | string;
    unit?: string;
  }[];
}

// ============================================================================
// FORMULA STRINGS - untuk display di UI
// ============================================================================
export const PRODUKTIVITAS_FORMULA: Record<AlatKategori, string> = {
  excavator:        'Q = (q x 60 x Fb x Fa) / Ts',
  dump_truck:       'Q = (V x 60 x Fa) / (Ts x D)',
  wheel_loader:     'Q = (q x 60 x Fb x Fa) / Ts',
  bulldozer:        'q = H^2 x L x Fd ; Q = (q x 60 x Fa) / Ts',
  vibratory_roller: 'Q = (W x V x H x 1000 x Fa) / N',
  tandem_roller:    'Q = (W x V x H x 1000 x Fa) / N',
  motor_grader:     'Q = V x (Le - Lo) x 1000 x Fa',
  crawler_crane:    'Q = (q x 60 x Fa) / Ts',
  concrete_mixer:   'Q = (V x 60 x Fa) / Ts',
  water_pump:       'Q = q x 60 x Fa',
};

// ============================================================================
// LABEL notasi referensi (Fa, Fb, Fd, dst)
// ============================================================================
export const FIELD_LABELS: Record<AlatKategori, Record<string, string>> = {
  excavator: {
    kapasitas_bucket: 'q - Kapasitas Bucket (m3)',
    fill_factor:      'Fb - Faktor Bucket',
    cycle_time_menit: 'Ts - Waktu Siklus (menit)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  dump_truck: {
    dump_volume:      'V - Kapasitas Bak (m3)',
    density:          'D - Density Material (ton/m3)',
    cycle_time_menit: 'Ts - Waktu Siklus (menit)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  wheel_loader: {
    kapasitas_bucket: 'q - Kapasitas Bucket (m3)',
    fill_factor:      'Fb - Faktor Pengisian',
    cycle_time_menit: 'Ts - Waktu Siklus (menit)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  bulldozer: {
    blade_height:     'H - Tinggi Blade (m)',
    blade_length:     'L - Lebar Blade (m)',
    blade_factor:     'Fd - Faktor Bilah',
    cycle_time_menit: 'Ts - Waktu Siklus (menit)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  vibratory_roller: {
    roller_width:     'W - Lebar Drum (m)',
    roller_speed:     'V - Kecepatan Operasi (km/jam)',
    layer_thickness:  'H - Tebal Lapisan (m)',
    n_passes:         'N - Jumlah Passes',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  tandem_roller: {
    roller_width:     'W - Lebar Drum (m)',
    roller_speed:     'V - Kecepatan Operasi (km/jam)',
    layer_thickness:  'H - Tebal Lapisan (m)',
    n_passes:         'N - Jumlah Passes',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  motor_grader: {
    grader_speed:     'V - Kecepatan Operasi (km/jam)',
    effective_width:  'Le - Lebar Efektif (m)',
    overlap_width:    'Lo - Overlap (m)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  crawler_crane: {
    kapasitas_bucket: 'q - Beban per Angkat (ton)',
    cycle_time_menit: 'Ts - Waktu Siklus (menit)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  concrete_mixer: {
    kapasitas_bucket: 'V - Kapasitas Output per Batch (m3)',
    cycle_time_menit: 'Ts - Waktu Siklus (menit)',
    efisiensi:        'Fa - Efisiensi Kerja',
  },
  water_pump: {
    pump_debit:       'q - Debit Pompa (m3/menit)',
    efisiensi:        'Fa - Faktor Efisiensi (head loss)',
  },
};

// ============================================================================
// LIMITS
// ============================================================================
export const PRODUKTIVITAS_LIMITS = {
  efisiensi:          { min: 0.30, max: 1.00 },
  kapasitas_bucket:   { min: 0,    max: 100 },
  fill_factor:        { min: 0.30, max: 1.10 },
  cycle_time_menit:   { min: 0.10, max: 60 },
  blade_height:       { min: 0.30, max: 3.00 },
  blade_length:       { min: 1.00, max: 10.00 },
  blade_factor:       { min: 0.30, max: 1.10 },
  dump_volume:        { min: 0.50, max: 50 },
  density:            { min: 0.50, max: 3.00 },
  roller_width:       { min: 0.50, max: 5.00 },
  roller_speed:       { min: 0.50, max: 15.00 },
  layer_thickness:    { min: 0.05, max: 1.00 },
  n_passes:           { min: 1,    max: 20 },
  grader_speed:       { min: 0.50, max: 15.00 },
  effective_width:    { min: 0.50, max: 8.00 },
  overlap_width:      { min: 0,    max: 2.00 },
  pump_debit:         { min: 0.01, max: 100 },
} as const;

// ============================================================================
// DEFAULT input (fallback universal)
// ============================================================================
export const DEFAULT_PRODUKTIVITAS_INPUT: ProduktivitasInput = {
  kategori: 'excavator',
  efisiensi: 0.83,
  kapasitas_bucket: 0.8,
  cycle_time_menit: 0.42,
  fill_factor: 0.8,
  blade_height: 1.1,
  blade_length: 3.5,
  blade_factor: 0.8,
  dump_volume: 5,
  density: 1.5,
  roller_width: 2.1,
  roller_speed: 4.0,
  layer_thickness: 0.2,
  n_passes: 6,
  grader_speed: 4.0,
  effective_width: 3.1,
  overlap_width: 0.3,
  pump_debit: 0.5,
};