// Time Schedule builder — distribution weekly per task
// Output: rows + weeks array untuk render table & bar per task

export interface TaskLite {
  id: string;
  task_code: string;
  name: string;
  wbs: string | null;
  outline_level: number | null;
  is_summary: boolean | null;
  unit: string | null;
  volume: number | null;
  cost: number | null;
  start_date: string | null;
  finish_date: string | null;
  duration_days: number | null;
  progress_pct: number | null;
}

export interface WeekInfo {
  index: number;
  weekStart: string;
  weekEnd: string;
  label: string;
  monthLabel: string;
  monthIndex: number;
  monthStart: boolean;
}

export interface ScheduleRow {
  task: TaskLite;
  bobo: number;
  weeklyPct: number[];
  isSummary: boolean;
  outlineLevel: number;
}

export interface ProgressSnapshot {
  task_id: string;
  progress_pct: number;
  recorded_at: string;
}
export interface ScheduleData {
  weeks: WeekInfo[];
  rows: ScheduleRow[];
  totalCost: number;
  monthGroups: { label: string; span: number; startWeekIdx: number }[];
  projectStart: string;
  projectFinish: string;
  planWeekly: number[];
  planCumulative: number[];
  actualWeekly: number[];
  actualCumulative: number[];
}

const MS_PER_DAY = 86400000;

// -- Parse tanggal ISO (YYYY-MM-DD) sebagai UTC midnight (aman WIB) --
function parseIsoDate(iso: string): Date {
  return new Date(iso + 'T00:00:00Z');
}

// -- Format tanggal ISO ke label minggu (dd Mmm) --
function fmtShort(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mmm = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][d.getUTCMonth()];
  return dd + ' ' + mmm;
}

// -- Senin sebagai awal minggu --
function startOfWeekMonday(d: Date): Date {
  const day = d.getUTCDay() || 7;
  const monday = new Date(d.getTime());
  monday.setUTCDate(monday.getUTCDate() - day + 1);
  return monday;
}

// -- Bangun daftar minggu dari start hingga finish (inclusive) --
export function buildWeeks(startIso: string, finishIso: string): WeekInfo[] {
  const start = startOfWeekMonday(parseIsoDate(startIso));
  const finish = parseIsoDate(finishIso);

  const weeks: WeekInfo[] = [];
  const cursor = new Date(start.getTime());
  let idx = 0;
  let lastMonth = -1;

  while (cursor.getTime() <= finish.getTime()) {
    const weekStart = new Date(cursor.getTime());
    const weekEnd = new Date(cursor.getTime());
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);

    const month = weekStart.getUTCMonth();
    const year = weekStart.getUTCFullYear();
    const monthShort = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][month];
    const monthLabel = monthShort + ' ' + String(year);
    const monthStart = month !== lastMonth;

    weeks.push({
      index: idx,
      weekStart: weekStart.toISOString().slice(0, 10),
      weekEnd: weekEnd.toISOString().slice(0, 10),
      label: fmtShort(weekStart) + ' - ' + fmtShort(weekEnd),
      monthLabel: monthLabel,
      monthIndex: month,
      monthStart: monthStart,
    });

    lastMonth = month;
    cursor.setUTCDate(cursor.getUTCDate() + 7);
    idx++;
  }

  return weeks;
}

// -- Hitung span per bulan (untuk header tier-1) --
export function buildMonthGroups(weeks: WeekInfo[]): { label: string; span: number; startWeekIdx: number }[] {
  const groups: { label: string; span: number; startWeekIdx: number }[] = [];
  let current: { label: string; span: number; startWeekIdx: number } | null = null;

  weeks.forEach(function (w, i) {
    if (!current || current.label !== w.monthLabel) {
      if (current) groups.push(current);
      current = { label: w.monthLabel, span: 1, startWeekIdx: i };
    } else {
      current.span++;
    }
  });

  if (current) groups.push(current);
  return groups;
}

// -- Hitung distribusi bobot per task per minggu --
// Task dengan range [start, finish] -> sum bobot ke tiap minggu yang di-cover
// Distribusi proporsional hari kerja (linear)
export function distributeTaskWeekly(
  task: TaskLite,
  weeks: WeekInfo[]
): number[] {
  const result = new Array(weeks.length).fill(0);
  if (!task.start_date || !task.finish_date) return result;

  const tStart = parseIsoDate(task.start_date);
  const tFinish = parseIsoDate(task.finish_date);
  const totalDays = Math.max(1, Math.round((tFinish.getTime() - tStart.getTime()) / MS_PER_DAY) + 1);

  const weightPerDay = 100 / totalDays;

  weeks.forEach(function (w, idx) {
    const wStart = parseIsoDate(w.weekStart);
    const wEnd = parseIsoDate(w.weekEnd);

    const overlapStart = wStart.getTime() > tStart.getTime() ? wStart : tStart;
    const overlapEnd = wEnd.getTime() < tFinish.getTime() ? wEnd : tFinish;

    if (overlapStart.getTime() <= overlapEnd.getTime()) {
      const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / MS_PER_DAY) + 1;
      result[idx] = days * weightPerDay;
    }
  });

  return result;
}

