export const revalidate = 60;
import { listAlat } from '@/app/actions/alat';
import { AlatProduktivitasClient } from '@/components/calculator/AlatProduktivitasClient';
import { PageHeader } from '@/components/shared/page-header';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProfile } from '@/lib/supabase/queries';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AlatProduktivitasPage() {
  const result = await listAlat();
  const alatList = result.ok && result.data ? result.data : [];

  // Load faktor referensi (Fa, Fb, Fd, D)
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
    <div className="space-y-6">
      <div>
        <Link
          href="/calculator"
          className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke AHSP
        </Link>
        <PageHeader
          title="Kalkulator Produktivitas Alat"
          description="Hitung Q (m3/jam) sesuai rumus standar AHSP PUPR - 9 jenis alat"
        />
      </div>

      <AlatProduktivitasClient alatList={alatList} faktorList={faktorList} />
    </div>
  );
}
