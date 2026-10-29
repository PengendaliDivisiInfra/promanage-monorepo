export const revalidate = 60;
import { redirect } from 'next/navigation';
import { TrendingUp } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { getProjectsDashboardStats } from '@/app/actions/dashboard';
import { listIndirectCosts } from '@/app/actions/indirect-costs';
import { getProjectContractTotal } from '@/app/actions/contracts';
import { PageHeader } from '@/components/shared/page-header';
import { MarginReport } from '@/components/financials/MarginReport';
import { IndirectCostForm } from '@/components/financials/IndirectCostForm';
import { createAdminClient } from '@/lib/supabase/admin'; // Cukup satu import

// dynamic force-dynamic removed for ISR

export default async function FinancialPage() {
  const project = await getCurrentProject();
  if (!project) {
    return (
      <div className="p-6">
        <PageHeader title="Financial Report" description="Belum ada project aktif." />
      </div>
    );
  }

  const [stats, indirectItems, contractInfo] = await Promise.all([
    getProjectsDashboardStats([project.id]),
    listIndirectCosts(project.id),
    getProjectContractTotal(project.id),
  ]);

  const s: any = (stats as any)[project.id] || {};
  const rabTotal = Number(s.total_rab) || 0;
  const direct = Number(s.total_rap) || 0;
  
  // Perbaikan tipe data pada reduce
  const indirect = indirectItems.reduce((sum: number, it: any) => sum + Number(it.amount || 0), 0);

  const contractTotal = Number(contractInfo.total) || 0;
  const revenue = contractTotal > 0 ? contractTotal : rabTotal;
  const revenueSource: 'Kontrak' | 'RAB' = contractTotal > 0 ? 'Kontrak' : 'RAB';

  const sb = createAdminClient();
  const { data: projRow } = await sb.from('projects')
    .select('contingency_pct').eq('id', project.id).single();
  const contingencyPct = Number((projRow as any)?.contingency_pct ?? 5);

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Financial Report"
        description={`Margin analysis & indirect cost - ${project.name}`}
        icon={TrendingUp}
      />
      <MarginReport
        revenue={revenue}
        revenueSource={revenueSource}
        rabTotal={rabTotal}
        contractTotal={contractTotal}
        direct={direct}
        indirect={indirect}
        contingencyPct={contingencyPct}
      />
      <IndirectCostForm projectId={project.id} items={indirectItems} />
    </div>
  );
}