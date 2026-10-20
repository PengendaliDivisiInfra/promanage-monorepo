export const revalidate = 60;
import { Users, TrendingUp } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import { ResourceGraphView } from '@/components/resources/ResourceGraphView';
import { getResourceWorkload } from '@/lib/resources/workload';

export const dynamic = 'force-dynamic';

export default async function ResourceGraphPage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader
          title="Resource Graph"
          description="Belum ada project aktif."
        />
      </div>
    );
  }

  const workload = await getResourceWorkload(project.id);

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Resource Graph"
        description={`Workload resource per minggu: ${project.name}`}
        icon={TrendingUp}
      />
      <ResourceGraphView
        data={workload}
        projectId={project.id}
        projectName={project.name}
      />
    </div>
  );
}
