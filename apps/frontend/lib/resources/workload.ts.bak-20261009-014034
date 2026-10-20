import { createAdminClient } from '@/lib/supabase/admin';

export interface ResourceWorkloadWeek {
  resource_id: string;
  resource_code: string | null;
  resource_name: string;
  category: string | null;
  unit: string | null;
  week_start: string;
  week_label: string;
  total_units: number;
  total_cost: number;
  assignment_count: number;
  overallocated: boolean;
  capacity: number;
}

export interface WorkloadSummary {
  weeks: { week_start: string; week_label: string }[];
  resources: {
    id: string;
    code: string | null;
    name: string;
    category: string | null;
    unit: string | null;
    weekly: number[];
    total_cost: number;
    overallocated_count: number;
  }[];
  overallocated_total: number;
}

// ============================================================
// Helpers
// ============================================================
function startOfWeek(d: Date): Date {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Senin = start
  date.setDate(date.getDate() + diff);
  return date;
}

function addDays(d: Date, n: number): Date {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
}

function fmtISO(d: Date): string {
  return d.toISOString().split('T')[0];
}

function weekLabel(d: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}`;
}

// ============================================================
// MAIN: getResourceWorkload
// ============================================================
export async function getResourceWorkload(projectId: string): Promise<WorkloadSummary> {
  const admin = createAdminClient();

  // 1. Tasks dengan start_date untuk hitung weekly span
  const { data: tasks } = await (admin.from('tasks') as any)
    .select('id, start_date, finish_date, duration_days')
    .eq('project_id', projectId)
    .not('start_date', 'is', null);

  if (!tasks || tasks.length === 0) {
    return { weeks: [], resources: [], overallocated_total: 0 };
  }

  // 2. Span minggu
  const starts = tasks.map((t: any) => new Date(t.start_date));
  const finishes = tasks
    .filter((t: any) => t.finish_date)
    .map((t: any) => new Date(t.finish_date));
  const minDate = new Date(Math.min(...starts.map((d: Date) => d.getTime())));
  const maxDate = finishes.length > 0
    ? new Date(Math.max(...finishes.map((d: Date) => d.getTime())))
    : addDays(minDate, 30);

  const weekStart = startOfWeek(minDate);
  const weekEnd = startOfWeek(maxDate);

  const weeks: { week_start: string; week_label: string; start: Date }[] = [];
  let cur = new Date(weekStart);
  while (cur <= weekEnd) {
    weeks.push({
      week_start: fmtISO(cur),
      week_label: weekLabel(cur),
      start: new Date(cur),
    });
    cur = addDays(cur, 7);
  }

  // 3. Assignments dengan resource + task info
  const taskIds = tasks.map((t: any) => t.id);
  const { data: assigns } = await (admin.from('assignments') as any)
    .select(`
      task_id, units,
      resource:resources (id, code, name, category, unit, std_rate, max_units),
      tasks:task_id (start_date, finish_date, duration_days)
    `)
    .in('task_id', taskIds);

  if (!assigns || assigns.length === 0) {
    return { weeks: weeks.map((w) => ({ week_start: w.week_start, week_label: w.week_label })), resources: [], overallocated_total: 0 };
  }

  // 4. Aggregate per resource per week
  const resourceMap: Record<string, {
    id: string;
    code: string | null;
    name: string;
    category: string | null;
    unit: string | null;
    max_units: number;
    weekly: number[];
    total_cost: number;
  }> = {};

  assigns.forEach((a: any) => {
    const r = a.resource;
    const t = a.tasks;
    if (!r || !t?.start_date || !t?.finish_date) return;

    const tStart = new Date(t.start_date);
    const tFinish = new Date(t.finish_date);
    const durationDays = Number(t.duration_days) || 1;
    const unitsPerDay = (Number(a.units) || 0) / Math.max(1, durationDays);
    const rate = Number(r.std_rate) || 0;

    if (!resourceMap[r.id]) {
      resourceMap[r.id] = {
        id: r.id,
        code: r.code,
        name: r.name,
        category: r.category,
        unit: r.unit,
        max_units: Number(r.max_units) || 100,
        weekly: new Array(weeks.length).fill(0),
        total_cost: 0,
      };
    }
    const entry = resourceMap[r.id];
    entry.total_cost += (Number(a.units) || 0) * rate;

    // Distribusi units ke minggu
    weeks.forEach((w, wIdx) => {
      const wStart = w.start;
      const wEnd = addDays(wStart, 6);
      // Overlap range task dengan week
      const overlapStart = tStart > wStart ? tStart : wStart;
      const overlapEnd = tFinish < wEnd ? tFinish : wEnd;
      if (overlapEnd >= overlapStart) {
        const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        if (days > 0) {
          entry.weekly[wIdx] += unitsPerDay * days;
        }
      }
    });
  });

  // 5. Build summary dengan overallocation check
  const resourcesArr = Object.values(resourceMap)
    .map((r) => {
      let overallocated_count = 0;
      r.weekly.forEach((v) => {
        // Threshold: max_units per minggu (default 100 unit standard, custom dari DB)
        if (v > r.max_units) overallocated_count++;
      });
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        category: r.category,
        unit: r.unit,
        weekly: r.weekly.map((v) => Math.round(v * 100) / 100),
        total_cost: r.total_cost,
        overallocated_count,
      };
    })
    .sort((a, b) => (a.category || '').localeCompare(b.category || '') || (a.code || '').localeCompare(b.code || ''));

  const overallocated_total = resourcesArr.reduce((s, r) => s + r.overallocated_count, 0);

  return {
    weeks: weeks.map((w) => ({ week_start: w.week_start, week_label: w.week_label })),
    resources: resourcesArr,
    overallocated_total,
  };
}