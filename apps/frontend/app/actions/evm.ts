'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentProject } from '@/lib/supabase/project';
import { createAdminClient } from '@/lib/supabase/admin';

export interface EVMMetrics {
  bac: number; pv: number; ev: number; ac: number;
  sv: number; cv: number; // Baru: Schedule & Cost Variance
  spi: number; cpi: number; eac: number; vac: number;
  status: 'On Track' | 'Behind Schedule' | 'Ahead of Schedule' | 'Over Budget' | 'Under Budget' | 'No Data' | 'Critical Delay';
  cpi_valid: boolean; // Flag untuk UI
}

export async function getCurrentUserEVMMetrics() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const adminClient = createAdminClient();
  const { data: profile } = await (adminClient.from('profiles') as any).select('org_id').eq('id', user.id).single();
  if (!profile?.org_id) return null;

  const project = await getCurrentProject();
  if (!project) return null;

  const metrics = await getEVMMetrics(project.id);
  return { ...metrics, projectName: project.name };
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

  // 1. Perhitungan Nominal Variance (Standar Direktorat)
  const sv = ev - pv;
  const cv = ev - ac;

  // 2. Sanity Check untuk AC (Mencegah CPI 3051)
  // Jika AC sangat kecil dibanding EV (misal < 20%), anggap data cost belum lengkap
  const isAcValid = ac > (ev * 0.2);
  const cpi = isAcValid && ac > 0 ? ev / ac : 1; // Default netral jika invalid
  const spi = pv > 0 ? ev / pv : 1; 

  const eac = cpi > 0 ? bac / cpi : bac;
  const vac = bac - eac;

  // 3. Logika Status Kesehatan (PMI Standard)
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

// ============================================================
// Session 40B -- Executive Forecasting (Format 5)
// ============================================================
export async function getExecutiveForecasting(projectId: string) {
  const { buildExecutiveForecastData } = await import('@/lib/ipmr/build-executive-forecast');
  return buildExecutiveForecastData(projectId);
}