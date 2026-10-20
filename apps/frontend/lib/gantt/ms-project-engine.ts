/**
 * PM_GANTT_ENGINE_V1 - MS Project-equivalent helpers
 * SSR-safe (no DOM refs) -- Cloudflare Workers compatible
 */

export type GanttTask = {
  id: string;
  name: string;
  task_code?: string;
  start_date: string;
  finish_date: string;
  duration_days: number;
  is_summary?: boolean;
  is_critical?: boolean;
  dependencies?: string[];
  progress_pct?: number;
  baseline_start_date?: string | null;
  baseline_finish_date?: string | null;
  resources?: Array<{ type: 'labor' | 'material' | 'equip'; label: string }>;
};

// ---------- 1. AUTO-SCHEDULING (FS propagation) ----------
export function autoSchedule(tasks: GanttTask[]): GanttTask[] {
  const byId = new Map(tasks.map((t) => [t.id, { ...t }]));
  const result: GanttTask[] = [];
  const visited = new Set<string>();

  function visit(taskId: string): void {
    if (visited.has(taskId)) return;
    const task = byId.get(taskId);
    if (!task) return;
    visited.add(taskId);
    (task.dependencies || []).forEach((predId) => visit(predId));

    if (task.dependencies && task.dependencies.length > 0) {
      let latestFinish: Date | null = null;
      for (const predId of task.dependencies) {
        const pred = byId.get(predId);
        if (!pred) continue;
        const predFinish = new Date(pred.finish_date);
        if (!latestFinish || predFinish > latestFinish) latestFinish = predFinish;
      }
      if (latestFinish) {
        const newStart = addDays(latestFinish, 1);
        const newFinish = addDays(newStart, Math.max(0, task.duration_days - 1));
        task.start_date = toIso(newStart);
        task.finish_date = toIso(newFinish);
      }
    }
    result.push(task);
  }

  for (const id of byId.keys()) visit(id);
  return result;
}

// ---------- 2. CRITICAL PATH ----------
export function computeCriticalPath(tasks: GanttTask[]): {
  criticalIds: Set<string>;
  totalFloat: Map<string, number>;
  projectDuration: number;
} {
  const scheduled = autoSchedule(tasks);
  const es = new Map<string, number>();
  const ef = new Map<string, number>();

  const ordered = topologicalSort(scheduled);
  const projectStart = scheduled.length
    ? new Date(Math.min(...scheduled.map((t) => new Date(t.start_date).getTime())))
    : new Date();

  for (const task of ordered) {
    const deps = task.dependencies || [];
    let est = 0;
    if (deps.length === 0) {
      est = daysBetween(projectStart, new Date(task.start_date));
    } else {
      est = Math.max(...deps.map((d) => ef.get(d) ?? 0), 0);
    }
    es.set(task.id, est);
    ef.set(task.id, est + task.duration_days);
  }

  const projectFinish = ef.size > 0 ? Math.max(...Array.from(ef.values()), 0) : 0;

  const ls = new Map<string, number>();
  const lf = new Map<string, number>();
  const reversed = [...ordered].reverse();
  for (const task of reversed) {
    const successors = scheduled.filter(
      (t) => (t.dependencies || []).includes(task.id)
    );
    let lft: number;
    if (successors.length === 0) {
      lft = projectFinish;
    } else {
      lft = Math.min(...successors.map((s) => ls.get(s.id) ?? projectFinish));
    }
    lf.set(task.id, lft);
    ls.set(task.id, lft - task.duration_days);
  }

  const totalFloat = new Map<string, number>();
  const criticalIds = new Set<string>();
  for (const task of scheduled) {
    const tf = (ls.get(task.id) ?? 0) - (es.get(task.id) ?? 0);
    totalFloat.set(task.id, tf);
    if (tf <= 0) criticalIds.add(task.id);
  }

  return { criticalIds, totalFloat, projectDuration: projectFinish };
}

// ---------- 3. BASELINE OFFSET ----------
export type BaselineOffset = {
  left: number;
  width: number;
  status: -1 | 0 | 1;
};

export function getBaselineOffset(
  task: GanttTask,
  projectStartIso: string
): BaselineOffset | null {
  if (!task.baseline_start_date || !task.baseline_finish_date) return null;
  const projectStart = new Date(projectStartIso);
  const bStart = new Date(task.baseline_start_date);
  const bFinish = new Date(task.baseline_finish_date);
  const left = daysBetween(projectStart, bStart);
  const width = Math.max(1, daysBetween(bStart, bFinish) + 1);
  const actualFinish = new Date(task.finish_date);
  let status: -1 | 0 | 1 = 0;
  if (actualFinish > bFinish) status = 1;
  else if (actualFinish < bFinish) status = -1;
  return { left, width, status };
}

// ---------- 4. RESOURCE AVATARS ----------
export function getResourceAvatars(
  task: GanttTask,
  maxVisible = 3
): Array<{ type: string; initials: string; colorClass: string }> {
  const resources = task.resources || [];
  return resources.slice(0, maxVisible).map((r) => {
    const initials = r.label
      .split(/\s+/)
      .map((w) => w[0] || '')
      .slice(0, 2)
      .join('')
      .toUpperCase();
    const colorClass =
      r.type === 'labor'
        ? 'pm-gantt-avatar--labor'
        : r.type === 'material'
        ? 'pm-gantt-avatar--material'
        : 'pm-gantt-avatar--equip';
    return { type: r.type, initials, colorClass };
  });
}

export function getHiddenResourceCount(task: GanttTask, maxVisible = 3): number {
  return Math.max(0, (task.resources?.length || 0) - maxVisible);
}

// ---------- HELPERS ----------
function addDays(d: Date, n: number): Date {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function topologicalSort(tasks: GanttTask[]): GanttTask[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const ordered: GanttTask[] = [];
  function visit(id: string) {
    if (visited.has(id)) return;
    const t = byId.get(id);
    if (!t) return;
    visited.add(id);
    (t.dependencies || []).forEach(visit);
    ordered.push(t);
  }
  tasks.forEach((t) => visit(t.id));
  return ordered;
}

// PM_GANTT_ENGINE_V1_END