// Daily Target - core calculation
// Referensi: Project Controls + capacity-based + weighted + recovery
// Formula dari spec klien (Segitiga Sinkronisasi Target)

import type {
  AssignmentInput,
  CalendarDay,
  DailyMetrics,
  DailyTargetMode,
  DailyTargetRow,
  ProjectDailyConfig,
  TaskDailyInput,
  WorkDaysPattern,
} from './daily-target-types';

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

const DEFAULT_DAY_WEIGHTS: Record<number, number> = {
  // 0=Minggu, 1=Senin, ..., 6=Sabtu
  0: 0.0,
  1: 1.0,
  2: 1.0,
  3: 1.0,
  4: 1.0,
  5: 0.8, // Jumat
  6: 1.2, // Sabtu (dianggap lembur)
};

const DEFAULT_DAY_WEIGHTS_MON_FRI: Record<number, number> = {
  0: 0.0,
  1: 1.0,
  2: 1.0,
  3: 1.0,
  4: 1.0,
  5: 0.8,
  6: 0.0,
};

const DEFAULT_DAY_WEIGHTS_MON_SUN: Record<number, number> = {
  0: 1.0,
  1: 1.0,
  2: 1.0,
  3: 1.0,
  4: 1.0,
  5: 0.8,
  6: 1.2,
};

export function defaultDayWeight(
  date: Date,
  pattern: WorkDaysPattern,
): { weight: number; isWorkDay: boolean } {
  const dow = date.getDay();
  let map = DEFAULT_DAY_WEIGHTS;
  if (pattern === 'mon-fri') map = DEFAULT_DAY_WEIGHTS_MON_FRI;
  else if (pattern === 'mon-sun') map = DEFAULT_DAY_WEIGHTS_MON_SUN;
  const w = map[dow] ?? 0;
  return { weight: w, isWorkDay: w > 0 };
}

