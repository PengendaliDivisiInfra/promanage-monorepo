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

export interface WorkloadResource {
  id: string;
  code: string | null;
  name: string;
  category: string | null;
  unit: string | null;
  weekly: number[];
  total_cost: number;
  overallocated_count: number;
  source: 'ahsp' | 'manual';
}

export interface WorkloadSummary {
  weeks: { week_start: string; week_label: string }[];
  resources: WorkloadResource[];
  overallocated_total: number;
}

// ============================================================
// Helpers
// ============================================================
function startOfWeek(d: Date): Date {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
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

// Distribusi qty ke minggu berdasar overlap task range vs week range
function distributeWeekly(
  weekly: number[],
  weeks: { start: Date }[],
  tStart: Date,
  tFinish: Date,
  totalQty: number,
  durationDays: number,
) {
  const qtyPerDay = totalQty / Math.max(1, durationDays);
  weeks.forEach((w, idx) => {
    const wStart = w.start;
    const wEnd = addDays(wStart, 6);
    const overlapStart = tStart > wStart ? tStart : wStart;
    const overlapEnd = tFinish < wEnd ? tFinish : wEnd;
    if (overlapEnd >= overlapStart) {
      const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / 86400000) + 1;
      if (days > 0) weekly[idx] += qtyPerDay * days;
    }
  });
}

// ============================================================
// MAIN: getResourceWorkload — union AHSP + Manual
// ============================================================
export async function getResourceWorkload(projectId: string): Promise<WorkloadSummary> {
  const admin = createAdminClient();

  // 1. Semua task dengan tanggal (untuk span minggu)
  const { data: tasks } = await (admin.from('tasks') as any)
    .select('id, start_date, finish_date, duration_days')
    .eq('project_id', projectId)
    .not('start_date', 'is', null);

  if (!tasks || tasks.length === 0) {
    return { weeks: [], resources: [], overallocated_total: 0 };
  }

  const taskMap: Record<string, any> = {};
  tasks.forEach((t: any) => { taskMap[t.id] = t; });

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

  const taskIds = tasks.map((t: any) => t.id);
  const resourceMap: Record<string, WorkloadResource & { max_units: number }> = {};

  // ============================================================
  // SOURCE 1: task_resources (AHSP-driven)
  // ============================================================
  const { data: trList } = await (admin.from('task_resources') as any)
    .select(`
      task_id, hsd_id, component_type, coefficient, volume,
      total_native, native_unit, total_normalized, normalized_unit,
      hsd:master_hsd (id, code, name, category, unit, base_price)
    `)
    .eq('project_id', projectId)
    .in('task_id', taskIds);

  (trList || []).forEach((tr: any) => {
    const t = taskMap[tr.task_id];
    const hsd = tr.hsd;
    if (!t || !t.start_date || !t.finish_date || !hsd) return;

    const key = 'hsd:' + hsd.id;
    if (!resourceMap[key]) {
      resourceMap[key] = {
        id: key,
        code: hsd.code,
        name: hsd.name,
        category: hsd.category || tr.component_type,
        unit: tr.normalized_unit || hsd.unit,
        weekly: new Array(weeks.length).fill(0),
        total_cost: 0,
        overallocated_count: 0,
        source: 'ahsp',
        max_units: 999999,  // material tidak overallocated seperti orang
      };
    }
    const entry = resourceMap[key];
    const qty = Number(tr.total_normalized ?? tr.total_native ?? 0);
    const durationDays = Number(t.duration_days) || 1;
    distributeWeekly(entry.weekly, weeks, new Date(t.start_date), new Date(t.finish_date), qty, durationDays);

    const rate = Number(hsd.base_price) || 0;
    entry.total_cost += qty * rate;
  });

  // ============================================================
  // SOURCE 2: assignments (Manual resource: sewa/jasa/orang)
  // ============================================================
  const { data: assigns } = await (admin.from('assignments') as any)
    .select(`
      task_id, units,
      resource:resources (id, code, name, category, unit, std_rate, max_units),
      tasks:task_id (start_date, finish_date, duration_days)
    `)
    .in('task_id', taskIds);

  (assigns || []).forEach((a: any) => {
    const r = a.resource;
    const t = a.tasks;
    if (!r || !t?.start_date || !t?.finish_date) return;

    const key = 'res:' + r.id;
    if (!resourceMap[key]) {
      resourceMap[key] = {
        id: key,
        code: r.code,
        name: r.name,
        category: r.category,
        unit: r.unit,
        weekly: new Array(weeks.length).fill(0),
        total_cost: 0,
        overallocated_count: 0,
        source: 'manual',
        max_units: Number(r.max_units) || 100,
      };
    }
    const entry = resourceMap[key];
    const qty = Number(a.units) || 0;
    const durationDays = Number(t.duration_days) || 1;
    distributeWeekly(entry.weekly, weeks, new Date(t.start_date), new Date(t.finish_date), qty, durationDays);

    const rate = Number(r.std_rate) || 0;
    entry.total_cost += qty * rate;
  });

  // ============================================================
  // Build summary dengan overallocation check (manual saja)
  // ============================================================
  const resourcesArr: WorkloadResource[] = Object.values(resourceMap).map((r) => {
    let overallocated_count = 0;
    if (r.source === 'manual') {
      r.weekly.forEach((v) => {
        if (v > r.max_units) overallocated_count++;
      });
    }
    return {
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      unit: r.unit,
      weekly: r.weekly.map((v) => Math.round(v * 100) / 100),
      total_cost: r.total_cost,
      overallocated_count,
      source: r.source,
    };
  }).sort((a, b) => {
    // Manual di atas, lalu AHSP; dalam grup: category → code
    if (a.source !== b.source) return a.source === 'manual' ? -1 : 1;
    return (a.category || '').localeCompare(b.category || '') || (a.code || '').localeCompare(b.code || '');
  });

  const overallocated_total = resourcesArr.reduce((s, r) => s + r.overallocated_count, 0);

  return {
    weeks: weeks.map((w) => ({ week_start: w.week_start, week_label: w.week_label })),
    resources: resourcesArr,
    overallocated_total,
  };
}