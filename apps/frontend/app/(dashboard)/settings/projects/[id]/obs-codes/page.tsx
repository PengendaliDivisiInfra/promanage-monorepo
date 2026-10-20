export const revalidate = 60;
export const dynamic = 'force-dynamic';

import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Tag } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/shared/page-header';
import { ObsBulkAssignClient } from '@/components/settings/ObsBulkAssignClient';
import { listTasksForObsAssign, listDistinctObsCodes } from '@/app/actions/obs-codes';

export default async function ObsCodesSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = await params;

  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/settings/projects/' + currentProject.id + '/obs-codes');
  }

  const admin = createAdminClient();
  const { data: project } = await (admin.from('projects') as any)
    .select('id, name, code')
    .eq('id', projectId)
    .maybeSingle();

  if (!project) notFound();

  const tasks = await listTasksForObsAssign(projectId);
  const distinctCodes = await listDistinctObsCodes(projectId);

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <Link
          href={'/settings/projects/' + projectId}
          className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> Kembali ke project
        </Link>
        <PageHeader
          title="Atur OBS Code"
          description={project.name + ' - [' + (project.code || '-') + '] - Bulk assign divisi/fungsi/subkontraktor untuk IPMR Format 2'}
          icon={Tag}
        />
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
        <div className="flex items-start gap-3">
          <Tag className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Apa itu OBS Code?</p>
            <p className="mt-0.5">
              OBS (Organizational Breakdown Structure) mengelompokkan task berdasarkan divisi/fungsi/subkontraktor
              yang bertanggung jawab. IPMR Format 2 (Functional Report) menggunakan grouping ini untuk
              menampilkan performa SPI/CPI per divisi. Task tanpa OBS Code akan masuk bucket <strong>UNASSIGNED</strong>.
            </p>
          </div>
        </div>
      </div>

      <ObsBulkAssignClient
        projectId={projectId}
        tasks={tasks}
        distinctCodes={distinctCodes}
      />
    </div>
  );
}