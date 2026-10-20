import type {
  BaselineSnapshot,
  BaselineSnapshotEnvelope,
  BaselineVarianceRow,
  VarianceStatus,
  BaselineSummary,
} from './types';

interface CurrentTaskLite {
  id: string;
  wbs: string;
  name: string;
  start_date: string | null;
  finish_date: string | null;
  progress_pct: number;
}

/**
 * Unwrap snapshot_data — bisa envelope { tasks: [...] } atau array langsung.
 */
export function extractTasks(data: any): BaselineSnapshot[] {
  if (!data) return [];
  if (Array.isArray(data)) return data as BaselineSnapshot[];
  const env = data as BaselineSnapshotEnvelope;
  if (Array.isArray(env.tasks)) return env.tasks;
  return [];
}

export function daysBetween(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const da = new Date(a + 'T00:00:00Z').getTime();
  const db = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((db - da) / 86400000);
}

export function compareTasks(
  snapshot: BaselineSnapshot[],
  currentTasks: CurrentTaskLite[]
): BaselineVarianceRow[] {
  const map = new Map(snapshot.map(s => [s.id, s]));
  const rows: BaselineVarianceRow[] = [];
  const seen = new Set<string>();

  for (const task of currentTasks) {
    seen.add(task.id);
    const base = map.get(task.id);

    if (!base) {
      rows.push({
        task_id: task.id,
        wbs: task.wbs,
        name: task.name,
        baseline_start: null,
        baseline_finish: null,
        current_start: task.start_date,
        current_finish: task.finish_date,
        variance_days: 0,
        variance_start_days: 0,
        status: 'new',
      });
      continue;
    }

    const varFinish = daysBetween(base.finish_date, task.finish_date) ?? 0;
    const varStart = daysBetween(base.start_date, task.start_date) ?? 0;

    let status: VarianceStatus = 'on_track';
    if (varFinish > 0) status = 'delayed';
    else if (varFinish < 0) status = 'advanced';

    rows.push({
      task_id: task.id,
      wbs: task.wbs,
      name: task.name,
      baseline_start: base.start_date,
      baseline_finish: base.finish_date,
      current_start: task.start_date,
      current_finish: task.finish_date,
      variance_days: varFinish,
      variance_start_days: varStart,
      status,
    });
  }

  for (const s of snapshot) {
    if (!seen.has(s.id)) {
      rows.push({
        task_id: s.id,
        wbs: s.wbs,
        name: s.name,
        baseline_start: s.start_date,
        baseline_finish: s.finish_date,
        current_start: null,
        current_finish: null,
        variance_days: 0,
        variance_start_days: 0,
        status: 'removed',
      });
    }
  }

  return rows.sort((a, b) => a.wbs.localeCompare(b.wbs, undefined, { numeric: true }));
}

export function summarize(rows: BaselineVarianceRow[]): BaselineSummary {
  const delayed = rows.filter(r => r.status === 'delayed');
  const advanced = rows.filter(r => r.status === 'advanced');
  const onTrack = rows.filter(r => r.status === 'on_track');
  const newTasks = rows.filter(r => r.status === 'new');
  const removed = rows.filter(r => r.status === 'removed');
  const maxDelay = delayed.reduce((m, r) => Math.max(m, r.variance_days), 0);
  const avgDelay = delayed.length
    ? Math.round(delayed.reduce((s, r) => s + r.variance_days, 0) / delayed.length)
    : 0;

  return {
    total: rows.length,
    delayed: delayed.length,
    advanced: advanced.length,
    onTrack: onTrack.length,
    newTasks: newTasks.length,
    removed: removed.length,
    maxDelay,
    avgDelay,
  };
}

export function diffTwoSnapshots(
  older: BaselineSnapshot[],
  newer: BaselineSnapshot[]
): BaselineVarianceRow[] {
  const currentTasks: CurrentTaskLite[] = newer.map(s => ({
    id: s.id,
    wbs: s.wbs,
    name: s.name,
    start_date: s.start_date,
    finish_date: s.finish_date,
    progress_pct: s.progress_pct,
  }));
  return compareTasks(older, currentTasks);
}

export function statusLabel(s: VarianceStatus): string {
  switch (s) {
    case 'on_track': return 'On Track';
    case 'delayed': return 'Delayed';
    case 'advanced': return 'Advanced';
    case 'new': return 'New';
    case 'removed': return 'Removed';
  }
}

export function statusColor(s: VarianceStatus): string {
  switch (s) {
    case 'on_track': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'delayed': return 'bg-red-100 text-red-800 border-red-200';
    case 'advanced': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'new': return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'removed': return 'bg-gray-100 text-gray-700 border-gray-200';
  }
}