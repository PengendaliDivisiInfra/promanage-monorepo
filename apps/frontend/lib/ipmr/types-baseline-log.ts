import type { WbsPerformanceMeta } from './types';

export type ChangeType = 'scope' | 'price' | 'time' | 'hybrid';

export interface BaselineChangeRow {
  id: string;
  project_id: string;
  from_slot: number;
  to_slot: number;
  change_type: ChangeType;
  sk_number: string;
  sk_date: string | null;
  reason: string;
  approver_name: string | null;
  approved_at: string | null;
  summary: BaselineChangeSummary | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface BaselineChangeSummary {
  task_count_total: number;
  task_count_changed_cost: number;
  task_count_changed_date: number;
  task_count_added: number;
  task_count_removed: number;
  delta_total_cost: number;
  delta_avg_duration_days: number;
  from_slot_label: string;
  to_slot_label: string;
}

export interface BaselineChangeLogData {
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
  changes: BaselineChangeRow[];
  meta: WbsPerformanceMeta;
}

export interface BaselineChangeSaveInput {
  project_id: string;
  from_slot: number;
  to_slot: number;
  change_type: ChangeType;
  sk_number: string;
  sk_date: string | null;
  reason: string;
  approver_name: string | null;
  approved_at: string | null;
  notes: string | null;
}

export interface RebaselineDiffPreview {
  from_slot: number;
  to_slot: number;
  from_slot_name: string;
  to_slot_name: string;
  summary: BaselineChangeSummary;
  rows: Array<{
    task_id: string;
    wbs: string;
    name: string;
    change_kind: 'cost' | 'date' | 'progress' | 'unchanged';
    old_start: string | null;
    new_start: string | null;
    old_finish: string | null;
    new_finish: string | null;
    old_cost: number | null;
    new_cost: number | null;
    delta_cost: number;
    delta_days: number;
  }>;
}

export function changeTypeLabel(t: ChangeType): string {
  switch (t) {
    case 'scope': return 'Lingkup (Scope)';
    case 'price': return 'Harga (Price)';
    case 'time': return 'Waktu (Time)';
    case 'hybrid': return 'Kombinasi (Hybrid)';
  }
}