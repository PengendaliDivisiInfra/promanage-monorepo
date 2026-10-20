// ============================================================================
// POMPA HEAD LOSS - Formula Engine (Fase 8.h)
// Darcy-Weisbach + Swamee-Jain + Minor Loss
// ============================================================================

import {
  type HeadLossInput,
  type HeadLossResult,
  type SystemCurvePoint,
  type PumpCurvePoint,
  type OperatingPoint,
  type PipaSegmen,
  GRAVITASI,
  ATM_TO_PA,
} from './types';

// ============================================================================
// 1. REYNOLDS NUMBER
// Re = (rho * v * D) / mu
// ============================================================================
export function hitungReynolds(
  density: number,
  velocity: number,
  diameter: number,
  viscosity: number
): number {
  if (viscosity <= 0 || diameter <= 0) return 0;
  return (density * velocity * diameter) / viscosity;
}

// ============================================================================
// 2. FRICTION FACTOR
// Laminar (Re < 2300): f = 64/Re
// Turbulent: Swamee-Jain approximation
//   f = 0.25 / (log10(epsilon/(3.7*D) + 5.74/Re^0.9))^2
// ============================================================================
export function hitungFrictionFactor(
  reynolds: number,
  roughness: number,
  diameter: number
): { f: number; regime: 'laminar' | 'transisi' | 'turbulen' } {
  if (reynolds <= 0) return { f: 0, regime: 'laminar' };

  if (reynolds < 2300) {
    // Laminar
    return { f: 64 / reynolds, regime: 'laminar' };
  }

  if (reynolds < 4000) {
    // Transisi - interpolasi linear
    const fLaminar = 64 / 2300;
    const fTurb = swameeJain(4000, roughness, diameter);
    const t = (reynolds - 2300) / (4000 - 2300);
    return { f: fLaminar + t * (fTurb - fLaminar), regime: 'transisi' };
  }

  // Turbulen
  return { f: swameeJain(reynolds, roughness, diameter), regime: 'turbulen' };
}

function swameeJain(re: number, epsilon: number, D: number): number {
  if (re <= 0 || D <= 0) return 0;
  const term = epsilon / (3.7 * D) + 5.74 / Math.pow(re, 0.9);
  const log10 = Math.log10(term);
  return 0.25 / Math.pow(log10, 2);
}

// ============================================================================
// 3. VELOCITY DARI DEBIT
// v = Q / A = Q / (pi/4 * D^2)
// ============================================================================
export function hitungVelocity(debit_m3jam: number, diameter: number): number {
  if (diameter <= 0) return 0;
  const Q_m3s = debit_m3jam / 3600;
  const A = (Math.PI / 4) * Math.pow(diameter, 2);
  return Q_m3s / A;
}

// ============================================================================
// 4. MAJOR LOSS (Darcy-Weisbach)
// hf = f * (L/D) * (v^2 / 2g)
// ============================================================================
export function hitungMajorLoss(
  f: number,
  L: number,
  D: number,
  v: number
): number {
  if (D <= 0) return 0;
  const vHead = Math.pow(v, 2) / (2 * GRAVITASI);
  return f * (L / D) * vHead;
}

// ============================================================================
// 5. MINOR LOSS
// hm = sum(K) * (v^2 / 2g)
// ============================================================================
export function hitungMinorLoss(
  totalK: number,
  v: number
): number {
  const vHead = Math.pow(v, 2) / (2 * GRAVITASI);
  return totalK * vHead;
}

// ============================================================================
// 6. STATIC HEAD
// H_static = delta_z + (P2 - P1) / (rho * g)
// P dalam atm -> Pa
// ============================================================================
export function hitungStaticHead(
  deltaZ: number,
  p1_atm: number,
  p2_atm: number,
  density: number
): number {
  if (density <= 0) return deltaZ;
  const dP_pa = (p2_atm - p1_atm) * ATM_TO_PA;
  const pressureHead = dP_pa / (density * GRAVITASI);
  return deltaZ + pressureHead;
}

// ============================================================================
// 7. NPSH AVAILABLE (approximate)
// NPSHa = (P_atm - P_vapor) / (rho*g) + z_suction - hf_suction
// Simplified: asumsi suction reservoir terbuka
// ============================================================================
export function hitungNPSHAvailable(
  static_head: number,
  major_loss: number,
  minor_loss: number,
  density: number
): number {
  if (density <= 0) return 0;
  // P_atm / (rho*g) = 101325 / (998 * 9.80665) ≈ 10.33 m untuk air
  const atmHead = ATM_TO_PA / (density * GRAVITASI);
  // Simplified: NPSHa = atmHead - static_suction - losses_suction
  // Karena static_head di sini delta_z (discharge - suction), kita asumsi suction = 0
  return atmHead - Math.abs(static_head) - (major_loss + minor_loss);
}

