export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ShieldAlert, CheckCircle2, History } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { buildBaselineChangeLogData } from '@/lib/ipmr/build-baseline-change-log';
import { listBaselineSlots } from '@/app/actions/baseline-compare';
import { PageHeader } from '@/components/shared/page-header';
import { BaselineLogExportButtons } from '@/components/reports/BaselineLogExportButtons';
import { ApplyRebaselineModal } from '@/components/reports/ApplyRebaselineModal';
import { changeTypeLabel } from '@/lib/ipmr/types-baseline-log';

export default async function IpmrBaselineLogPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/reports/ipmr/' + currentProject.id + '/baseline-log');
  }

  const data = await buildBaselineChangeLogData(projectId);
  if (!data) notFound();

  const slots = await listBaselineSlots();
  const slotOptions = slots.map((s) => ({ slot: s.slot, name: s.name }));

  const fmtRp = (n: number | null) =>
    n === null || !isFinite(n) ? '--' : 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });

  const watermarkStyle: Record<string, string> = {
    DRAFT: 'border-slate-300 bg-slate-100 text-slate-700',
    APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    UNVERIFIED_COST_DATA: 'border-amber-300 bg-amber-50 text-amber-800',
  };

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <Link href="/reports/ipmr" className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-3 w-3" /> Kembali ke daftar
        </Link>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <PageHeader
            title="Format 3 -- Baseline Change Log"
            description={data.project.name + ' - [' + data.project.code + '] - Periode ' + data.meta.period_label}
          />
          <div className="flex flex-wrap items-center gap-2">
            <BaselineLogExportButtons data={data} />
            {slotOptions.length >= 2 && (
              <ApplyRebaselineModal projectId={projectId} slots={slotOptions} />
            )}
          </div>
        </div>
      </div>

      <div className={'flex items-start gap-3 rounded-lg border p-3 text-xs ' + (watermarkStyle[data.meta.watermark] || watermarkStyle.DRAFT)}>
        {data.meta.watermark === 'APPROVED' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />}
        <div>
          <p className="font-medium">Status: {data.meta.watermark.replace(/_/g, ' ')}</p>
          {data.meta.watermark_reason && <p className="mt-0.5">{data.meta.watermark_reason}</p>}
          <p className="mt-1 text-[10px] opacity-70">
            Hybrid: auto-diff antar slot + wajib input SK/Adendum & alasan (audit ANSI/EIA-748).
          </p>
        </div>
      </div>

      {data.changes.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-8 text-center">
          <History className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium">Belum ada catatan perubahan baseline</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Klik <strong>Catat Perubahan Baseline</strong> di kanan atas setelah selesai re-baseline.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-white">
          <table className="w-full text-xs">
            <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
              <tr>
                <th className="w-10 px-3 py-2 text-left font-semibold">#</th>
                <th className="w-24 px-3 py-2 text-left font-semibold">Tanggal</th>
                <th className="w-40 px-3 py-2 text-left font-semibold">SK / Adendum</th>
                <th className="w-28 px-3 py-2 text-left font-semibold">Tipe</th>
                <th className="w-24 px-3 py-2 text-center font-semibold">Slot</th>
                <th className="w-28 px-3 py-2 text-right font-semibold">Delta Cost</th>
                <th className="px-3 py-2 text-left font-semibold">Alasan</th>
                <th className="w-32 px-3 py-2 text-left font-semibold">Approver</th>
              </tr>
            </thead>
            <tbody>
              {data.changes.map((c, i) => (
                <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-3 py-2 text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">
                    {c.created_at ? new Date(c.created_at).toLocaleDateString('id-ID') : '-'}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{c.sk_number}</div>
                    {c.sk_date && <div className="text-[10px] text-muted-foreground">{c.sk_date}</div>}
                  </td>
                  <td className="px-3 py-2 text-[11px]">{changeTypeLabel(c.change_type)}</td>
                  <td className="px-3 py-2 text-center font-mono text-[11px]">#{c.from_slot} &rarr; #{c.to_slot}</td>
                  <td className={'px-3 py-2 text-right font-mono ' + ((c.summary?.delta_total_cost || 0) >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                    {fmtRp(c.summary?.delta_total_cost || 0)}
                  </td>
                  <td className="px-3 py-2 text-[11px]">{c.reason}</td>
                  <td className="px-3 py-2 text-[11px]">{c.approver_name || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}