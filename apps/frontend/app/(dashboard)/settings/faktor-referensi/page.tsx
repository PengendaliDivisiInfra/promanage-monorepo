export const revalidate = 60;
import { redirect } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { FaktorCard } from '@/components/settings/FaktorCard';
import { listFaktorReferensi } from '@/app/actions/faktor-referensi';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function FaktorReferensiPage() {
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

  const faktorList = await listFaktorReferensi();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Faktor Referensi"
        description={`${faktorList.length} tabel faktor Â· SE DJBK No. 47/SE/Dk/2026`}
        icon={BookOpen}
      />

      <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        <strong>Info:</strong> Tabel faktor referensi dari SE DJBK No. 47/SE/Dk/2026.
        Klik setiap card untuk melihat detail isi tabel.
      </div>

      {faktorList.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-md text-gray-500 text-sm">
          Belum ada faktor referensi. Jalankan migrasi 012 untuk seed placeholder.
        </div>
      ) : (
        <div className="space-y-3">
          {faktorList.map((f: any) => (
            <FaktorCard key={f.id} faktor={f} />
          ))}
        </div>
      )}
    </div>
  );
}
