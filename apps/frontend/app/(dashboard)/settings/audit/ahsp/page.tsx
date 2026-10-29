export const revalidate = 60;
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { AuditLogClient } from '@/components/audit/AuditLogClient';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Audit Log AHSP',
  description: 'Riwayat perubahan master AHSP',
};

export default async function AuditAhspPage() {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) redirect('/login');

  const { data: profile } = await (supabase as any)
    .from('profiles')
    .select('role, is_super_admin')
    .eq('id', user.id)
    .single();

  if (!profile?.is_super_admin && !['owner', 'admin'].includes(profile?.role || '')) {
    redirect('/dashboard');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log AHSP"
        description="Riwayat perubahan master AHSP â€” create, update, delete"
      />
      <Suspense fallback={<div className="text-sm text-muted-foreground">Memuat...</div>}>
        <AuditLogClient />
      </Suspense>
    </div>
  );
}
