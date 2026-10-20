import { createAdminClient } from '@/lib/supabase/admin';
import type {
  PortfolioLiquidityData,
  LiquidityMonth,
  LiquidityProjectBreakdown,
} from './types-portfolio-liquidity';
import { classifySpi, computePv } from './evm-utils';

// Standar SPI conditioning (PMI + DoD):
//   SPI >= 1.00        -> On Track        -> no shift
//   0.90 <= SPI < 1.00 -> Minor delay     -> shift 1 bulan
//   0.75 <= SPI < 0.90 -> Moderate delay  -> shift 2 bulan
//   SPI < 0.75         -> Severe delay    -> shift ceil((1-SPI) * 4) bulan
const SPI_ON_TRACK = 1.0;
const SPI_DELAY = 0.90;
const SPI_SEVERE = 0.75;

function monthKey(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function monthLabel(key: string): string {
  const parts = key.split('-');
  const y = parts[0];
  const m = parts[1];
  const idx = Number(m) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return (names[idx] || m) + ' ' + y;
}

function monthRange(start: Date, end: Date): string[] {
  const keys: string[] = [];
  const cur = new Date(start.getFullYear(), start.getMonth(), 1);
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
  let safety = 0;
  while (cur <= endMonth && safety < 60) {
    keys.push(monthKey(cur));
    cur.setMonth(cur.getMonth() + 1);
    safety++;
  }
  return keys;
}

function computeShiftMonths(spi: number | null): number {
  if (spi === null) return 0;
  if (spi >= SPI_ON_TRACK) return 0;
  if (spi >= SPI_DELAY) return 1;
  if (spi >= SPI_SEVERE) return 2;
  // Severe: shift proporsional — SPI 0.5 = shift 2, SPI 0.25 = shift 3
  return Math.min(6, Math.ceil((1 - spi) * 4));
}

interface ProjectLite {
  id: string;
  name: string;
  code: string | null;
  contract_value: number | null;
}

export async function buildPortfolioLiquidity(
  projectIds: string[]
): Promise<PortfolioLiquidityData | null> {
  try {
    const empty: PortfolioLiquidityData = {
      generated_at: new Date().toISOString(),
      period_label: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      months: [],
      current_month_key: monthKey(new Date()),
      projects: [],
      totals: {
        total_planned: 0, total_actual: 0, total_forecast: 0, total_inflow: 0,
        peak_month_key: '', peak_month_value: 0, avg_monthly: 0,
        shifted_project_count: 0, net_position: 0,
      },
      spi_policy: {
        on_track_threshold: SPI_ON_TRACK,
        delay_threshold: SPI_DELAY,
        formula: 'Severe shift = ceil((1 - SPI) x 4) bulan, max 6',
      },
    };

    if (!projectIds || projectIds.length === 0) return empty;

    const admin = createAdminClient();

    const { data: projects } = await (admin.from('projects') as any)
      .select('id, name, code, contract_value')
      .in('id', projectIds);

    if (!projects || projects.length === 0) return empty;
    const projectMap = new Map<string, ProjectLite>();
    (projects as ProjectLite[]).forEach((p) => projectMap.set(p.id, p));

    const { data: tasks } = await (admin.from('tasks') as any)
      .select('project_id, cost, actual_cost, progress_pct, start_date, finish_date, duration_days, is_summary')
      .in('project_id', projectIds)
      .eq('is_summary', false);

    if (!tasks || tasks.length === 0) return empty;

    const validTasks = (tasks as any[]).filter((t) => t.start_date);
    if (validTasks.length === 0) return empty;

    // Hitung SPI per project dulu untuk compute shift
    const todayMs = Date.now();
    const projectSpi = new Map<string, number | null>();
    const projectBac = new Map<string, number>();

    projectIds.forEach((pid) => {
      const projTasks = validTasks.filter((t) => t.project_id === pid);
      const bac = projTasks.reduce((s, t) => s + (Number(t.cost) || 0), 0);
      const ev = projTasks.reduce((s, t) => s + ((Number(t.cost) || 0) * (Number(t.progress_pct) || 0) / 100), 0);
      const pv = projTasks.reduce((s, t) => s + computePv(Number(t.cost) || 0, t.start_date, t.finish_date, todayMs), 0);
      const spiCls = classifySpi(ev, pv, bac);
      projectSpi.set(pid, spiCls.valid && spiCls.value !== null ? (spiCls.value as number) : null);
      projectBac.set(pid, bac);
    });

    // Determine range
    const starts = validTasks.map((t) => new Date(t.start_date).getTime());
    const finishes = validTasks
      .filter((t) => t.finish_date)
      .map((t) => new Date(t.finish_date).getTime());

    const minDate = new Date(Math.min(...starts));
    const maxFinishDate = finishes.length > 0 ? new Date(Math.max(...finishes)) : new Date();
    const today = new Date();
    // Extend 6 bulan ke depan untuk buffer shift
    const futureLimit = new Date(today.getFullYear(), today.getMonth() + 9, 1);
    const finalDate = maxFinishDate > futureLimit ? maxFinishDate : futureLimit;

    const monthKeys = monthRange(minDate, finalDate);
    const currentMonthKey = monthKey(today);

    // Build project breakdown
    const projectBreakdowns: LiquidityProjectBreakdown[] = [];

    projectIds.forEach((pid) => {
      const p = projectMap.get(pid);
      if (!p) return;
      const projTasks = validTasks.filter((t) => t.project_id === pid);
      if (projTasks.length === 0) return;

      const spiVal = projectSpi.get(pid) ?? null;
      const shiftMonths = computeShiftMonths(spiVal);
      const bac = projectBac.get(pid) || 0;
      const contractValue = Number(p.contract_value) || bac;

      const monthlyPlanned = new Array(monthKeys.length).fill(0);
      const monthlyActual = new Array(monthKeys.length).fill(0);
      const monthlyShifted = new Array(monthKeys.length).fill(0);
      const monthlyInflow = new Array(monthKeys.length).fill(0);

      // Inflow: Termijn dibagi rata sepanjang durasi proyek
      const projectStart = new Date(Math.min(...projTasks.map((t) => new Date(t.start_date).getTime())));
      const projectFinish = new Date(Math.max(...projTasks
        .filter((t) => t.finish_date)
        .map((t) => new Date(t.finish_date).getTime())));

      const totalProjDays = Math.max(1, Math.round((projectFinish.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
      const inflowPerDay = contractValue / totalProjDays;

      projTasks.forEach((t) => {
        const cost = Number(t.cost) || 0;
        const actual = Number(t.actual_cost) || 0;

        const startDate = new Date(t.start_date);
        const finishDate = t.finish_date ? new Date(t.finish_date) : new Date(startDate.getTime() + 30 * 24 * 3600 * 1000);
        const totalDays = Math.max(1, Math.round((finishDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
        const costPerDay = cost / totalDays;

        // Planned (original schedule)
        monthKeys.forEach((mk, idx) => {
          const [y, m] = mk.split('-').map(Number);
          const monthStart = new Date(y, m - 1, 1);
          const monthEnd = new Date(y, m, 0, 23, 59, 59);

          const overlapStart = startDate > monthStart ? startDate : monthStart;
          const overlapEnd = finishDate < monthEnd ? finishDate : monthEnd;

          if (overlapEnd >= overlapStart) {
            const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
            if (days > 0) {
              monthlyPlanned[idx] += costPerDay * days;

              // Shifted (untuk delay proyek)
              if (shiftMonths > 0) {
                const shiftedIdx = idx + shiftMonths;
                if (shiftedIdx < monthKeys.length) {
                  monthlyShifted[shiftedIdx] += costPerDay * days;
                } else {
                  monthlyShifted[monthKeys.length - 1] += costPerDay * days;
                }
              } else {
                monthlyShifted[idx] += costPerDay * days;
              }
            }
          }
        });

        // Actual
        if (actual > 0) {
          const actualPerDay = actual / totalDays;
          monthKeys.forEach((mk, idx) => {
            const [y, m] = mk.split('-').map(Number);
            const monthStart = new Date(y, m - 1, 1);
            const monthEnd = new Date(y, m, 0, 23, 59, 59);

            const overlapStart = startDate > monthStart ? startDate : monthStart;
            const overlapEnd = finishDate < monthEnd ? finishDate : monthEnd;

            if (overlapEnd >= overlapStart) {
              const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
              if (days > 0) monthlyActual[idx] += actualPerDay * days;
            }
          });
        }
      });

      // Inflow: distribusi linear per hari sepanjang proyek
      monthKeys.forEach((mk, idx) => {
        const [y, m] = mk.split('-').map(Number);
        const monthStart = new Date(y, m - 1, 1);
        const monthEnd = new Date(y, m, 0, 23, 59, 59);

        const overlapStart = projectStart > monthStart ? projectStart : monthStart;
        const overlapEnd = projectFinish < monthEnd ? projectFinish : monthEnd;

        if (overlapEnd >= overlapStart) {
          const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          if (days > 0) monthlyInflow[idx] += inflowPerDay * days;
        }
      });

      projectBreakdowns.push({
        project_id: pid,
        project_name: p.name,
        project_code: p.code || '-',
        bac,
        spi: spiVal !== null ? Number(spiVal.toFixed(3)) : null,
        spi_shift_months: shiftMonths,
        contract_value: contractValue,
        monthly_planned: monthlyPlanned.map((v) => Math.round(v)),
        monthly_actual: monthlyActual.map((v) => Math.round(v)),
        monthly_shifted: monthlyShifted.map((v) => Math.round(v)),
        monthly_inflow: monthlyInflow.map((v) => Math.round(v)),
      });
    });

    projectBreakdowns.sort((a, b) => b.bac - a.bac);

    // Aggregate monthly
    const monthlyPlanned = new Array(monthKeys.length).fill(0);
    const monthlyActual = new Array(monthKeys.length).fill(0);
    const monthlyShifted = new Array(monthKeys.length).fill(0);
    const monthlyInflow = new Array(monthKeys.length).fill(0);

    projectBreakdowns.forEach((p) => {
      p.monthly_planned.forEach((v, i) => { monthlyPlanned[i] += v; });
      p.monthly_actual.forEach((v, i) => { monthlyActual[i] += v; });
      p.monthly_shifted.forEach((v, i) => { monthlyShifted[i] += v; });
      p.monthly_inflow.forEach((v, i) => { monthlyInflow[i] += v; });
    });

    // Build months
    let cumulativePlanned = 0;
    let cumulativeActual = 0;
    let cumulativeForecast = 0;
    let cumulativeNet = 0;

    const months: LiquidityMonth[] = monthKeys.map((mk, i) => {
      const isPast = mk < currentMonthKey;
      const isCurrent = mk === currentMonthKey;

      cumulativePlanned += monthlyPlanned[i];
      cumulativeActual += monthlyActual[i];

      // FIX BUG 2: Total cash out = actual (bulan lewat) + forecast (bulan ini+depan)
      // cumulative_forecast adalah TOTAL cash yang keluar (realitas + proyeksi)
      const forecastForMonth = isPast ? monthlyActual[i] : monthlyShifted[i];
      cumulativeForecast += forecastForMonth;

      const inflow = monthlyInflow[i];
      // FIX BUG 3: net = inflow - cash out bulan ini (realitas atau proyeksi)
      const net = inflow - forecastForMonth;
      cumulativeNet += net;

      return {
        month_key: mk,
        month_label: monthLabel(mk),
        is_past: isPast,
        is_current: isCurrent,
        planned_cash_out: Math.round(monthlyPlanned[i]),
        actual_cash_out: Math.round(monthlyActual[i]),
        forecast_cash_out: Math.round(forecastForMonth),
        cumulative_planned: Math.round(cumulativePlanned),
        cumulative_actual: Math.round(cumulativeActual),
        cumulative_forecast: Math.round(cumulativeForecast),
        inflow_termijn: Math.round(inflow),
        net_cash_flow: Math.round(net),
        cumulative_net: Math.round(cumulativeNet),
        project_count: projectBreakdowns.filter((p) => p.monthly_shifted[i] > 0).length,
      };
    });

    const totalPlanned = monthlyPlanned.reduce((s, v) => s + v, 0);
    const totalActual = monthlyActual.reduce((s, v) => s + v, 0);
    const totalInflow = monthlyInflow.reduce((s, v) => s + v, 0);

    // FIX BUG 2: total cash out = actual (bulan lewat) + forecast (bulan depan)
    const now = new Date();
    const currentMk = monthKey(now);
    const totalCashOut = monthlyActual.reduce((s, v, i) => {
      return s + (monthKeys[i] < currentMk ? v : monthlyShifted[i]);
    }, 0);

    let peakIdx = 0;
    let peakVal = 0;
    monthlyShifted.forEach((v, i) => {
      if (v > peakVal) { peakVal = v; peakIdx = i; }
    });

    const activeMonths = months.filter((m) => m.forecast_cash_out > 0).length;
    const avgMonthly = activeMonths > 0 ? totalPlanned / activeMonths : 0;
    const shiftedProjectCount = projectBreakdowns.filter((p) => p.spi_shift_months > 0).length;

    return {
      generated_at: new Date().toISOString(),
      period_label: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      months,
      current_month_key: currentMonthKey,
      projects: projectBreakdowns,
      totals: {
        total_planned: Math.round(totalPlanned),
        total_actual: Math.round(totalActual),
        total_forecast: Math.round(totalCashOut),
        total_inflow: Math.round(totalInflow),
        peak_month_key: months[peakIdx]?.month_key || '',
        peak_month_value: Math.round(peakVal),
        avg_monthly: Math.round(avgMonthly),
        shifted_project_count: shiftedProjectCount,
        net_position: Math.round(totalInflow - totalCashOut),
      },
      spi_policy: {
        on_track_threshold: SPI_ON_TRACK,
        delay_threshold: SPI_DELAY,
        formula: 'Shift: SPI 0.90-1.00 = 1 bulan | 0.75-0.90 = 2 bulan | <0.75 = ceil((1-SPI) x 4) bulan',
      },
    };
  } catch (err) {
    console.error('[buildPortfolioLiquidity]', err);
    return null;
  }
}