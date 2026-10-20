// ============================================================
// IPMR -- Integrated Program Management Report Types
// ============================================================

export type WbsHealth = 'not_started' | 'on_track' | 'behind' | 'critical';
export type DataQuality = 'estimate' | 'partial' | 'complete';
export type Watermark = 'DRAFT' | 'APPROVED' | 'UNVERIFIED_COST_DATA';

export interface WbsPerformanceRow {
  id: string;
  wbs: string | null;
  wbs_description: string | null;
  name: string;
  outline_level: number;
  is_summary: boolean;
  bac: number;
  pv: number;
  ev: number;
  ac: number;
  sv: number;
  cv: number;
  spi: number | null;
  cpi: number | null;
  progress_pct: number;
  health: WbsHealth;
}

export interface WbsPerformanceTotals {
  bac: number;
  pv: number;
  ev: number;
  ac: number;
  sv: number;
  cv: number;
  spi: number | null;
  cpi: number | null;
  pv_ratio: number;
  ac_ratio: number;
  spi_valid: boolean;
  cpi_valid: boolean;
  spi_reason: string | null;
  cpi_reason: string | null;
}

export interface WbsPerformanceMeta {
  generated_at: string;
  period_label: string;
  project_health: WbsHealth;
  data_quality: DataQuality;
  watermark: Watermark;
  watermark_reason: string | null;
}

export interface WbsPerformanceData {
  project: {
    id: string;
    name: string;
    code: string;
    location: string | null;
    contract_number: string | null;
    contract_date: string | null;
    contract_value: number | null;
    owner_name: string | null;
  };
  company: {
    name: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    logo_url: string | null;
  };
  rows: WbsPerformanceRow[];
  totals: WbsPerformanceTotals;
  meta: WbsPerformanceMeta;
}

export interface WbsPerformanceOptions {
  include_cover: boolean;
  include_signature: boolean;
  orientation: 'portrait' | 'landscape';
}