export function generateCalendar(
  start: Date,
  finish: Date,
  pattern: WorkDaysPattern,
): CalendarDay[] {
  const days: CalendarDay[] = [];
  const cur = new Date(start);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(finish);
  end.setHours(0, 0, 0, 0);

  while (cur <= end) {
    const { weight, isWorkDay } = defaultDayWeight(cur, pattern);
    days.push({
      date: toLocalIsoDate(cur),
      isWorkDay,
      dayWeight: weight,
      isHoliday: false,
      isWeatherDowntime: false,
      notes: null,
    });
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

export function workDaysBetween(
  calendar: CalendarDay[],
  fromDate: string,
  toDate: string,
): CalendarDay[] {
  return calendar.filter(
    (d) => d.date >= fromDate && d.date <= toDate && d.isWorkDay,
  );
}

export function effectiveWorkHours(config: ProjectDailyConfig): number {
  return Math.max(0, config.workHoursPerDay * config.efficiencyFactor);
}

// ==================== Baseline (Schedule Driven) ====================

export function computeBaselinePerDay(
  volume: number,
  workDays: CalendarDay[],
): Map<string, number> {
  const out = new Map<string, number>();
  if (volume <= 0 || workDays.length === 0) return out;
  const perDay = volume / workDays.length;
  for (const d of workDays) out.set(d.date, perDay);
  return out;
}

// ==================== Capacity (Capability Driven) ====================

export function computeCapacityPerDay(
  assignments: AssignmentInput[],
): number {
  // Total unit produksi per hari = sum(units x productivity x work_hours)
  return assignments.reduce(
    (s, a) => s + Math.max(0, a.units) * Math.max(0, a.productivityPerHour) * Math.max(0, a.workHoursEffective),
    0,
  );
}

// ==================== Weighted (Bobot Harian) ====================

export function computeWeightedPerDay(
  remainingVolume: number,
  upcomingWorkDays: CalendarDay[],
): Map<string, number> {
  const out = new Map<string, number>();
  if (remainingVolume <= 0 || upcomingWorkDays.length === 0) return out;
  const sumW = upcomingWorkDays.reduce(
    (s, d) => s + Math.max(0, d.dayWeight),
    0,
  );
  if (sumW <= 0) return out;

  for (const d of upcomingWorkDays) {
    out.set(d.date, (d.dayWeight / sumW) * remainingVolume);
  }
  return out;
}

// ==================== Recovery (Burn-Down) ====================

export function computeRecoveryPerDay(
  remainingVolume: number,
  remainingWorkDays: CalendarDay[],
): Map<string, number> {
  const out = new Map<string, number>();
  if (remainingVolume <= 0 || remainingWorkDays.length === 0) return out;
  const perDay = remainingVolume / remainingWorkDays.length;
  for (const d of remainingWorkDays) out.set(d.date, perDay);
  return out;
}

// ==================== Final target per day ====================

export function pickFinalTarget(
  baseline: number,
  capacity: number,
  recovery: number,
  mode: DailyTargetMode,
): number {
  if (mode === 'baseline') return baseline;
  if (mode === 'capacity') return capacity;
  if (mode === 'recovery') return recovery;
  // 'weighted' = baseline default, tapi kalau capacity lebih kecil, ambil capacity
  if (capacity > 0 && capacity < baseline) return capacity;
  return baseline;
}

// ==================== Per-task target generation ====================

export function buildTaskDailyTargets(
  task: TaskDailyInput,
  config: ProjectDailyConfig,
  mode: DailyTargetMode,
  actualByDate: Map<string, number> = new Map(),
): DailyTargetRow[] {
  if (!task.startDate || !task.finishDate || !task.volume || task.volume <= 0) {
    return [];
  }

  const workDays = task.workDays.filter((d) => d.isWorkDay);
  if (workDays.length === 0) return [];

  const capacityPerDay = computeCapacityPerDay(task.assignments);
  const baselineMap = computeBaselinePerDay(task.volume, workDays);

  const rows: DailyTargetRow[] = [];
  let cumulativeActual = 0;

  for (let i = 0; i < workDays.length; i++) {
    const d = workDays[i];
    const baseline = baselineMap.get(d.date) ?? 0;
    const capacity = capacityPerDay;

    // Recovery: remaining volume / remaining days
    const remaining = Math.max(0, task.volume - cumulativeActual);
    const daysLeft = workDays.length - i;
    const recovery = daysLeft > 0 ? remaining / daysLeft : 0;

    const target = pickFinalTarget(baseline, capacity, recovery, mode);
    const actual = actualByDate.get(d.date) ?? null;

    rows.push({
      taskId: task.taskId,
      targetDate: d.date,
      baselineVolume: baseline,
      capacityVolume: capacity,
      recoveryVolume: recovery,
      targetVolume: target,
      actualVolume: actual,
      volumeUnit: task.volumeUnit,
      source: mode,
    });

    cumulativeActual += actual ?? 0;
  }

  return rows;
}

// ==================== Metrics ====================

export function computeDailyMetrics(rows: DailyTargetRow[]): DailyMetrics[] {
  return rows.map((r) => {
    const target = r.targetVolume;
    const actual = r.actualVolume ?? 0;
    const dv = actual - target;
    const eff = target > 0 ? (actual / target) * 100 : null;
    return {
      taskId: r.taskId,
      targetDate: r.targetDate,
      targetVolume: target,
      actualVolume: actual,
      dailyVariance: dv,
      dailyEfficiency: eff,
      volumeUnit: r.volumeUnit,
    };
  });
}

// ==================== Derive productivity (fallback Q4-A) ====================

export function deriveProductivityPerHour(
  cost: number,
  durationDays: number,
  units: number,
  workHoursEffective: number,
): number {
  // Tidak ada info riil -> fallback 1 unit/jam
  // Realisasi: form input manual per assignment (Q4-B) di Session berikut
  if (durationDays <= 0 || units <= 0 || workHoursEffective <= 0) return 1;
  // Default asumsi: 1 unit productive output per jam kerja efektif
  return 1;
}

// ==================== Aggregate helpers ====================

export function sumTargetVolume(rows: DailyTargetRow[]): number {
  return rows.reduce((s, r) => s + r.targetVolume, 0);
}

export function sumActualVolume(rows: DailyTargetRow[]): number {
  return rows.reduce((s, r) => s + (r.actualVolume ?? 0), 0);
}