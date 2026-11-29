'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess, listUserProjectIds } from '@/lib/auth/project-access';
import { classifySpi, classifyCpi, computePv, monthKey } from '@/lib/ipmr/evm-utils';
import { cookies } from 'next/headers';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';

export interface EVMMetrics {
  bac: number;
  pv: number;
  ev: number;
  ac: number;
  sv: number;
  cv: number;
  spi: number;
  cpi: number;
  eac: number;
  vac: number;
  status:
    | 'On Track'
    | 'Behind Schedule'
    | 'Ahead of Schedule'
    | 'Over Budget'
    | 'Under Budget'
    | 'No Data'
    | 'Critical Delay';
  spi_valid: boolean;
  cpi_valid: boolean;
}

export async function getCurrentUserEVMMetrics(targetProjectId?: string) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return null;

  const adminClient = createAdminClient();
  let projectId: string;

  if (targetProjectId) {
    projectId = targetProjectId;
  } else {
    const cookieStore = await cookies();
    const cookieId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;
    const allowedIds = await listUserProjectIds(user.id);
    if (allowedIds.length === 0) return null;

    projectId = cookieId && allowedIds.includes(cookieId) ? cookieId : allowedIds[0];
  }

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return null;

  const { data: proj } = await (adminClient.from('projects') as any)
    .select('name')
    .eq('id', projectId)
    .maybeSingle();

  const metrics = await getEVMMetrics(projectId);
  return { ...metrics, projectName: proj?.name || 'Unknown Project' };
}

export async function getEVMMetrics(projectId: string): Promise<EVMMetrics> {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;

  const emptyResult: EVMMetrics = {
    bac: 0,
    pv: 0,
    ev: 0,
    ac: 0,
    sv: 0,
    cv: 0,
    spi: 0,
    cpi: 0,
    eac: 0,
    vac: 0,
    status: 'No Data',
    spi_valid: false,
    cpi_valid: false,
  };

  if (!user?.id) return emptyResult;

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return emptyResult;

  const adminClient = createAdminClient();
  const { data: tasks, error } = await (adminClient.from('tasks') as any)
    .select('cost, actual_cost, progress_pct, start_date, finish_date, is_summary')
    .eq('project_id', projectId);

  if (error || !tasks || tasks.length === 0) {
    return emptyResult;
  }

  // Wajib hanya leaf tasks agar tidak double-count dengan baris summary WBS
  const leafTasks = (tasks as any[]).filter((t) => !t.is_summary);
  if (leafTasks.length === 0) return emptyResult;

  const todayMs = Date.now();
  const bac = leafTasks.reduce((sum, t) => sum + (Number(t.cost) || 0), 0);
  const ev = leafTasks.reduce(
    (sum, t) => sum + (Number(t.cost) || 0) * ((Number(t.progress_pct) || 0) / 100),
    0,
  );
  const ac = leafTasks.reduce((sum, t) => sum + (Number(t.actual_cost) || 0), 0);
  const pv = leafTasks.reduce(
    (sum, t) => sum + computePv(Number(t.cost) || 0, t.start_date, t.finish_date, todayMs),
    0,
  );

  const sv = ev - pv;
  const cv = ev - ac;

  const spiCls = classifySpi(ev, pv, bac);
  const cpiCls = classifyCpi(ev, ac);

  const spi = spiCls.valid && spiCls.value !== null ? spiCls.value : 0;
  const cpi = cpiCls.valid && cpiCls.value !== null ? cpiCls.value : 0;

  // Jika CPI belum valid, gunakan metode atipikal konservatif: AC + (BAC - EV)
  const eac = cpiCls.valid && cpi > 0 ? bac / cpi : ac + Math.max(0, bac - ev);
  const vac = bac - eac;

  // Hierarki prioritas status: risiko kritis selalu mengungguli status positif
  let status: EVMMetrics['status'] = 'On Track';
  if (spiCls.valid && spi < 0.85) {
    status = 'Critical Delay';
  } else if (cpiCls.valid && cpi < 0.95) {
    status = 'Over Budget';
  } else if (spiCls.valid && spi < 0.95) {
    status = 'Behind Schedule';
  } else if (spiCls.valid && spi > 1.05) {
    status = 'Ahead of Schedule';
  } else if (cpiCls.valid && cpi > 1.05) {
    status = 'Under Budget';
  }

  return {
    bac,
    pv,
    ev,
    ac,
    sv,
    cv,
    spi,
    cpi,
    eac,
    vac,
    status,
    spi_valid: spiCls.valid,
    cpi_valid: cpiCls.valid,
  };
}

export async function getExecutiveForecasting(projectId: string) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return null;

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return null;

  const { buildExecutiveForecastData } = await import('@/lib/ipmr/build-executive-forecast');
  return buildExecutiveForecastData(projectId);
}

