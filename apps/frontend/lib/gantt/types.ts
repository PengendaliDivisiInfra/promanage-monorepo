// Gantt Chart - types & shared constants

export type ZoomLevel = 'day' | 'week' | 'month' | 'quarter';
export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF';

export interface GanttTask {
  id: string;
  task_code: string;
  name: string;
  wbs: string | null;
  outline_level: number | null;
  duration_days: number | null;
  start_date: string | null;
  finish_date: string | null;
  is_critical: boolean | null;
  is_summary: boolean | null;
  is_milestone: boolean | null;
  progress_pct: number | null;
  dependencies: string[] | null;
  priority?: string | null;
  // Baseline (opsional)
  constraint_type?: string | null;
  actual_start_date?: string | null;
  actual_finish_date?: string | null;
  constraint_date?: string | null;
  baseline_start?: string | null;
  baseline_finish?: string | null;
  // Resources (opsional)
  resource_summary?: string | null;
}

export interface GanttDependency {
  fromTaskCode: string;
  toTaskCode: string;
  type: DependencyType;
  lag_days?: number;
}

export const ZOOM_CONFIG: Record<ZoomLevel, { dayWidth: number; label: string; headerFormat: 'day' | 'week' | 'month' }> = {
  day:     { dayWidth: 28, label: 'Hari',    headerFormat: 'day' },
  week:    { dayWidth: 12, label: 'Minggu',  headerFormat: 'week' },
  month:   { dayWidth: 6,  label: 'Bulan',   headerFormat: 'month' },
  quarter: { dayWidth: 3,  label: 'Kuartal', headerFormat: 'month' },
};

export const ROW_HEIGHT = 28;
export const TABLE_WIDTH = 680; // MS Project style split

export const BAR_COLORS = {
  summary:   { fill: '#1f2937', border: '#111827' },  // hitam
  task:      { fill: '#3b82f6', border: '#1e40af' },  // biru
  critical:  { fill: '#dc2626', border: '#991b1b' },  // merah
  milestone: { fill: '#a855f7', border: '#6b21a8' },  // ungu
  baseline:  { fill: 'transparent', border: '#9ca3af' },
};