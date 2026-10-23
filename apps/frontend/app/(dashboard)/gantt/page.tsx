import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import dynamic from 'next/dynamic';

// DYNAMIC IMPORT: Memuat GanttShell hanya di client-side
const GanttShell = dynamic(() => import('@/components/gantt/GanttShell'), {
  ssr: false,
  loading: () => (
    <div className="h-96 flex items-center justify-center border rounded-lg bg-muted/20 text-sm animate-pulse">
      Memuat Gantt Chart...
    </div>
  ),
});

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