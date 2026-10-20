import type { WbsPerformanceMeta } from './types';

export interface EacVariant {
  method: string;
  label: string;
  formula: string;
  eac: number | null;
  etc: number | null;
  vac: number | null;
  description: string;
}

export interface ProjectionRow {
  month_key: string;
  month_label: string;
  is_actual: boolean;
  planned_cum_ev: number;
  planned_cum_ac: number;
  actual_or_forecast_cum_ev: number;
  actual_or_forecast_cum_ac: number;
}

export interface ExecutiveForecastData {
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
  current: {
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
    spi_reason: string | null;
    cpi_reason: string | null;
    tcpi_bac: number | null;
    tcpi_eac: number | null;
    tcpi_schedule_adjusted: number | null;
    eac_primary: number | null;
    eac_primary_method: string;
    etc_primary: number | null;
    vac_primary: number | null;
  };
  variants: EacVariant[];
  projections: ProjectionRow[];
  meta: WbsPerformanceMeta;
}

export interface ExecutiveForecastOptions {
  include_signature: boolean;
  orientation: 'portrait' | 'landscape';
}