import type { LookaheadTask, WeeklyGroup, ReadinessState, LookaheadSummary } from './types';

export function isoWeek(d: Date): { year: number; week: number } {
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { year: target.getUTCFullYear(), week };
}

export function weekLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  const { year, week } = isoWeek(d);
  return String(year) + '-W' + String(week).padStart(2, '0');
}

export function startOfWeekMonday(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - day + 1);
  return d.toISOString().slice(0, 10);
}

export function endOfWeekSunday(mondayIso: string): string {
  const d = new Date(mondayIso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}

export function groupByWeek(tasks: LookaheadTask[]): WeeklyGroup[] {
  const map = new Map<string, LookaheadTask[]>();
  for (const t of tasks) {
    const mon = startOfWeekMonday(t.start_date);
    if (!map.has(mon)) map.set(mon, []);
    map.get(mon)!.push(t);
  }
  const groups: WeeklyGroup[] = [];
  for (const [mon, list] of map) {
    groups.push({
      week_label: weekLabel(mon),
      week_start: mon,
      week_end: endOfWeekSunday(mon),
      tasks: list.sort((a, b) =>
        a.wbs.localeCompare(b.wbs, undefined, { numeric: true })
      ),
    });
  }
  return groups.sort((a, b) => a.week_start.localeCompare(b.week_start));
}

export function readinessScore(r: ReadinessState): number {
  let n = 0;
  if (r.material) n++;
  if (r.alat) n++;
  if (r.tenaga) n++;
  return Math.round((n / 3) * 100);
}

export function summarizeReadiness(tasks: LookaheadTask[]): LookaheadSummary {
  let ready100 = 0;
  let partial = 0;
  let notReady = 0;
  for (const t of tasks) {
    const s = readinessScore(t.readiness);
    if (s === 100) ready100++;
    else if (s > 0) partial++;
    else notReady++;
  }
  return { total: tasks.length, ready100, partial, notReady };
}

export function fmtDate(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso + 'T00:00:00Z');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][d.getUTCMonth()];
  return day + ' ' + mon;
}