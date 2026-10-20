// ============================================================
// Portfolio Liquidity Calendar types (SPI-aware + Inflow Termijn)
// ============================================================

export interface LiquidityMonth {
  month_key: string;
  month_label: string;
  is_past: boolean;
  is_current: boolean;
  planned_cash_out: number;
  actual_cash_out: number;
  forecast_cash_out: number;
  cumulative_planned: number;
  cumulative_actual: number;
  cumulative_forecast: number;
  inflow_termijn: number;
  net_cash_flow: number;
  cumulative_net: number;
  project_count: number;
}

export interface LiquidityProjectBreakdown {
  project_id: string;
  project_name: string;
  project_code: string;
  bac: number;
  spi: number | null;
  spi_shift_months: number;
  contract_value: number | null;
  monthly_planned: number[];
  monthly_actual: number[];
  monthly_shifted: number[];
  monthly_inflow: number[];
}

export interface PortfolioLiquidityData {
  generated_at: string;
  period_label: string;
  months: LiquidityMonth[];
  current_month_key: string;
  projects: LiquidityProjectBreakdown[];
  totals: {
    total_planned: number;
    total_actual: number;
    total_forecast: number;
    total_inflow: number;
    peak_month_key: string;
    peak_month_value: number;
    avg_monthly: number;
    shifted_project_count: number;
    net_position: number;
  };
  spi_policy: {
    on_track_threshold: number;
    delay_threshold: number;
    formula: string;
  };
}