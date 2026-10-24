import { getCurrentProject } from '@/lib/supabase/project';
import { getCurrentUserEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import EVMClient from './EVMClient';

export const dynamic = 'force-dynamic';

export default async function EVMPage() {
  const project = await getCurrentProject();

  if (!project) {
    return <div className="p-6">Data tidak ditemukan. Pastikan Anda sudah memiliki proyek aktif.</div>;
  }

  const [metrics, sCurve] = await Promise.all([
    getCurrentUserEVMMetrics(project.id),
    getProjectSCurveData(project.id)
  ]);

  return <EVMClient projectId={project.id} initialMetrics={metrics} initialSCurve={sCurve} />;
}