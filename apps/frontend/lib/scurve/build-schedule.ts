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
  var dd = String(d.getUTCDate()).padStart(2, '0');
  var mmm = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][d.getUTCMonth()];
  return dd + ' ' + mmm;
}

// -- Senin sebagai awal minggu --
function startOfWeekMonday(d: Date): Date {
  var day = d.getUTCDay() || 7;
  var monday = new Date(d.getTime());
  monday.setUTCDate(monday.getUTCDate() - day + 1);
  return monday;
}

// -- Bangun daftar minggu dari start hingga finish (inclusive) --
export function buildWeeks(startIso: string, finishIso: string): WeekInfo[] {
  var start = startOfWeekMonday(parseIsoDate(startIso));
  var finish = parseIsoDate(finishIso);

  var weeks: WeekInfo[] = [];
  var cursor = new Date(start.getTime());
  var idx = 0;
  var lastMonth = -1;

  while (cursor.getTime() <= finish.getTime()) {
    var weekStart = new Date(cursor.getTime());
    var weekEnd = new Date(cursor.getTime());
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);

    var month = weekStart.getUTCMonth();
    var year = weekStart.getUTCFullYear();
    var monthShort = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][month];
    var monthLabel = monthShort + ' ' + String(year);
    var monthStart = month !== lastMonth;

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
  var groups: { label: string; span: number; startWeekIdx: number }[] = [];
  var current: { label: string; span: number; startWeekIdx: number } | null = null;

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
  var result = new Array(weeks.length).fill(0);
  if (!task.start_date || !task.finish_date) return result;

  var tStart = parseIsoDate(task.start_date);
  var tFinish = parseIsoDate(task.finish_date);
  var totalDays = Math.max(1, Math.round((tFinish.getTime() - tStart.getTime()) / MS_PER_DAY) + 1);

  var weightPerDay = 100 / totalDays;

  weeks.forEach(function (w, idx) {
    var wStart = parseIsoDate(w.weekStart);
    var wEnd = parseIsoDate(w.weekEnd);

    var overlapStart = wStart.getTime() > tStart.getTime() ? wStart : tStart;
    var overlapEnd = wEnd.getTime() < tFinish.getTime() ? wEnd : tFinish;

    if (overlapStart.getTime() <= overlapEnd.getTime()) {
      var days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / MS_PER_DAY) + 1;
      result[idx] = days * weightPerDay;
    }
  });

  return result;
}

// -- Main builder --
export function buildSchedule(tasks: TaskLite[], progressHistory?: ProgressSnapshot[]): ScheduleData {
  // Filter task valid
  var validTasks = tasks.filter(function (t) {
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
  var minDate = validTasks[0].start_date as string;
  var maxDate = validTasks[0].finish_date as string;

  validTasks.forEach(function (t) {
    if ((t.start_date as string) < minDate) minDate = t.start_date as string;
    if ((t.finish_date as string) > maxDate) maxDate = t.finish_date as string;
  });

  var weeks = buildWeeks(minDate, maxDate);
  var monthGroups = buildMonthGroups(weeks);

  // Hitung total cost untuk BOBO (hanya leaf task, bukan summary)
  var totalCost = 0;
  validTasks.forEach(function (t) {
    if (!t.is_summary && t.cost) totalCost += Number(t.cost);
  });
  if (totalCost === 0) totalCost = 1; // avoid div/0

  // Build rows
  var rows: ScheduleRow[] = validTasks.map(function (t) {
    var isSum = !!t.is_summary;
    var bobo = isSum || !t.cost ? 0 : (Number(t.cost) / totalCost) * 100;
    var weeklyRaw = distributeTaskWeekly(t, weeks);

    // Scale: distributeTaskWeekly return 100 per task (raw %),
    // kita butuh di-scale oleh bobo (kontribusi task terhadap project).
    // Leaf: weeklyRaw * bobo/100 => sum = bobo
    // Summary: 0 (jangan double count)
    var weeklyScaled = weeklyRaw.map(function (v) {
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
  var planWeekly = new Array(weeks.length).fill(0);
  rows.forEach(function (row) {
    row.weeklyPct.forEach(function (v, i) {
      planWeekly[i] += v;
    });
  });

  var planCumulative: number[] = [];
  var acc = 0;
  planWeekly.forEach(function (v) {
    acc += v;
    planCumulative.push(acc);
  });

  // -- Actual weekly + cumulative (dari progress_history) --
  var actualWeekly = new Array(weeks.length).fill(0);
  var actualCumulative = new Array(weeks.length).fill(0);

  if (progressHistory && progressHistory.length > 0) {
    var boboMap: Record<string, number> = {};
    rows.forEach(function (r) {
      if (!r.isSummary) boboMap[r.task.id] = r.bobo;
    });

    var sorted = progressHistory.slice().sort(function (a, b) {
      return a.recorded_at.localeCompare(b.recorded_at);
    });

    weeks.forEach(function (w, wi) {
      var weekEndTs = new Date(w.weekEnd + 'T23:59:59Z').getTime();
      var latestByTask: Record<string, number> = {};

      sorted.forEach(function (h) {
        var ts = new Date(h.recorded_at).getTime();
        if (ts <= weekEndTs) {
          latestByTask[h.task_id] = h.progress_pct;
        }
      });

      var total = 0;
      Object.keys(latestByTask).forEach(function (taskId) {
        var b = boboMap[taskId];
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