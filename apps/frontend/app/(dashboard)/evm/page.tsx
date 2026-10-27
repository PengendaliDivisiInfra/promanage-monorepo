import { cookies } from 'next/headers';
import { getCurrentProject } from '@/lib/supabase/project';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';
import { getEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import { createAdminClient } from '@/lib/supabase/admin';
import EVMClient from './EVMClient';

export const dynamic = 'force-dynamic';

export default async function EVMPage() {
  const cookieStore = await cookies();
  let projectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;

  // Fallback jika cookie tidak ada
  if (!projectId) {
    const project = await getCurrentProject();
    projectId = project?.id;
  }

  if (!projectId) {
    return <div className="p-6">Data tidak ditemukan. Pastikan Anda sudah memiliki proyek.</div>;
  }

  const admin = createAdminClient();
  const { data: project } = await admin.from('projects').select('name').eq('id', projectId).single();
  const projectName = project?.name || 'Unknown Project';

  // Fetch metrik EVM & S-Curve di Server secara paralel
  const [metrics, sCurve] = await Promise.all([
    getEVMMetrics(projectId),
    getProjectSCurveData(projectId)
  ]);

  return (
    <EVMClient key={projectId} 
      projectId={projectId} 
      initialMetrics={{ ...metrics, projectName }} 
      initialSCurve={sCurve} 
    />
  );
}
