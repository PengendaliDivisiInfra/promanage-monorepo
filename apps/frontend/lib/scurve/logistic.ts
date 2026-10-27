// S-Curve Theoretical + Deviation Detection + Fase Indicator
// Reference: Logistic Function f(x) = L / (1 + e^(-k(x - x0)))

export interface LogisticFit {
  L: number;
  k: number;
  x0: number;
  curve: number[];
  sse: number;
}

// -- Fit logistic curve ke data (grid search sederhana) --
export function fitLogistic(data: number[]): LogisticFit {
  const n = data.length;
  if (n < 3) {
    return { L: 0, k: 0, x0: 0, curve: data.slice(), sse: 0 };
  }

  let L = 0;
  for (let i = 0; i < n; i++) {
    if (data[i] > L) L = data[i];
  }
  if (L <= 0) return { L: 0, k: 0, x0: 0, curve: data.slice(), sse: 0 };

  let bestK = 0.3;
  let bestX0 = n / 2;
  let bestSse = Infinity;
  let bestCurve: number[] = [];

  for (let k = 0.1; k <= 1.0; k += 0.05) {
    for (let x0 = n * 0.2; x0 <= n * 0.8; x0 += 0.5) {
      const curve: number[] = [];
      let sse = 0;
      for (let j = 0; j < n; j++) {
        const v = L / (1 + Math.exp(-k * (j - x0)));
        curve.push(v);
        const diff = v - data[j];
        sse += diff * diff;
      }
      if (sse < bestSse) {
        bestSse = sse;
        bestK = k;
        bestX0 = x0;
        bestCurve = curve;
      }
    }
  }

  return { L: L, k: bestK, x0: bestX0, curve: bestCurve, sse: bestSse };
}

// -- Compute deviation (%) = ((ev - pv) / pv) * 100 --
export function computeDeviation(pv: number[], ev: number[]): number[] {
  const result: number[] = [];
  for (let i = 0; i < pv.length; i++) {
    const p = pv[i];
    const e = ev[i] || 0;
    result.push(p === 0 ? 0 : ((e - p) / p) * 100);
  }
  return result;
}

// -- Find inflection point (max slope) --
export function findInflection(data: number[]): number {
  if (data.length < 3) return 0;
  let maxSlope = -Infinity;
  let idx = 0;
  for (let i = 1; i < data.length - 1; i++) {
    const slope = data[i + 1] - data[i - 1];
    if (slope > maxSlope) {
      maxSlope = slope;
      idx = i;
    }
  }
  return idx;
}

// -- Compute 3 fase boundaries based on x0 --
export interface PhaseRanges {
  slowStart: [number, number];
  rapidGrowth: [number, number];
  taperingOff: [number, number];
}

export function computePhases(x0: number, length: number): PhaseRanges {
  const buffer = length * 0.15;
  return {
    slowStart: [0, Math.max(1, Math.round(x0 - buffer))],
    rapidGrowth: [
      Math.max(0, Math.round(x0 - buffer)),
      Math.min(length - 1, Math.round(x0 + buffer)),
    ],
    taperingOff: [Math.min(length - 1, Math.round(x0 + buffer)), length - 1],
  };
}

// -- Detect critical deviations --
export interface DeviationFlag {
  weekIdx: number;
  label: string;
  pv: number;
  ev: number;
  deviation: number;
  severity: 'warning' | 'critical';
}

export function detectDeviations(
  pv: number[],
  ev: number[],
  labels: string[]
): DeviationFlag[] {
  const flags: DeviationFlag[] = [];
  for (let i = 0; i < pv.length; i++) {
    const p = pv[i] || 0;
    const e = ev[i] || 0;
    if (p === 0) continue;

    const dev = ((e - p) / p) * 100;
    if (dev < -10) {
      flags.push({
        weekIdx: i,
        label: labels[i] || 'Minggu ' + (i + 1),
        pv: p,
        ev: e,
        deviation: dev,
        severity: 'critical',
      });
    } else if (dev < -5) {
      flags.push({
        weekIdx: i,
        label: labels[i] || 'Minggu ' + (i + 1),
        pv: p,
        ev: e,
        deviation: dev,
        severity: 'warning',
      });
    }
  }
  return flags;
}

// -- Session 31: Klasifikasi deviasi 3 kondisi PUPR --
export interface DeviationStatus {
  status: 'ahead' | 'on_schedule' | 'delayed';
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  borderClass: string;
  recommendation: string;
  current: number;
}

export function classifyDeviation(currentDeviation: number): DeviationStatus {
  if (currentDeviation > 0.5) {
    return {
      status: 'ahead',
      label: 'Ahead of Schedule',
      shortLabel: 'Ahead',
      color: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-200',
      recommendation: 'Pertahankan ritme kerja dan alokasi logistik agar efisiensi biaya terjaga.',
      current: currentDeviation,
    };
  }
  if (currentDeviation < -0.5) {
    const isCritical = currentDeviation < -5;
    return {
      status: 'delayed',
      label: isCritical ? 'Delayed (Kritis)' : 'Delayed (Awas)',
      shortLabel: 'Delayed',
      color: isCritical ? 'text-destructive' : 'text-amber-700',
      bgClass: isCritical ? 'bg-red-50' : 'bg-amber-50',
      borderClass: isCritical ? 'border-red-200' : 'border-amber-200',
      recommendation: isCritical
        ? 'Harus menerbitkan Catch-up Schedule, menambah lembur (overtime), atau menambah pekerja.'
        : 'Pantau ketat, pertimbangkan penambahan resource di critical path.',
      current: currentDeviation,
    };
  }
  return {
    status: 'on_schedule',
    label: 'On Schedule',
    shortLabel: 'On Track',
    color: 'text-blue-700',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
    recommendation: 'Tetap awasi titik-titik kritis jadwal (Critical Path).',
    current: currentDeviation,
  };
}