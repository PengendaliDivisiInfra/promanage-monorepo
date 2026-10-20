export const revalidate = 60;
import { listBaselineSlots } from '@/app/actions/baseline-compare';
import BaselineCompareClient from '@/components/baseline/BaselineCompareClient';
import { PageHeader } from '@/components/shared/page-header';

export const dynamic = 'force-dynamic';

export default async function BaselineComparePage() {
  const slots = await listBaselineSlots();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Baseline Compare"
        description="Bandingkan jadwal baseline vs jadwal aktual untuk deteksi deviasi."
      />
      {slots.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center text-sm text-gray-600">
          Belum ada baseline tersimpan. Buat snapshot dulu di halaman <b>Baseline</b>.
        </div>
      ) : (
        <BaselineCompareClient slots={slots} />
      )}
    </div>
  );
}
