// ============================================================
// RAB PDF Generator — Type Definitions
// ============================================================

export interface CompanyInfo {
  name: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
}

export interface ProjectInfo {
  id: string;
  name: string;
  code: string;
  location: string | null;
  contract_number: string | null;
  contract_date: string | null;
  contract_value: number | null;
  owner_name: string | null;
  owner_address: string | null;
  owner_contact: string | null;
}

// ============================================================
// RAB Item — dari Tasks (yang punya AHSP + volume)
// ============================================================
export interface RabItem {
  wbs_code: string;
  task_name: string;
  ahsp_code: string | null;
  ahsp_description: string | null;
  unit: string | null;
  volume: number;
  volume_unit: string | null;
  unit_price: number;       // harga satuan (HSP)
  subtotal: number;         // volume × unit_price
  outline_level: number;    // untuk indent
  is_summary: boolean;      // summary row (WBS parent)

  unit_price_actual?: number;
  subtotal_actual?: number;
}

// ============================================================
// Resource Summary — dari task_resources rollup
// ============================================================
export interface ResourceItem {
  hsd_code: string;
  hsd_name: string;
  unit: string;
  category: 'Upah' | 'Bahan' | 'Alat';
  total_qty: number;
  unit_price: number;
  subtotal: number;
  unit_price_actual?: number;
  subtotal_actual?: number;
}

export interface ResourceSummary {
  upah: ResourceItem[];
  bahan: ResourceItem[];
  alat: ResourceItem[];
  total_upah: number;
  total_bahan: number;
  total_alat: number;
  total_upah_actual: number;
  total_bahan_actual: number;
  total_alat_actual: number;
  grand_total: number;
  grand_total_actual: number;
}

// ============================================================
// RAB Data Bundle — semua yang dibutuhkan untuk generate PDF
// ============================================================

// ============================================================
// AHSP Summary — group items by ahsp_code
// ============================================================
export interface AhspSummaryItem {
  ahsp_code: string;
  ahsp_description: string | null;
  unit: string | null;
  task_count: number;
  total_volume: number;
  total_cost: number;
}

// Update RabData untuk include ahspSummary

export interface RabData {
  project: ProjectInfo;
  company: CompanyInfo;
  items: RabItem[];
  resources: ResourceSummary;
  ahsp_summary: AhspSummaryItem[];
  // Totals untuk cover
  total_rab: number;
  overhead_pct: number;
  smkk_pct: number;
  total_overhead: number;
  total_smkk: number;
  total_actual: number;
  total_actual_overhead: number;
  grand_total_actual: number;
  variance: number;
  variance_pct: number;
  grand_total: number;
  generated_at: string; // ISO timestamp
}

// ============================================================
// Options untuk PDF generation
// ============================================================
export interface PdfOptions {
  include_cover: boolean;
  include_rab: boolean;
  include_resources: boolean;
  include_signature: boolean;
  orientation?: 'portrait' | 'landscape';
}