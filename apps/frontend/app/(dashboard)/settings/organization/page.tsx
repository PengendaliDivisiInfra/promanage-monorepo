export const revalidate = 60;
import { redirect } from 'next/navigation';
import { getCurrentOrganization, getCurrentProfile } from '@/lib/supabase/queries';
import { OrganizationForm } from '@/components/settings/organization-form';
import { OrganizationMembers } from '@/components/settings/organization-members';
import { getOrganizationMembers } from '@/lib/org/members';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function OrganizationSettingsPage() {
  const [org, profile] = await Promise.all([
    getCurrentOrganization(),
    getCurrentProfile(),
  ]);

  if (profile?.role === 'member') {
    redirect('/dashboard');
  }

  if (!org) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-6">
        <PageHeader
          title="Organisasi"
          description="Kelola informasi organisasi / perusahaan Anda"
        />
        <Card>
          <CardHeader>
            <CardTitle>Organisasi tidak ditemukan</CardTitle>
            <CardDescription>Anda belum tergabung dalam organisasi</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const canEdit = profile?.role === 'owner';
  const canManageMembers = profile?.role === 'owner';
  const members = await getOrganizationMembers();

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 space-y-6">
      <PageHeader
        title="Organisasi"
        description="Kelola informasi organisasi / perusahaan Anda"
      />

      <Card>
        <CardHeader>
          <CardTitle>Informasi Organisasi</CardTitle>
          <CardDescription>
            Informasi organisasi / perusahaan Anda
            {profile?.role === 'admin' && (
              <span className="ml-2 text-xs text-blue-600">(read-only)</span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OrganizationForm organization={org} canEdit={canEdit} />
        </CardContent>
      </Card>

      <OrganizationMembers
        members={members}
        currentUserId={profile?.id || ''}
        canManage={canManageMembers}
      />
    </div>
  );
}
