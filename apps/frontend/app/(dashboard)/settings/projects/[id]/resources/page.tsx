export const revalidate = 60;
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/shared/page-header';
import { ProjectResourcesClient } from '@/components/settings/ProjectResourcesClient';
import { getProjectResources, getProjectCostRollup } from '@/lib/resources/project-resources';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectResourcesPage({ params }: PageProps) {
  const { id: projectId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();

  // Cek akses project
  const { data: member } = await (admin.from('project_members') as any)
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!member) {
    return (
      <div className="p-8 text-center">
        <h1 className="text-lg font-bold mb-2">Akses Ditolak</h1>
        <p className="text-sm text-gray-600">Anda tidak punya akses ke project ini.</p>
        <Link href="/settings/projects" className="text-blue-600 text-sm mt-4 inline-block">
          Kembali ke Projects
        </Link>
      </div>
    );
  }

  const { data: project } = await (admin.from('projects') as any)
    .select('id, code, name')
    .eq('id', projectId)
    .single();

  if (!project) notFound();

  const [resources, costRollup] = await Promise.all([
    getProjectResources(projectId),
    getProjectCostRollup(projectId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/settings/projects/${projectId}`}
          className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Project
        </Link>
        <PageHeader
          title="Master Resource"
          description={`Resource project ${project.code || projectId} - ${project.name}`}
        />
      </div>

      <ProjectResourcesClient
        projectId={projectId}
        projectName={project.name}
        initialData={resources}
        costRollup={costRollup}
      />
    </div>
  );
}