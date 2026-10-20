export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Snowflake, Info } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { listEvmSnapshots } from '@/app/actions/snapshot-freeze';
import { PageHeader } from '@/components/shared/page-header';
import { SnapshotFreezePanel } from '@/components/reports/SnapshotFreezePanel';

export default async function IpmrSnapshotsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/reports/ipmr/' + currentProject.id + '/snapshots');
  }

  const data = await listEvmSnapshots(projectId);
  if (!data) notFound();

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <Link href="/reports/ipmr" className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-3 w-3" /> Kembali ke daftar
        </Link>
        <PageHeader
          title="Snapshot History & Freeze Control"
          description={data.project.name + ' - [' + data.project.code + '] - ANSI/EIA-748'}
        />
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Snapshot Freeze (ANSI/EIA-748 Compliance)</p>
            <p className="mt-0.5">
              Snapshot bulan lalu dapat di-freeze untuk mencegah perubahan retroaktif. Setelah di-freeze,
              data EVM bulan tersebut bersifat immutable — nilai yang diunduh hari ini akan identik
              dengan nilai yang diunduh beberapa bulan ke depan (audit trail).
            </p>
            <p className="mt-1 text-[10px]">
              Bulan berjalan tidak dapat di-freeze. Unfreeze hanya boleh oleh owner/admin (untuk koreksi).
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="Total Snapshot" value={String(data.total_count)} sub="Bulan terekam" />
        <Stat label="Frozen" value={String(data.frozen_count)} sub="Terkunci (immutable)" valueColor="text-emerald-600" />
        <Stat
          label="Open"
          value={String(data.total_count - data.frozen_count)}
          sub="Bisa di-freeze"
          valueColor={data.total_count - data.frozen_count > 0 ? 'text-amber-600' : 'text-muted-foreground'}
        />
      </div>

      <SnapshotFreezePanel
        projectId={projectId}
        rows={data.rows}
        currentMonth={data.current_month}
      />

      <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
        <div className="flex items-start gap-2">
          <Snowflake className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium text-foreground">Cara kerja</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Snapshot terekam otomatis saat membuka halaman <strong>Dashboard</strong> (satu kali per bulan).</li>
              <li>Freeze snapshot bulan lalu setelah laporan bulanan disetujui (contoh: freeze Okt 2026 di Nov 2026).</li>
              <li>Jika terjadi kesalahan data, owner/admin dapat unfreeze untuk koreksi.</li>
              <li>Trigger database akan reject UPDATE/DELETE pada snapshot yang sudah di-freeze.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, valueColor }: { label: string; value: string; sub?: string; valueColor?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={'mt-1 text-base font-bold ' + (valueColor || '')}>{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}