// -- Main builder --
export function buildSchedule(tasks: TaskLite[], progressHistory?: ProgressSnapshot[]): ScheduleData {
  // Filter task valid
  const validTasks = tasks.filter(function (t) {
    return t.start_date && t.finish_date && t.wbs;
  });

  if (validTasks.length === 0) {
    return {
      weeks: [],
      rows: [],
      totalCost: 0,
      monthGroups: [],
      projectStart: '',
      projectFinish: '',
      planWeekly: [],
      planCumulative: [],
      actualWeekly: [],
      actualCumulative: [],
    };
  }

  // Cari range min/max
  let minDate = validTasks[0].start_date as string;
  let maxDate = validTasks[0].finish_date as string;

  validTasks.forEach(function (t) {
    if ((t.start_date as string) < minDate) minDate = t.start_date as string;
    if ((t.finish_date as string) > maxDate) maxDate = t.finish_date as string;
  });

  const weeks = buildWeeks(minDate, maxDate);
  const monthGroups = buildMonthGroups(weeks);

  // Hitung total cost untuk BOBO (hanya leaf task, bukan summary)
  let totalCost = 0;
  validTasks.forEach(function (t) {
    if (!t.is_summary && t.cost) totalCost += Number(t.cost);
  });
  if (totalCost === 0) totalCost = 1; // avoid div/0

  // Build rows
  const rows: ScheduleRow[] = validTasks.map(function (t) {
    const isSum = !!t.is_summary;
    const bobo = isSum || !t.cost ? 0 : (Number(t.cost) / totalCost) * 100;
    const weeklyRaw = distributeTaskWeekly(t, weeks);

    // Scale: distributeTaskWeekly return 100 per task (raw %),
    // kita butuh di-scale oleh bobo (kontribusi task terhadap project).
    // Leaf: weeklyRaw * bobo/100 => sum = bobo
    // Summary: 0 (jangan double count)
    const weeklyScaled = weeklyRaw.map(function (v) {
      return isSum ? 0 : (v / 100) * bobo;
    });

    return {
      task: t,
      bobo: bobo,
      weeklyPct: weeklyScaled,
      isSummary: isSum,
      outlineLevel: t.outline_level || 1,
    };
  });

  // -- Plan weekly + cumulative --
  const planWeekly = new Array(weeks.length).fill(0);
  rows.forEach(function (row) {
    row.weeklyPct.forEach(function (v, i) {
      planWeekly[i] += v;
    });
  });

  const planCumulative: number[] = [];
  let acc = 0;
  planWeekly.forEach(function (v) {
    acc += v;
    planCumulative.push(acc);
  });

  // -- Actual weekly + cumulative (dari progress_history) --
  const actualWeekly = new Array(weeks.length).fill(0);
  const actualCumulative = new Array(weeks.length).fill(0);

  if (progressHistory && progressHistory.length > 0) {
    const boboMap: Record<string, number> = {};
    rows.forEach(function (r) {
      if (!r.isSummary) boboMap[r.task.id] = r.bobo;
    });

    const sorted = progressHistory.slice().sort(function (a, b) {
      return a.recorded_at.localeCompare(b.recorded_at);
    });

    weeks.forEach(function (w, wi) {
      const weekEndTs = new Date(w.weekEnd + 'T23:59:59Z').getTime();
      const latestByTask: Record<string, number> = {};

      sorted.forEach(function (h) {
        const ts = new Date(h.recorded_at).getTime();
        if (ts <= weekEndTs) {
          latestByTask[h.task_id] = h.progress_pct;
        }
      });

      let total = 0;
      Object.keys(latestByTask).forEach(function (taskId) {
        const b = boboMap[taskId];
        if (b) total += (b * latestByTask[taskId]) / 100;
      });

      actualCumulative[wi] = total;
      actualWeekly[wi] = wi === 0 ? total : Math.max(0, total - actualCumulative[wi - 1]);
    });
  }

  return {
    weeks: weeks,
    rows: rows,
    totalCost: totalCost,
    monthGroups: monthGroups,
    projectStart: minDate,
    projectFinish: maxDate,
    planWeekly: planWeekly,
    planCumulative: planCumulative,
    actualWeekly: actualWeekly,
    actualCumulative: actualCumulative,
  };
}