import type { WbsHealth, WbsPerformanceTotals, WbsPerformanceMeta } from './types';

export interface ObsReportRow {
  obs_code: string;
  obs_name: string;
  cam_name: string | null;
  task_count: number;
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

export interface ObsReportData {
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
  rows: ObsReportRow[];
  totals: WbsPerformanceTotals;
  meta: WbsPerformanceMeta;
}

export interface ObsReportOptions {
  include_signature: boolean;
  orientation: 'portrait' | 'landscape';
}