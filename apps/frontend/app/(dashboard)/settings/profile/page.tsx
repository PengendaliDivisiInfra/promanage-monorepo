export const revalidate = 60;
import { getCurrentProfile } from '@/lib/supabase/queries';
import { ProfileForm } from '@/components/settings/profile-form';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function ProfileSettingsPage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-6">
        <PageHeader
          title="Profile"
          description="Kelola profil akun Anda"
        />
        <Card>
          <CardHeader>
            <CardTitle>Profile tidak ditemukan</CardTitle>
            <CardDescription>Silakan refresh halaman atau login ulang</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6">
      <PageHeader
        title="Profile"
        description="Kelola profil akun Anda"
      />
      <Card>
        <CardHeader>
          <CardTitle>Informasi Pribadi</CardTitle>
          <CardDescription>
            Informasi pribadi Anda di ProManage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm profile={profile} />
        </CardContent>
      </Card>
    </div>
  );
}
