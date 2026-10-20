export interface ReadinessState {
  material: boolean;
  alat: boolean;
  tenaga: boolean;
}

export interface LookaheadTask {
  id: string;
  wbs: string;
  name: string;
  start_date: string;
  finish_date: string;
  duration: number;
  progress_pct: number;
  assignee: string | null;
  is_critical: boolean;
  readiness: ReadinessState;
}

export interface WeeklyGroup {
  week_label: string;
  week_start: string;
  week_end: string;
  tasks: LookaheadTask[];
}

export interface LookaheadSummary {
  total: number;
  ready100: number;
  partial: number;
  notReady: number;
}

export const EMPTY_READINESS: ReadinessState = {
  material: false,
  alat: false,
  tenaga: false,
};