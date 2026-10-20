export const revalidate = 60;
import { redirect } from 'next/navigation';
import { getCurrentProject } from '@/lib/supabase/project';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProfile } from '@/lib/supabase/queries';
import { PageHeader } from '@/components/shared/page-header';
import { PompaSimulatorClient } from '@/components/pompa/PompaSimulatorClient';
import { upsertPompaSimulasi } from '@/app/actions/pompa';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  DEFAULT_POMPA,
  DEFAULT_FLUIDA,
  DEFAULT_STATIC_HEAD,
} from '@/lib/pompa/types';

// dynamic force-dynamic removed for ISR

interface PageProps {
  params: Promise<{ projectId: string }>;
}

export default async function PompaSimulatorPage({ params }: PageProps) {
  const { projectId } = await params;

  // Guard: kalau projectId di URL != current project, redirect ke index
  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/reports/pompa');
  }

  const profile = await getCurrentProfile();
  if (!profile?.id) redirect('/login');

  // Verify project access
  const admin = createAdminClient();
  const { data: member } = await (admin.from('project_members') as any)
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', profile.id)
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

  // Server action wrapper
  const handleSave = async (payload: any) => {
    'use server';
    const result = await upsertPompaSimulasi(null, projectId, {
      nama: payload.nama,
      deskripsi: payload.deskripsi,
      pompa: payload.pompa,
      pipa: payload.pipa,
      fitting: payload.fitting,
      fluida: payload.fluida,
      static_head: payload.static_head,
      hasil: payload.hasil,
    });
    return result;
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={'/settings/projects/' + projectId}
          className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Project
        </Link>
        <PageHeader
          title="Simulator Head Loss Pompa"
          description={
            'Hitung head loss sistem perpipaan untuk project ' +
            (project?.code || projectId) +
            ' - ' +
            (project?.name || '')
          }
        />
      </div>

      <PompaSimulatorClient
        projectId={projectId}
        initialData={null}
        onSave={handleSave}
      />
    </div>
  );
}