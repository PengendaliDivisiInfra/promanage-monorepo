export const revalidate = 60;
import { listAlat } from '@/app/actions/alat';
import { AlatProduktivitasClient } from '@/components/calculator/AlatProduktivitasClient';
import { PageLayout } from '@/components/shared/page-layout';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProfile } from '@/lib/supabase/queries';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AlatProduktivitasPage() {
  const result = await listAlat();
  const alatList = result.ok && result.data ? result.data : [];

  let faktorList: any[] = [];
  const profile = await getCurrentProfile();
  if (profile?.org_id) {
    const admin = createAdminClient();
    const { data } = await (admin.from('master_faktor_alat') as any)
      .select('*')
      .eq('org_id', profile.org_id)
      .order('kategori', { ascending: true })
      .order('display_order', { ascending: true });
    faktorList = data || [];
  }

  return (
    <PageLayout
      title="Kalkulator Produktivitas Alat"
      description="Hitung Q (m3/jam) sesuai rumus standar AHSP PUPR - 9 jenis alat"
    >
      <div className="mb-4">
        <Link href="/calculator" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke AHSP
        </Link>
      </div>

      <AlatProduktivitasClient alatList={alatList} faktorList={faktorList} />
    </PageLayout>
  );
}