export async function getProjectSCurveData(projectId: string) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  if (!user?.id) return [];

  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return [];

  const adminClient = createAdminClient();

  // 1. Prioritas: snapshot historis dari evm_snapshots
  const { data: snaps } = await (adminClient.from('evm_snapshots') as any)
    .select('month_key, ev, pv, bac')
    .eq('project_id', projectId)
    .order('month_key', { ascending: true })
    .limit(24);

  if (snaps && snaps.length > 0) {
    return snaps.map((s: any) => ({
      month: s.month_key,
      plannedPct: s.bac > 0 ? Number(((Number(s.pv) / Number(s.bac)) * 100).toFixed(2)) : 0,
      actualPct: s.bac > 0 ? Number(((Number(s.ev) / Number(s.bac)) * 100).toFixed(2)) : 0,
      isFallback: false,
    }));
  }

  // 2. Fallback berbasis bobot biaya (BAC) dan overlap hari aktual per bulan
  try {
    const { data: tasks } = await (adminClient.from('tasks') as any)
      .select('cost, start_date, finish_date, progress_pct, is_summary')
      .eq('project_id', projectId)
      .eq('is_summary', false)
      .not('start_date', 'is', null)
      .not('finish_date', 'is', null);

    if (!tasks || tasks.length === 0) return [];

    const validTasks = tasks as Array<{
      cost: number | null;
      start_date: string;
      finish_date: string;
      progress_pct: number | null;
    }>;

    const totalBac = validTasks.reduce((sum, t) => sum + (Number(t.cost) || 0), 0);
    const useCostWeight = totalBac > 0;
    const totalWeight = useCostWeight ? totalBac : validTasks.length;

    let minDate = new Date(`${validTasks[0].start_date}T00:00:00Z`);
    let maxDate = new Date(`${validTasks[0].finish_date}T00:00:00Z`);
    for (const t of validTasks) {
      const s = new Date(`${t.start_date}T00:00:00Z`);
      const f = new Date(`${t.finish_date}T00:00:00Z`);
      if (s < minDate) minDate = s;
      if (f > maxDate) maxDate = f;
    }

    const months: string[] = [];
    const cursor = new Date(Date.UTC(minDate.getUTCFullYear(), minDate.getUTCMonth(), 1));
    const end = new Date(Date.UTC(maxDate.getUTCFullYear(), maxDate.getUTCMonth(), 1));
    let safety = 0;
    while (cursor <= end && safety < 60) {
      months.push(
        `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`,
      );
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      safety++;
    }

    const nowMk = monthKey(new Date());
    const plannedPerMonth = new Array<number>(months.length).fill(0);
    const actualPerMonth = new Array<number>(months.length).fill(0);

    for (const t of validTasks) {
      const weight = useCostWeight ? Number(t.cost) || 0 : 1;
      if (weight <= 0) continue;

      const s = new Date(`${t.start_date}T00:00:00Z`);
      const f = new Date(`${t.finish_date}T00:00:00Z`);
      const totalDays = Math.max(1, Math.round((f.getTime() - s.getTime()) / 86400000) + 1);
      const progRatio = Math.max(0, Math.min(1, (Number(t.progress_pct) || 0) / 100));

      months.forEach((mk, idx) => {
        const [y, m] = mk.split('-').map(Number);
        const mStart = new Date(Date.UTC(y, m - 1, 1));
        const mEnd = new Date(Date.UTC(y, m, 0));

        const ovStart = s > mStart ? s : mStart;
        const ovEnd = f < mEnd ? f : mEnd;
        if (ovEnd < ovStart) return;

        const overlapDays = Math.round((ovEnd.getTime() - ovStart.getTime()) / 86400000) + 1;
        const plannedSlice = weight * (overlapDays / totalDays);
        plannedPerMonth[idx] += plannedSlice;

        // Realisasi hanya didistribusikan hingga bulan berjalan
        if (mk <= nowMk && progRatio > 0) {
          actualPerMonth[idx] += plannedSlice * progRatio;
        }
      });
    }

    let cumPlanned = 0;
    let cumActual = 0;

    return months.map((mk, idx) => {
      cumPlanned += plannedPerMonth[idx];
      cumActual += actualPerMonth[idx];

      return {
        month: mk,
        plannedPct: Math.min(100, Number(((cumPlanned / totalWeight) * 100).toFixed(2))),
        actualPct:
          mk <= nowMk
            ? Math.min(100, Number(((cumActual / totalWeight) * 100).toFixed(2)))
            : null,
        isFallback: true,
      };
    });
  } catch (err) {
    console.error('[getProjectSCurveData Fallback Error]', err);
    return [];
  }
}