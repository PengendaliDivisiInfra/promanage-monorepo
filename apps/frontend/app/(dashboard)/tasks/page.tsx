export const revalidate = 60;

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { ListTodo } from 'lucide-react';
import { PageLayout } from '@/components/shared/page-layout';
import { TaskSheet } from '@/components/tasks/TaskSheet';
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

  const [tasks, masterAHSPRes] = await Promise.all([
    getTasksByProject(project.id),
    getMasterAHSPForMatching(),
  ]);

  const masterAHSP = masterAHSPRes.ok ? masterAHSPRes.data : [];

  return (
    <PageLayout
      title="Task Sheet"
      description={project.name + ' · ' + tasks.length + ' task'}
    >
      {/* FASE 4: Suspense untuk mencegah layar freeze/putih */}
      <Suspense fallback={<TaskSheetSkeleton />}>
        <TaskSheet
          tasks={tasks}
          projectId={project.id}
          masterAHSP={masterAHSP}
        />
      </Suspense>
    </PageLayout>
  );
}

// Komponen Skeleton (Fase 4)
function TaskSheetSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-10 w-full bg-muted rounded-md" />
      <div className="h-[400px] w-full bg-muted rounded-xl border border-border/50" />
    </div>
  );
}