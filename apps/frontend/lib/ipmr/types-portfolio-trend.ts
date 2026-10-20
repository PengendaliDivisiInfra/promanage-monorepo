// ============================================================
// Portfolio Historical Trend types
// ============================================================

export interface PortfolioTrendPoint {
  month_key: string;
  month_label: string;
  project_count: number;
  ev: number;
  pv: number;
  ac: number;
  spi: number | null;
  cpi: number | null;
  eac: number | null;
  vac: number | null;
}

export interface PortfolioTrendData {
  generated_at: string;
  points: PortfolioTrendPoint[];
  has_data: boolean;
  latest_month: string | null;
  baseline_bac: number;
}