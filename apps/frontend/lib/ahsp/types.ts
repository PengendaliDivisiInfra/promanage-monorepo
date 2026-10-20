// ============================================================================
// AHSP TYPES (Enhanced — SE DJBK No. 47/SE/Dk/2026 Compliant)
// ============================================================================

export type ComponentType = 'Bahan' | 'Upah' | 'Alat';

export const MAX_OVERHEAD_PCT = 15; // Batas maksimum SE DJBK
export const MAX_SMKK_PCT = 5;      // Biaya SMKK maksimum
export const REGULATION_REF = 'SE DJBK No. 47/SE/Dk/2026';

// ============================================================================
// KATEGORI SDA (Dinamis, dari database)
// ============================================================================
export interface KategoriSDA {
  id: string;
  org_id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// MASTER AHSP
// ============================================================================
export interface MasterAHSP {
  id: string;
  org_id: string;
  ahsp_code: string;
  description: string;
  unit: string;
  sda_category: string | null;
  overhead_pct: number | null;
  smkk_pct: number | null;
  biaya_umum_pct: number | null;
  profit_pct: number | null;
  regulation_ref: string | null;
  version: number | null;
  is_template: boolean | null;
  is_normative: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AHSPComponent {
  id: string;
  ahsp_id: string;
  hsd_id: string;
  component_type: ComponentType;
  coefficient: number;
  created_at: string;
}

export interface AHSPComponentWithHSD extends AHSPComponent {
  hsd: {
    id: string;
    code: string;
    name: string;
    unit: string;
    base_price: number;
    actual_price: number;
    category: string;
  };
}

export interface AHSPWithComponents extends MasterAHSP {
  components: AHSPComponentWithHSD[];
  // Base (dari master_hsd.base_price)
  base_hsp: number;              // Total biaya langsung (D)
  overhead_base: number;         // Biaya umum & keuntungan (E)
  smkk_base: number;             // Biaya SMKK (F)
  grand_total_base: number;      // D + E + F
  // Actual (dari master_hsd.actual_price)
  actual_hsp: number;
  overhead_actual: number;
  smkk_actual: number;
  grand_total_actual: number;
  // Deviation
  deviation_pct: number;
}

// ============================================================================
// HSD ALAT DETAIL (Pasal 9)
// ============================================================================
export interface HSDAlatDetail {
  id: string;
  hsd_id: string;
  depreciation: number;
  insurance: number;
  tax: number;
  hours_per_year: number;
  fuel: number;
  oil: number;
  maintenance: number;
  operator_wage: number;
  helper_wage: number;
  efficiency_factor: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface HSDAlatCalculated extends HSDAlatDetail {
  fixed_cost_per_hour: number;
  variable_cost_per_hour: number;
  total_per_hour: number;
  hsd_final: number;
}

// ============================================================================
// CALCULATOR FUNCTIONS
// ============================================================================
export function calculateHSP(
  components: { coefficient: number; base_price: number; actual_price: number }[],
  overheadPct: number,
  smkkPct: number = 0
) {
  // Validasi batas regulasi
  const overhead_used = Math.min(overheadPct, MAX_OVERHEAD_PCT);
  const smkk_used = Math.min(smkkPct, MAX_SMKK_PCT);

  // Base calculation
  const base_hsp = components.reduce((sum, c) => sum + c.coefficient * c.base_price, 0);
  const actual_hsp = components.reduce((sum, c) => sum + c.coefficient * c.actual_price, 0);

  // Overhead & profit
  const overhead_base = base_hsp * (overhead_used / 100);
  const overhead_actual = actual_hsp * (overhead_used / 100);

  // SMKK (terpisah, sesuai SE DJBK)
  const smkk_base = base_hsp * (smkk_used / 100);
  const smkk_actual = actual_hsp * (smkk_used / 100);

  // Grand Total (D + E + F)
  const grand_total_base = base_hsp + overhead_base + smkk_base;
  const grand_total_actual = actual_hsp + overhead_actual + smkk_actual;

  // Deviation antara aktual vs base
  const deviation_pct = base_hsp > 0 ? ((actual_hsp - base_hsp) / base_hsp) * 100 : 0;

  return {
    base_hsp,
    actual_hsp,
    overhead_base,
    overhead_actual,
    smkk_base,
    smkk_actual,
    grand_total_base,
    grand_total_actual,
    deviation_pct,
    // Warnings
    overhead_capped: overheadPct > MAX_OVERHEAD_PCT,
    smkk_capped: smkkPct > MAX_SMKK_PCT,
  };
}

export function calculateHSDAlat(detail: Partial<HSDAlatDetail>): HSDAlatCalculated {
  const d = {
    depreciation: detail.depreciation || 0,
    insurance: detail.insurance || 0,
    tax: detail.tax || 0,
    hours_per_year: detail.hours_per_year || 2000,
    fuel: detail.fuel || 0,
    oil: detail.oil || 0,
    maintenance: detail.maintenance || 0,
    operator_wage: detail.operator_wage || 0,
    helper_wage: detail.helper_wage || 0,
    efficiency_factor: detail.efficiency_factor || 1.0,
  };

  const fixed_cost_per_hour = d.hours_per_year > 0
    ? (d.depreciation + d.insurance + d.tax) / d.hours_per_year : 0;
  const variable_cost_per_hour = d.fuel + d.oil + d.maintenance + d.operator_wage + d.helper_wage;
  const total_per_hour = fixed_cost_per_hour + variable_cost_per_hour;
  const hsd_final = d.efficiency_factor > 0 ? total_per_hour / d.efficiency_factor : total_per_hour;

  return {
    ...(detail as HSDAlatDetail),
    fixed_cost_per_hour,
    variable_cost_per_hour,
    total_per_hour,
    hsd_final,
  };
}

// ============================================================================
// CSV IMPORT TYPES
// ============================================================================
export interface AHSPImportRow {
  ahsp_code: string;
  description: string;
  unit: string;
  sda_category?: string;
  overhead_pct?: number;
  smkk_pct?: number;
  component_type: 'Bahan' | 'Upah' | 'Alat';
  hsd_code: string;
  coefficient: number;
}
// ============================================================================
// DRAFT COMPONENT (Fase 8.k — Generator AHSP Baru)
// ============================================================================
export interface DraftComponent {
  tempId: string;
  hsd_id: string;
  hsd_code: string;
  hsd_name: string;
  hsd_unit: string;
  component_type: ComponentType;
  coefficient: number;
  base_price: number;
  actual_price: number;
  // Manual mode (Fase 8.k.1)
  is_manual?: boolean;
  manual_code?: string;
  manual_name?: string;
  manual_unit?: string;
  manual_price?: number;
}

// Label PUPR untuk section header A/B/C
export const COMPONENT_SECTION: Record<ComponentType, { code: string; label: string }> = {
  'Upah': { code: 'A', label: 'TENAGA' },
  'Bahan': { code: 'B', label: 'BAHAN' },
  'Alat': { code: 'C', label: 'PERALATAN' },
};


// Prefix auto-code untuk HSD manual (Fase 8.k.1)
export const MANUAL_HSD_PREFIX: Record<ComponentType, string> = {
  'Upah':  'L',
  'Bahan': 'M',
  'Alat':  'E',
};