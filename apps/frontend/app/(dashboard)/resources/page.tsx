export const revalidate = 60;

import { getCurrentProject } from '@/lib/supabase/project';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getProjectResourceRollup } from '@/app/actions/task-resources';
import { listProjectResources } from '@/app/actions/resources';
import { redirect } from 'next/navigation';
import { ResourceSheetClient } from '@/components/resources/ResourceSheetClient';
import { PageHeader } from '@/components/shared/page-header';
import { Users } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ResourcesPage() {
  const project = await getCurrentProject();

  if (!project) {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) redirect('/login');

    const { data: profile } = await (supabase as any)
      .from('profiles')
      .select('org_id')
      .eq('id', user.id)
      .single();

    if (!profile?.org_id) redirect('/onboarding');
    redirect('/dashboard');
  }

  const [rollup, resourcesRes] = await Promise.all([
    getProjectResourceRollup(project.id),
    listProjectResources(project.id, { manualOnly: true }),
  ]);

  const manualResources = resourcesRes.ok ? resourcesRes.data : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resource Sheet"
        description={project.name + ' · ' + (rollup || []).length + ' jenis resource'}
        icon={Users}
      />
      <ResourceSheetClient
        data={rollup || []}
        manualResources={manualResources as any}
        projectId={project.id}
        projectName={project.name}
      />
    </div>
  );
}