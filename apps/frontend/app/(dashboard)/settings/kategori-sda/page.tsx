import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { KategoriSdaManager } from '@/components/settings/KategoriSdaManager';
import { getKategoriSdaList } from '@/app/actions/kategori-sda';
import { createClient } from '@/lib/supabase/server';

// Pindahkan dynamic ke atas dan hapus revalidate agar tidak bentrok
export const dynamic = 'force-dynamic';

export default async function KategoriSdaSettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await (supabase as any)
    .from('profiles')
    .select('role, is_super_admin')
    .eq('id', user.id)
    .single();

  // Pastikan user punya akses
  if (!profile?.is_super_admin && !['owner', 'admin'].includes(profile?.role || '')) {
    redirect('/dashboard');
  }

  const list = await getKategoriSdaList();

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Kategori SDA"
        description="Kelola klasifikasi AHSP Bidang Sumber Daya Air sesuai SE DJBK No. 47/SE/Dk/2026."
      />
      <KategoriSdaManager initial={list} />
    </div>
  );
}
