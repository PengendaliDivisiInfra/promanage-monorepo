import type { WbsPerformanceMeta } from './types';

export type MetricType = 'spi' | 'cpi' | 'sv' | 'cv';
export type ThresholdType = 'low_critical' | 'low_warning' | 'high_critical' | 'high_warning';
export type NarrativeSeverity = 'critical' | 'warning';
export type NarrativeStatus = 'draft' | 'submitted' | 'approved';

export interface VarianceTrigger {
  wbs_code: string;      // '_PROJECT_' untuk project-level
  wbs_name: string;
  metric_type: MetricType;
  metric_value: number | null;
  threshold_type: ThresholdType;
  severity: NarrativeSeverity;
  metric_label: string;
  threshold_label: string;
}

export interface VarianceNarrative {
  id: string;
  project_id: string;
  month_key: string;
  wbs_code: string;
  wbs_name: string | null;
  metric_type: MetricType;
  metric_value: number | null;
  threshold_type: ThresholdType;
  severity: NarrativeSeverity;
  root_cause: string | null;
  corrective_action: string | null;
  target_resolution_date: string | null;
  responsible_party: string | null;
  status: NarrativeStatus;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NarrativeSaveInput {
  project_id: string;
  month_key: string;
  wbs_code: string;
  wbs_name: string | null;
  metric_type: MetricType;
  metric_value: number | null;
  threshold_type: ThresholdType;
  severity: NarrativeSeverity;
  root_cause: string;
  corrective_action: string;
  target_resolution_date: string | null;
  responsible_party: string | null;
}

export interface ReportBlockStatus {
  can_export: boolean;
  is_submitted: boolean;
  total_triggers: number;
  filled_count: number;
  unfilled: Array<{
    wbs_code: string;
    wbs_name: string;
    metric_type: MetricType;
    metric_value: number | null;
    severity: NarrativeSeverity;
    message: string;
  }>;
}

export interface NarrativeReportData {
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
  month_key: string;
  summary: {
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
    health: string;
  };
  triggers: VarianceTrigger[];
  narratives: VarianceNarrative[];
  meta: WbsPerformanceMeta;
}

export interface NarrativeReportOptions {
  include_signature: boolean;
  orientation: 'portrait' | 'landscape';
}

// ============================================================
// Threshold constants -- sesuai standar PMI/EVM internal
// ============================================================
export const NARRATIVE_THRESHOLD = {
  low_critical: 0.85,
  low_warning: 0.90,
  high_warning: 1.10,
  high_critical: 1.15,
} as const;

export function classifyThreshold(value: number): {
  threshold_type: ThresholdType;
  severity: NarrativeSeverity;
} | null {
  const t = NARRATIVE_THRESHOLD;
  if (value < t.low_critical) return { threshold_type: 'low_critical', severity: 'critical' };
  if (value < t.low_warning)  return { threshold_type: 'low_warning',  severity: 'warning' };
  if (value > t.high_critical) return { threshold_type: 'high_critical', severity: 'critical' };
  if (value > t.high_warning)  return { threshold_type: 'high_warning',  severity: 'warning' };
  return null;
}

export function metricLabel(m: MetricType): string {
  return m === 'spi' ? 'SPI' : m === 'cpi' ? 'CPI' : m === 'sv' ? 'SV' : 'CV';
}

export function thresholdLabel(t: ThresholdType): string {
  switch (t) {
    case 'low_critical':  return 'Sangat di bawah batas bawah (critical)';
    case 'low_warning':   return 'Di bawah batas bawah (warning)';
    case 'high_critical': return 'Sangat di atas batas atas (critical)';
    case 'high_warning':  return 'Di atas batas atas (warning)';
  }
}