// ============================================================================
// HSD ALAT - Type Definitions (Fase 8.m)
// Formula: Tabel II.1 Pasal 9 SE DJBK No. 47/SE/Dk/2026
// ============================================================================

export interface HsdAlatParams {
  // Fixed cost components (G)
  harga_pokok: number;
  nilai_sisa_pct: number;
  umur_ekonomis_tahun: number;
  jam_operasi_per_tahun: number;
  faktor_angsuran: number;
  rate_asuransi_pct: number;

  // Variable cost components (P)
  harga_bahan_bakar: number;
  konsumsi_bahan_bakar: number;
  harga_pelumas: number;
  konsumsi_pelumas: number;
  biaya_perawatan_pct: number;
  biaya_perbaikan_pct: number;
  upah_operator: number;
  upah_pembantu: number;
  jumlah_pembantu: number;
  faktor_efisiensi: number;
}

export interface HsdAlatResult {
  // Fixed cost breakdown (G)
  nilai_sisa: number;
  depresiasi_per_jam: number;
  pengembalian_modal: number;
  asuransi_pajak: number;
  fixed_cost_per_hour: number;

  // Variable cost breakdown (P)
  biaya_bahan_bakar: number;
  biaya_pelumas: number;
  biaya_perawatan: number;
  biaya_perbaikan: number;
  biaya_upah: number;
  variable_cost_per_hour: number;

  // Final
  subtotal_hsd: number;
  calculated_hsd: number;
}

export interface HsdAlatDetailRow extends HsdAlatParams {
  id: string;
  hsd_id: string;
  calculated_hsd: number | null;
  last_calculated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectAlatOverride {
  id: string;
  project_id: string;
  hsd_id: string;
  override_params: Partial<HsdAlatParams>;
  override_calculated_hsd: number | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// DEFAULTS & LIMITS
// ============================================================================

export const DEFAULT_HSD_ALAT_PARAMS: HsdAlatParams = {
  harga_pokok: 0,
  nilai_sisa_pct: 10,
  umur_ekonomis_tahun: 5,
  jam_operasi_per_tahun: 2000,
  faktor_angsuran: 0.3,
  rate_asuransi_pct: 0.5,
  harga_bahan_bakar: 15000,
  konsumsi_bahan_bakar: 0,
  harga_pelumas: 45000,
  konsumsi_pelumas: 0,
  biaya_perawatan_pct: 5,
  biaya_perbaikan_pct: 3,
  upah_operator: 35000,
  upah_pembantu: 25000,
  jumlah_pembantu: 1,
  faktor_efisiensi: 0.83,
};

export const HSD_ALAT_LIMITS = {
  nilai_sisa_pct:        { min: 0,   max: 50 },
  faktor_angsuran:       { min: 0,   max: 1 },
  rate_asuransi_pct:     { min: 0,   max: 5 },
  biaya_perawatan_pct:   { min: 0,   max: 20 },
  biaya_perbaikan_pct:   { min: 0,   max: 20 },
  faktor_efisiensi:      { min: 0.3, max: 1.0 },
  jam_operasi_per_tahun: { min: 500, max: 8760 },
  umur_ekonomis_tahun:   { min: 1,   max: 30 },
  jumlah_pembantu:       { min: 0,   max: 5 },
} as const;

// ============================================================================
// PRESET ALAT UMUM (untuk seed/quick-fill)
// Referensi: P2HSPP Suplemen P.5 Juli 1999 + harga pasaran PUPR 2025/2026
// ============================================================================

export interface AlatPreset {
  nama: string;
  harga_pokok: number;
  konsumsi_bahan_bakar: number;
  konsumsi_pelumas: number;
  jumlah_pembantu: number;
  faktor_efisiensi: number;
}

export const ALAT_PRESETS: Record<string, AlatPreset> = {
  'Excavator 80-140 HP': {
    nama: 'Excavator 80-140 HP',
    harga_pokok: 1_400_000_000,
    konsumsi_bahan_bakar: 15,
    konsumsi_pelumas: 0.35,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Excavator 140-200 HP': {
    nama: 'Excavator 140-200 HP',
    harga_pokok: 2_200_000_000,
    konsumsi_bahan_bakar: 22,
    konsumsi_pelumas: 0.50,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Dump Truck 6-8 Ton': {
    nama: 'Dump Truck 6-8 Ton',
    harga_pokok: 650_000_000,
    konsumsi_bahan_bakar: 8,
    konsumsi_pelumas: 0.18,
    jumlah_pembantu: 0,
    faktor_efisiensi: 0.83,
  },
  'Dump Truck 10-12 Ton': {
    nama: 'Dump Truck 10-12 Ton',
    harga_pokok: 950_000_000,
    konsumsi_bahan_bakar: 11,
    konsumsi_pelumas: 0.25,
    jumlah_pembantu: 0,
    faktor_efisiensi: 0.83,
  },
  'Wheel Loader 1.0-1.5 m3': {
    nama: 'Wheel Loader 1.0-1.5 m3',
    harga_pokok: 1_500_000_000,
    konsumsi_bahan_bakar: 16,
    konsumsi_pelumas: 0.38,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Bulldozer 100-150 HP': {
    nama: 'Bulldozer 100-150 HP',
    harga_pokok: 2_500_000_000,
    konsumsi_bahan_bakar: 24,
    konsumsi_pelumas: 0.55,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Vibratory Roller 8-10 Ton': {
    nama: 'Vibratory Roller 8-10 Ton',
    harga_pokok: 1_100_000_000,
    konsumsi_bahan_bakar: 12,
    konsumsi_pelumas: 0.28,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Tandem Roller 6-8 Ton': {
    nama: 'Tandem Roller 6-8 Ton',
    harga_pokok: 850_000_000,
    konsumsi_bahan_bakar: 9,
    konsumsi_pelumas: 0.22,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Motor Grader 100-150 HP': {
    nama: 'Motor Grader 100-150 HP',
    harga_pokok: 2_000_000_000,
    konsumsi_bahan_bakar: 18,
    konsumsi_pelumas: 0.42,
    jumlah_pembantu: 1,
    faktor_efisiensi: 0.83,
  },
  'Asphalt Finisher': {
    nama: 'Asphalt Finisher',
    harga_pokok: 3_500_000_000,
    konsumsi_bahan_bakar: 12,
    konsumsi_pelumas: 0.30,
    jumlah_pembantu: 3,
    faktor_efisiensi: 0.83,
  },
  'Concrete Mixer 0.5 m3': {
    nama: 'Concrete Mixer 0.5 m3',
    harga_pokok: 85_000_000,
    konsumsi_bahan_bakar: 4,
    konsumsi_pelumas: 0.10,
    jumlah_pembantu: 2,
    faktor_efisiensi: 0.83,
  },
  'Water Pump 3-6 inch': {
    nama: 'Water Pump 3-6 inch',
    harga_pokok: 45_000_000,
    konsumsi_bahan_bakar: 3,
    konsumsi_pelumas: 0.08,
    jumlah_pembantu: 0,
    faktor_efisiensi: 0.83,
  },
};