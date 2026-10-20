// Layer 7 Baseline — types & snapshot diff (FIXED: match existing schema)

export interface BaselineSnapshot {
  id: string;
  task_code: string;
  name: string;
  wbs: string;
  start_date: string | null;
  finish_date: string | null;
  duration_days: number;
  cost: number;
  progress_pct: number;
  is_critical: boolean;
}

export interface BaselineSnapshotEnvelope {
  captured_at: string;
  task_count: number;
  tasks: BaselineSnapshot[];
}

export interface BaselineSlot {
  id: string;
  project_id: string;
  slot: number;
  name: string;
  description: string | null;
  is_active: boolean;
  snapshot_data: BaselineSnapshotEnvelope | BaselineSnapshot[] | null;
  created_at: string | null;
  created_by: string | null;
}

export type VarianceStatus =
  | 'on_track'
  | 'delayed'
  | 'advanced'
  | 'new'
  | 'removed';

export interface BaselineVarianceRow {
  task_id: string;
  wbs: string;
  name: string;
  baseline_start: string | null;
  baseline_finish: string | null;
  current_start: string | null;
  current_finish: string | null;
  variance_days: number;
  variance_start_days: number;
  status: VarianceStatus;
}

export interface BaselineSummary {
  total: number;
  delayed: number;
  advanced: number;
  onTrack: number;
  newTasks: number;
  removed: number;
  maxDelay: number;
  avgDelay: number;
}