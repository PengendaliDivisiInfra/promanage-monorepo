
import { getLookaheadTasks } from '@/app/actions/lookahead';
import LookaheadClient from '@/components/lookahead/LookaheadClient';
import { PageHeader } from '@/components/shared/page-header';

export const revalidate = 60;

export default async function LookaheadPage() {
  const daysAhead = 7;
  const tasks = await getLookaheadTasks(daysAhead);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lookahead"
        description={'Task yang akan dimulai dalam ' + daysAhead + ' hari ke depan, grouped per minggu.'}
      />
      <LookaheadClient tasks={tasks} daysAhead={daysAhead} />
    </div>
  );
}
