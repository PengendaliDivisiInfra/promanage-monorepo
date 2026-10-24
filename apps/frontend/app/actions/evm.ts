'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentProject } from '@/lib/supabase/project';
import { createAdminClient } from '@/lib/supabase/admin';

export interface EVMMetrics {
  bac: number; pv: number; ev: number; ac: number;
  sv: number; cv: number; // Schedule & Cost Variance
  spi: number; cpi: number; eac: number; vac: number;
  status: 'On Track' | 'Behind Schedule' | 'Ahead of Schedule' | 'Over Budget' | 'Under Budget' | 'No Data' | 'Critical Delay';
  cpi_valid: boolean; // Flag untuk UI (menentukan N/A atau Angka)
}

export async function getCurrentUserEVMMetrics(targetProjectId?: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const adminClient = createAdminClient();
  const { data: profile } = await (adminClient.from('profiles') as any).select('org_id, is_super_admin').eq('id', user.id).single();
  const isSuper = !!(profile as any)?.is_super_admin;
  if (!isSuper && !profile?.org_id) return null;

  let projectId: string;
  let projectName = '';

  if (!targetProjectId) {
    const project = await getCurrentProject();
    if (!project) return null;
    projectId = project.id;
    projectName = project.name;
  } else {
    projectId = targetProjectId; // Disini dipastikan string
    const { data: proj } = await (adminClient.from('projects') as any).select('name').eq('id', projectId).single();
    projectName = proj?.name || 'Unknown Project';
  }

  const metrics = await getEVMMetrics(projectId);
  return { ...metrics, projectName };
}

export async function getEVMMetrics(projectId: string): Promise<EVMMetrics> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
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

  // 1. Perhitungan Nominal Variance
  const sv = ev - pv;
  const cv = ev - ac;

  // 2. FINAL REFACTOR: Batas Minimum AC adalah 1% dari BAC (RAP)
  const minimumAcThreshold = bac * 0.01;
  const isAcValid = ac >= minimumAcThreshold && ac > 0;
  
  // 3. Pencegahan Division by Zero
  const cpi = isAcValid ? ev / ac : 1; // Set 1.0 (netral) jika belum valid
  const spi = pv > 0 ? ev / pv : 1; 

  const eac = cpi > 0 ? bac / cpi : bac;
  const vac = bac - eac;

  // 4. Logika Status Kesehatan (PMI Standard)
  let status: EVMMetrics['status'] = 'On Track';
  if (spi < 0.85) status = 'Critical Delay';
  else if (spi < 0.95) status = 'Behind Schedule';
  else if (spi > 1.05) status = 'Ahead of Schedule';
  
  // Override status budget HANYA jika data AC sudah valid
  if (isAcValid) {
    if (cpi < 0.95) status = 'Over Budget';
    else if (cpi > 1.05) status = 'Under Budget';
  }

  return { bac, pv, ev, ac, sv, cv, spi, cpi, eac, vac, status, cpi_valid: isAcValid };
}

// ============================================================
// Session 40B -- Executive Forecasting (Format 5)
// ============================================================
export async function getExecutiveForecasting(projectId: string) {
  const { buildExecutiveForecastData } = await import('@/lib/ipmr/build-executive-forecast');
  return buildExecutiveForecastData(projectId);
}
export async function getProjectSCurveData(projectId: string) {
  const adminClient = createAdminClient();
  const { data: snaps } = await adminClient
    .from('evm_snapshots')
    .select('month_key, ev, pv, bac')
    .eq('project_id', projectId)
    .order('month_key', { ascending: true })
    .limit(24);

  if (!snaps || snaps.length === 0) return [];

  return snaps.map((s: any) => ({
    month: s.month_key,
    plannedPct: s.bac > 0 ? Number(((Number(s.pv) / Number(s.bac)) * 100).toFixed(2)) : 0,
    actualPct: s.bac > 0 ? Number(((Number(s.ev) / Number(s.bac)) * 100).toFixed(2)) : 0,
  }));
}