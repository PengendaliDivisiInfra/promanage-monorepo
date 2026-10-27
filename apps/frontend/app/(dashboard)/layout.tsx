import { auth } from '@/auth';
import { SessionProvider } from 'next-auth/react';
import { DashboardShell } from './dashboard-shell';
import { createAdminClient } from '@/lib/supabase/admin';
import { cookies } from 'next/headers';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const adminClient = createAdminClient();

  // Ambil cookie proyek aktif
  const cookieStore = await cookies();
  const currentProjectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value || null;

  // Ambil daftar proyek langsung dari server (menembus RLS)
  const { data: projects } = await adminClient
    .from('projects')
    .select('id, name, code, status, start_date, project_finish')
    .order('name', { ascending: true });

  return (
    <SessionProvider session={session}>
      <DashboardShell 
        projects={projects || []} 
        currentProjectId={currentProjectId}
      >
        {children}
      </DashboardShell>
    </SessionProvider>
  );
}

