export const revalidate = 60;
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProject } from '@/lib/supabase/project';
import { getConversions } from '@/app/actions/project-hsd';
import { PageHeader } from '@/components/shared/page-header';
import { Gauge } from 'lucide-react';
import { ProjectDensityConfig } from '@/components/settings/ProjectDensityConfig';

export const dynamic = 'force-dynamic';

export default async function DensityPage() {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) redirect('/login');

  const project = await getCurrentProject();
  if (!project) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <PageHeader
          title="Density Material"
          description="Belum ada project aktif."
          icon={Gauge}
        />
      </div>
    );
  }

  const initialData = await getConversions(project.id);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Density Material"
        description={'Konfigurasi berat jenis material untuk: ' + project.name}
        icon={Gauge}
      />
      <ProjectDensityConfig
        projectId={project.id}
        projectCode={project.code || ''}
        initialData={initialData || []}
      />
    </div>
  );
}
