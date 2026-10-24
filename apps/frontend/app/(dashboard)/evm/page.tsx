import { cookies } from 'next/headers';
import { CURRENT_PROJECT_COOKIE } from '@/lib/supabase/project';
import { getEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import { createAdminClient } from '@/lib/supabase/admin';
import EVMClient from './EVMClient';

export const dynamic = 'force-dynamic';

export default async function EVMPage() {
  const cookieStore = await cookies();
  let projectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;

  const admin = createAdminClient();
  
  // Fallback jika cookie tidak ada
  if (!projectId) {
    const { data: fallback } = await admin.from('projects').select('id').eq('status', 'active').is('deleted_at', null).limit(1).maybeSingle();
    if (fallback) projectId = fallback.id;
  }

  if (!projectId) {
    return <div className="p-6">Data tidak ditemukan. Pastikan Anda sudah memiliki proyek aktif.</div>;
  }

  // Ambil nama proyek untuk header
  const { data: project } = await admin.from('projects').select('name').eq('id', projectId).single();

  // Panggil kalkulasi EVM dan S-Curve secara langsung
  const [metrics, sCurve] = await Promise.all([
    getEVMMetrics(projectId),
    getProjectSCurveData(projectId)
  ]);

  const fullMetrics = { ...metrics, projectName: project?.name || 'Unknown Project' };

  return <EVMClient projectId={projectId} initialMetrics={fullMetrics} initialSCurve={sCurve} />;
}