// ============================================================
// Portfolio Performance Report types
// (Agregat multi-proyek -- BUKAN dokumen IPMR resmi)
// ============================================================

export interface PortfolioProjectRow {
  project_id: string;
  project_name: string;
  project_code: string;
  contract_number: string | null;
  bac: number;
  pv: number;
  ev: number;
  ac: number;
  sv: number;
  cv: number;
  spi: number | null;
  cpi: number | null;
  spi_valid: boolean;
  cpi_valid: boolean;
  eac: number | null;
  etc: number | null;
  vac: number | null;
  eac_method: string;
  progress_pct: number;
  task_count: number;
  health: 'not_started' | 'on_track' | 'behind' | 'critical';
}

export interface PortfolioTotals {
  project_count: number;
  total_bac: number;
  total_pv: number;
  total_ev: number;
  total_ac: number;
  total_sv: number;
  total_cv: number;
  portfolio_spi: number | null;
  portfolio_cpi: number | null;
  spi_valid: boolean;
  cpi_valid: boolean;
  portfolio_eac: number | null;
  portfolio_etc: number | null;
  portfolio_vac: number | null;
  portfolio_eac_method: string;
}

export interface PortfolioReportData {
  generated_at: string;
  period_label: string;
  rows: PortfolioProjectRow[];
  totals: PortfolioTotals;
  top_risks: PortfolioProjectRow[];
}