// Layer 6 Tracking - types

export type ProgressSnapshot = {
  id: string;
  task_id: string;
  project_id: string;
  progress_pct: number;
  recorded_at: string;
  recorded_by: string | null;
  notes: string | null;
  source: 'manual' | 'auto' | 'backfill';
};

export type MilestoneRow = {
  id: string;
  task_code: string;
  name: string;
  wbs: string;
  start_date: string | null;
  finish_date: string | null;
  progress_pct: number;
  status: 'planned' | 'in_progress' | 'done' | 'late';
  variance_days: number;
};

export type DelayRow = {
  id: string;
  task_code: string;
  name: string;
  finish_date: string | null;
  deadline: string | null;
  delay_days: number;
  progress_pct: number;
};