// ============================================================================
// 8. TOTAL HEAD LOSS - MAIN FUNCTION
// ============================================================================
export function calculateHeadLoss(input: HeadLossInput): HeadLossResult {
  const { pompa, pipa, fitting, fluida, static_head, debit } = input;

  // Safety
  const Q = debit > 0 ? debit : 0.01;
  const rho = fluida.density > 0 ? fluida.density : 998;
  const mu = fluida.viscosity > 0 ? fluida.viscosity : 0.001002;

  // ============================================================
  // Hitung per segmen pipa (major loss)
  // ============================================================
  let totalMajorLoss = 0;
  let totalVelocity = 0;
  let totalRe = 0;
  let totalF = 0;
  let nSegmen = 0;

  const segDetails: { label: string; value: number | string; unit?: string }[] = [];

  for (const seg of pipa) {
    if (seg.diameter <= 0 || seg.panjang <= 0) continue;

    const v = hitungVelocity(Q, seg.diameter);
    const re = hitungReynolds(rho, v, seg.diameter, mu);
    const { f, regime } = hitungFrictionFactor(re, seg.roughness, seg.diameter);
    const hf = hitungMajorLoss(f, seg.panjang, seg.diameter, v);

    totalMajorLoss += hf;
    totalVelocity += v;
    totalRe += re;
    totalF += f;
    nSegmen++;

    segDetails.push({
      label: seg.nama + ' - v',
      value: round2(v),
      unit: 'm/s',
    });
    segDetails.push({
      label: seg.nama + ' - Re (' + regime + ')',
      value: round0(re),
    });
    segDetails.push({
      label: seg.nama + ' - hf',
      value: round2(hf),
      unit: 'm',
    });
  }

  // Rata-rata
  const avgVelocity = nSegmen > 0 ? totalVelocity / nSegmen : 0;
  const avgRe = nSegmen > 0 ? totalRe / nSegmen : 0;
  const avgF = nSegmen > 0 ? totalF / nSegmen : 0;
  const regime: 'laminar' | 'transisi' | 'turbulen' =
    avgRe < 2300 ? 'laminar' : avgRe < 4000 ? 'transisi' : 'turbulen';

  // ============================================================
  // Minor loss
  // ============================================================
  const totalK = fitting.reduce((sum, f) => sum + f.jumlah * f.K, 0);
  const minorLoss = hitungMinorLoss(totalK, avgVelocity);

  // ============================================================
  // Velocity head
  // ============================================================
  const velocityHead = Math.pow(avgVelocity, 2) / (2 * GRAVITASI);

  // ============================================================
  // Static head
  // ============================================================
  const staticHead = hitungStaticHead(
    static_head.delta_z,
    static_head.p1_atm,
    static_head.p2_atm,
    rho
  );

  // ============================================================
  // Total head
  // ============================================================
  const totalHead = staticHead + totalMajorLoss + minorLoss;

  // ============================================================
  // NPSH
  // ============================================================
  const npshAvail = hitungNPSHAvailable(
    staticHead,
    totalMajorLoss,
    minorLoss,
    rho
  );
  const npshMargin = npshAvail - pompa.npsh_req;

  // ============================================================
  // Details
  // ============================================================
  segDetails.push({ label: 'Total K (fitting)', value: round2(totalK) });
  segDetails.push({ label: 'Velocity Head', value: round2(velocityHead), unit: 'm' });
  segDetails.push({ label: 'Major Loss', value: round2(totalMajorLoss), unit: 'm' });
  segDetails.push({ label: 'Minor Loss', value: round2(minorLoss), unit: 'm' });
  segDetails.push({ label: 'Static Head', value: round2(staticHead), unit: 'm' });

  return {
    kecepatan: round2(avgVelocity),
    reynolds: round0(avgRe),
    regime,
    friction_factor: round4(avgF),
    velocity_head: round2(velocityHead),
    major_loss: round2(totalMajorLoss),
    minor_loss: round2(minorLoss),
    static_head: round2(staticHead),
    total_head: round2(totalHead),
    npsh_available: round2(npshAvail),
    npsh_margin: round2(npshMargin),
    details: segDetails,
  };
}

// ============================================================================
// 9. SYSTEM CURVE
// Generate array {Q, H} untuk plot system curve
// ============================================================================
export function buildSystemCurve(
  input: Omit<HeadLossInput, 'debit'>,
  qMax: number = 200,
  nPoints: number = 20
): SystemCurvePoint[] {
  const points: SystemCurvePoint[] = [];
  for (let i = 0; i <= nPoints; i++) {
    const q = (qMax / nPoints) * i;
    const result = calculateHeadLoss({ ...input, debit: q });
    points.push({
      q: round2(q),
      h: result.total_head,
    });
  }
  return points;
}

// ============================================================================
// 10. OPERATING POINT
// Interseksi system curve dengan pump curve (linear interpolation)
// Pump curve: (Q_rated, H_rated) + (0, H_max) — asumsi H_max = 1.3 * H_rated
// ============================================================================
export function findOperatingPoint(
  systemCurve: SystemCurvePoint[],
  pompa: { q_rated: number; h_rated: number }
): OperatingPoint {
  if (systemCurve.length === 0) {
    return { q: 0, h: 0, found: false };
  }

  // Pump curve: linear dari (0, H_max) ke (2*Q_rated, 0)
  const H_max = pompa.h_rated * 1.3;
  const Q_max = pompa.q_rated * 2;
  const pumpCurve: PumpCurvePoint[] = [];
  for (let i = 0; i <= 20; i++) {
    const q = (Q_max / 20) * i;
    const h = H_max * (1 - q / Q_max);
    pumpCurve.push({ q, h: Math.max(h, 0) });
  }

  // Cari interseksi
  for (let i = 0; i < systemCurve.length - 1; i++) {
    const s1 = systemCurve[i];
    const s2 = systemCurve[i + 1];
    const p1 = pumpCurve[i];
    const p2 = pumpCurve[i + 1];

    if (!p1 || !p2) continue;

    // Cek apakah garis bersilangan
    const d1 = s1.h - p1.h;
    const d2 = s2.h - p2.h;

    if (d1 * d2 <= 0 && d1 !== d2) {
      // Interpolasi
      const t = Math.abs(d1) / (Math.abs(d1) + Math.abs(d2));
      const q = s1.q + t * (s2.q - s1.q);
      const h = s1.h + t * (s2.h - s1.h);
      return { q: round2(q), h: round2(h), found: true };
    }
  }

  return { q: 0, h: 0, found: false };
}

// ============================================================================
// HELPER
// ============================================================================
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round0(n: number): number {
  return Math.round(n);
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}