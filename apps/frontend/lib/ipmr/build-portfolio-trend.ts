import { createAdminClient } from '@/lib/supabase/admin';
import type { PortfolioTrendData, PortfolioTrendPoint } from './types-portfolio-trend';

function monthLabel(key: string): string {
  const parts = key.split('-');
  const y = parts[0];
  const m = parts[1];
  const idx = Number(m) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return (names[idx] || m) + ' ' + y;
}

export async function buildPortfolioTrend(
  projectIds: string[],
  months: number = 12
): Promise<PortfolioTrendData | null> {
  try {
    const empty: PortfolioTrendData = {
      generated_at: new Date().toISOString(),
      points: [],
      has_data: false,
      latest_month: null,
      baseline_bac: 0,
    };

    if (!projectIds || projectIds.length === 0) return empty;

    const admin = createAdminClient();

    // 1. Fetch total BAC saat ini (untuk compute portfolio VAC)
    const { data: tasks } = await (admin.from('tasks') as any)
      .select('project_id, cost, is_summary')
      .in('project_id', projectIds);

    const baselineBac = ((tasks || []) as any[])
      .filter((t) => !t.is_summary)
      .reduce((s, t) => s + (Number(t.cost) || 0), 0);

    // 2. Fetch evm_snapshots
    const { data: snaps } = await (admin.from('evm_snapshots') as any)
      .select('project_id, month_key, ev, pv, ac')
      .in('project_id', projectIds)
      .order('month_key', { ascending: true });

    if (!snaps || snaps.length === 0) return empty;

    // 3. Group by month_key
    const monthMap = new Map<string, {
      ev: number;
      pv: number;
      ac: number;
      projects: Set<string>;
    }>();

    (snaps as any[]).forEach((s) => {
      const key = s.month_key;
      let entry = monthMap.get(key);
      if (!entry) {
        entry = { ev: 0, pv: 0, ac: 0, projects: new Set<string>() };
        monthMap.set(key, entry);
      }
      entry.ev += Number(s.ev) || 0;
      entry.pv += Number(s.pv) || 0;
      entry.ac += Number(s.ac) || 0;
      entry.projects.add(s.project_id);
    });

    // 4. Sort month_keys ascending
    const sortedKeys = Array.from(monthMap.keys()).sort();

    // 5. Limit to last N months
    const recentKeys = sortedKeys.slice(-months);

    const points: PortfolioTrendPoint[] = recentKeys.map((key) => {
      const m = monthMap.get(key)!;
      const ev = m.ev;
      const pv = m.pv;
      const ac = m.ac;

      // Portfolio SPI/CPI: guard early stage (PV < 5% BAC) dan AC completeness
      const pvRatio = baselineBac > 0 ? pv / baselineBac : 0;
      const acRatio = ev > 0 ? ac / ev : 0;

      const spi = (pv > 0 && pvRatio >= 0.05) ? ev / pv : null;
      const cpi = (ac > 0 && ev > 0 && acRatio >= 0.20) ? ev / ac : null;

      // Portfolio EAC atypical: ac + (bac - ev) — fallback konservatif
      const eac = (baselineBac > 0 && ev >= 0) ? (ac + (baselineBac - ev)) : null;
      const vac = eac !== null ? baselineBac - eac : null;

      return {
        month_key: key,
        month_label: monthLabel(key),
        project_count: m.projects.size,
        ev: Math.round(ev),
        pv: Math.round(pv),
        ac: Math.round(ac),
        spi: spi !== null ? Number(spi.toFixed(3)) : null,
        cpi: cpi !== null ? Number(cpi.toFixed(3)) : null,
        eac: eac !== null ? Math.round(eac) : null,
        vac: vac !== null ? Math.round(vac) : null,
      };
    });

    return {
      generated_at: new Date().toISOString(),
      points,
      has_data: points.length > 0,
      latest_month: points.length > 0 ? points[points.length - 1].month_key : null,
      baseline_bac: baselineBac,
    };
  } catch (err) {
    console.error('[buildPortfolioTrend]', err);
    return null;
  }
}