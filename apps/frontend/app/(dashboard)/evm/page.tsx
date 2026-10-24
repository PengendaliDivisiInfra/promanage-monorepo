import { cookies } from 'next/headers';
import { getCurrentUserEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import EVMClient from './EVMClient';

export const dynamic = 'force-dynamic';

export default async function EVMPage() {
  const cookieStore = await cookies();
  const projectId = cookieStore.get('CURRENT_PROJECT_COOKIE')?.value;

  if (!projectId) {
    return <div className="p-6">Data tidak ditemukan. Silakan pilih proyek terlebih dahulu.</div>;
  }

  const [metrics, sCurve] = await Promise.all([
    getCurrentUserEVMMetrics(projectId),
    getProjectSCurveData(projectId)
  ]);

  return <EVMClient projectId={projectId} initialMetrics={metrics} initialSCurve={sCurve} />;
}