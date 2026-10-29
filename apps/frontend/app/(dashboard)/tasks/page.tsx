export const revalidate = 60;

import { redirect } from 'next/navigation';
import { ListTodo } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { RABImportDialog } from '@/components/import/RABImportDialog';
import { getCurrentProject } from '@/lib/supabase/project';
import { getTasksByProject } from '@/lib/supabase/tasks';
import { getMasterAHSPForMatching } from '@/app/actions/import-rab';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export default async function TasksPage() {
  const project = await getCurrentProject();

  if (!project) {
    // Cek apakah user punya org
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) redirect('/login');

    const { data: profile } = await (supabase as any)
      .from('profiles')
      .select('org_id')
      .eq('id', user.id)
      .single();

    // Belum punya org -> onboarding
    if (!profile?.org_id) redirect('/onboarding');

    // Punya org tapi belum punya project -> kembali ke dashboard
    redirect('/dashboard');
  }

  const [tasks, masterAHSPRes] = await Promise.all([
    getTasksByProject(project.id),
    getMasterAHSPForMatching(),
  ]);

  const masterAHSP = masterAHSPRes.ok ? masterAHSPRes.data : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Sheet"
        description={project.name + ' · ' + tasks.length + ' task'}
        icon={ListTodo}
      />
      <TaskSheet
        tasks={tasks}
        projectId={project.id}
        masterAHSP={masterAHSP}
      />
    </div>
  );
}