'use server';

import { createClient } from '@/lib/supabase/server';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { cookies } from 'next/headers';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';

export interface EVMMetrics {
  bac: number; pv: number; ev: number; ac: number;
  sv: number; cv: number;
  spi: number; cpi: number; eac: number; vac: number;
  status: 'On Track' | 'Behind Schedule' | 'Ahead of Schedule' | 'Over Budget' | 'Under Budget' | 'No Data' | 'Critical Delay';
  cpi_valid: boolean;
}

export async function getCurrentUserEVMMetrics(targetProjectId?: string) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return null;

  const adminClient = createAdminClient();
  let projectId: string;
  let projectName = '';

  if (!targetProjectId) {
    const cookieStore = await cookies();
    const cookieId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;
    
    if (cookieId) {
      projectId = cookieId;
    } else {
       const { data: projects } = await adminClient.from('projects').select('id').limit(1);
       if (!projects || projects.length === 0) return null;
       projectId = projects[0].id;
    }
    const { data: proj } = await adminClient.from('projects').select('name').eq('id', projectId).single();
    projectName = proj?.name || 'Unknown Project';
  } else {
    projectId = targetProjectId;
    const { data: proj } = await adminClient.from('projects').select('name').eq('id', projectId).single();
    projectName = proj?.name || 'Unknown Project';
  }

  const metrics = await getEVMMetrics(projectId);
  return { ...metrics, projectName };
}

export async function getEVMMetrics(projectId: string): Promise<EVMMetrics> {
  const session = await auth();
  const user = session?.user as any;
  
  const emptyResult: EVMMetrics = { 
    bac: 0, pv: 0, ev: 0, ac: 0, sv: 0, cv: 0, 
    spi: 0, cpi: 0, eac: 0, vac: 0, 
    status: 'No Data', cpi_valid: false 
  };

  if (!user) return emptyResult;

  const adminClient = createAdminClient();
  const { data: tasks, error } = await (adminClient.from('tasks') as any)
    .select('cost, actual_cost, progress_pct, start_date, finish_date')
    .eq('project_id', projectId);

  if (error || !tasks || tasks.length === 0) {
    return emptyResult;
  }

  const bac = tasks.reduce((sum: number, t: any) => sum + (t.cost || 0), 0);
  const ev = tasks.reduce((sum: number, t: any) => sum + ((t.cost || 0) * ((t.progress_pct || 0) / 100)), 0);
  const ac = tasks.reduce((sum: number, t: any) => sum + (t.actual_cost || 0), 0);

  const today = new Date();
  let pv = 0;
  tasks.forEach((t: any) => {
    if (!t.start_date || !t.finish_date) return;
    const start = new Date(t.start_date);
    const finish = new Date(t.finish_date);
    if (today >= finish) pv += (t.cost || 0);
    else if (today > start) {
      const totalDays = (finish.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
      const elapsedDays = (today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
      pv += (t.cost || 0) * (elapsedDays / Math.max(1, totalDays));
    }
  });

  const sv = ev - pv;
  const cv = ev - ac;

  const minimumAcThreshold = bac * 0.01;
  const isAcValid = ac >= minimumAcThreshold && ac > 0;
  
  const cpi = isAcValid ? ev / ac : 1; 
  const spi = pv > 0 ? ev / pv : 1; 

  const eac = cpi > 0 ? bac / cpi : bac;
  const vac = bac - eac;

  let status: EVMMetrics['status'] = 'On Track';
  if (spi < 0.85) status = 'Critical Delay';
  else if (spi < 0.95) status = 'Behind Schedule';
  else if (spi > 1.05) status = 'Ahead of Schedule';
  
  if (isAcValid) {
    if (cpi < 0.95) status = 'Over Budget';
    else if (cpi > 1.05) status = 'Under Budget';
  }

  return { bac, pv, ev, ac, sv, cv, spi, cpi, eac, vac, status, cpi_valid: isAcValid };
}

export async function getExecutiveForecasting(projectId: string) {
  const { buildExecutiveForecastData } = await import('@/lib/ipmr/build-executive-forecast');
  return buildExecutiveForecastData(projectId);
}
export async function getProjectSCurveData(projectId: string) {
  const adminClient = createAdminClient();
  
  // 1. Coba ambil dari snapshot (data historis yang sudah di-freeze)
  const { data: snaps } = await adminClient
    .from('evm_snapshots')
    .select('month_key, ev, pv, bac')
    .eq('project_id', projectId)
    .order('month_key', { ascending: true })
    .limit(24);

  if (snaps && snaps.length > 0) {
    return snaps.map((s: any) => ({
      month: s.month_key,
      plannedPct: s.bac > 0 ? Number(((Number(s.pv) / Number(s.bac)) * 100).toFixed(2)) : 0,
      actualPct: s.bac > 0 ? Number(((Number(s.ev) / Number(s.bac)) * 100).toFixed(2)) : 0,
    }));
  }

  // 2. Fallback: Jika snapshot kosong, hitung dinamis dari tabel tasks
  try {
    const { data: tasks } = await adminClient
      .from('tasks')
      .select('start_date, finish_date, progress_pct')
      .eq('project_id', projectId)
      .not('start_date', 'is', null)
      .not('finish_date', 'is', null);

    if (!tasks || tasks.length === 0) return [];

    // Cari tanggal paling awal dan paling akhir
    let minDate = new Date(tasks[0].start_date);
    let maxDate = new Date(tasks[0].finish_date);
    tasks.forEach((t: any) => {
      const s = new Date(t.start_date);
      const f = new Date(t.finish_date);
      if (s < minDate) minDate = s;
      if (f > maxDate) maxDate = f;
    });

    const months: string[] = [];
    const current = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    const end = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
    
    while (current <= end) {
      const yyyy = current.getFullYear();
      const mm = String(current.getMonth() + 1).padStart(2, '0');
      months.push(yyyy + '-' + mm);
      current.setMonth(current.getMonth() + 1);
    }

    // Hitung estimasi Planned & Actual per bulan
    const totalTasks = tasks.length;
    let result = months.map(m => ({ month: m, planned: 0, actual: 0 }));

    tasks.forEach((t: any) => {
      const startM = t.start_date.substring(0, 7);
      const finishM = t.finish_date.substring(0, 7);
      const prog = Number(t.progress_pct) || 0;

      result = result.map(r => {
        let isPlanned = false;
        if (r.month >= startM && r.month <= finishM) isPlanned = true;
        
        // Asumsi distribusi linear untuk actual sederhana
        let isActual = false;
        if (prog > 0 && r.month >= startM && r.month <= finishM) isActual = true;

        return {
          month: r.month,
          planned: r.planned + (isPlanned ? (100 / totalTasks) : 0),
          actual: r.actual + (isActual ? ((100 / totalTasks) * (prog / 100)) : 0)
        };
      });
    });

    // Akumulasi (Cumulative)
    let cumPlanned = 0;
    let cumActual = 0;
    return result.map(r => {
      cumPlanned += r.planned;
      cumActual += r.actual;
      return {
        month: r.month,
        plannedPct: Math.min(100, Number(cumPlanned.toFixed(2))),
        actualPct: Math.min(100, Number(cumActual.toFixed(2)))
      };
    });

  } catch (err) {
    console.error('[getProjectSCurveData Fallback Error]', err);
    return [];
  }
}

