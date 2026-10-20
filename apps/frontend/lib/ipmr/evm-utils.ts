// ============================================================
// EVM utility helpers -- reusable di WBS / OBS / Forecast
// ============================================================

export const SPI_MIN_PV_RATIO = 0.05;
export const CPI_MIN_AC_RATIO = 0.20;
export const CPI_OUTLIER_HIGH = 1.5;
export const CPI_OUTLIER_LOW = 0.33;

export interface IndexClassification {
  valid: boolean;
  value: number | null;
  reason: string | null;
}

export function classifySpi(ev: number, pv: number, bac: number): IndexClassification {
  if (bac === 0) return { valid: false, value: null, reason: 'no_budget' };
  if (pv === 0) return { valid: false, value: null, reason: 'no_planned_value' };
  const ratio = pv / bac;
  if (ratio < SPI_MIN_PV_RATIO) {
    return { valid: false, value: null, reason: 'early_stage' };
  }
  return { valid: true, value: ev / pv, reason: null };
}

export function classifyCpi(ev: number, ac: number): IndexClassification {
  if (ac === 0) return { valid: false, value: null, reason: 'no_actual_cost' };
  if (ev === 0) return { valid: false, value: null, reason: 'no_earned_value' };
  const ratio = ac / ev;
  if (ratio < CPI_MIN_AC_RATIO) {
    return { valid: false, value: null, reason: 'insufficient_actual_cost' };
  }
  const raw = ev / ac;
  if (raw > CPI_OUTLIER_HIGH || raw < CPI_OUTLIER_LOW) {
    return { valid: true, value: raw, reason: 'outlier' };
  }
  return { valid: true, value: raw, reason: null };
}

export function classifyHealth(
  progress: number,
  expected: number,
  acRatio: number,
  pvRatio: number
): 'not_started' | 'on_track' | 'behind' | 'critical' {
  if (pvRatio < 0.05 || acRatio < 0.05) return 'not_started';
  if (expected <= 10 && progress <= 5) return 'not_started';
  if (progress < expected - 15) return 'critical';
  if (progress < expected - 5) return 'behind';
  return 'on_track';
}

export function computePv(
  cost: number,
  startDate: string | null,
  finishDate: string | null,
  todayMs: number
): number {
  if (!startDate || !finishDate) return 0;
  const s = new Date(startDate).getTime();
  const f = new Date(finishDate).getTime();
  if (todayMs >= f) return cost;
  if (todayMs > s) {
    const total = f - s;
    const elapsed = todayMs - s;
    return cost * (elapsed / Math.max(1, total));
  }
  return 0;
}

export function computeExpected(
  startDate: string | null,
  finishDate: string | null,
  todayMs: number
): number {
  if (!startDate || !finishDate) return 0;
  const s = new Date(startDate).getTime();
  const f = new Date(finishDate).getTime();
  if (f <= s) return todayMs >= f ? 100 : 0;
  if (todayMs >= f) return 100;
  if (todayMs > s) {
    const total = f - s;
    const elapsed = todayMs - s;
    return Math.max(0, Math.min(100, (elapsed / total) * 100));
  }
  return 0;
}

export function monthKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return y + '-' + m;
}

export function monthLabel(key: string): string {
  const parts = key.split('-');
  const y = parts[0];
  const m = parts[1];
  const idx = Number(m) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return (names[idx] || m) + ' ' + y;
}