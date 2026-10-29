export const revalidate = 60;
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/shared/page-header';
import { SuperAdminConsole } from '@/components/settings/SuperAdminConsole';
import { listAllUsers, listAllOrganizations, listSuperAdmins } from '@/app/actions/super-admin';
import { Shield } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function SuperAdminPage() {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) redirect('/login');

  const { data: profile } = await (supabase as any)
    .from('profiles')
    .select('is_super_admin')
    .eq('id', user.id)
    .single();

  if (!profile?.is_super_admin) redirect('/dashboard');

  const [users, orgs, superAdmins] = await Promise.all([
    listAllUsers(),
    listAllOrganizations(),
    listSuperAdmins(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <PageHeader
        title="Super Admin Console"
        description="Kelola semua user, organisasi, dan super admin lintas tenant"
        icon={Shield}
      />
      <SuperAdminConsole
        users={users as any}
        organizations={orgs as any}
        superAdmins={superAdmins as any}
        currentUserId={user.id}
      />
    </div>
  );
}
