import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import GanttShell from '@/components/gantt/GanttShell';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function GanttPage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader
          title="Gantt Chart"
          description="Belum ada project aktif. Buat project di menu Configuration > Projects."
        />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Gantt Chart"
        description={'Visualisasi jadwal project: ' + project.name}
      />

      <GanttShell
        projectId={project.id}
        projectName={project.name}
        projectStartDate={
          (project as any).project_start ||
          (project as any).start_date ||
          new Date().toISOString().split('T')[0]
        }
      />
    </div>
  );
}