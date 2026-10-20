export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ShieldAlert, CheckCircle2, Layers, Tag } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { buildObsReportData } from '@/lib/ipmr/build-obs-report';
import { PageHeader } from '@/components/shared/page-header';
import { humanizeIndexReason } from '@/lib/ipmr/format-utils';
import { ObsExportButtons } from '@/components/reports/ObsExportButtons';

export default async function IpmrObsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/reports/ipmr/' + currentProject.id + '/obs');
  }

  const data = await buildObsReportData(projectId);
  if (!data) notFound();

  const fmtRp = (n: number) =>
    'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtRibuan = (n: number) =>
    Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtIdx = (v: number | null) => (v === null ? '--' : v.toFixed(3));

  const spiColor = (v: number | null) => {
    if (v === null) return 'text-muted-foreground';
    if (v >= 0.95 && v <= 1.05) return 'text-emerald-600';
    if (v >= 0.85) return 'text-amber-600';
    return 'text-red-600';
  };

  const watermarkStyle: Record<string, string> = {
    DRAFT: 'border-slate-300 bg-slate-100 text-slate-700',
    APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    UNVERIFIED_COST_DATA: 'border-amber-300 bg-amber-50 text-amber-800',
  };

  const hasUnassigned = data.rows.some((r) => r.obs_code === 'UNASSIGNED');

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <Link
          href="/reports/ipmr"
          className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-3 w-3" /> Kembali ke daftar
        </Link>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <PageHeader
            title="Format 2 -- OBS / Functional Report"
            description={data.project.name + ' - [' + data.project.code + '] - Periode ' + data.meta.period_label}
          />
          <div className="shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={'/settings/projects/' + projectId + '/obs-codes'}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50"
              >
                <Tag className="h-3.5 w-3.5" /> Atur OBS Code
              </Link>
              <ObsExportButtons data={data} />
            </div>
          </div>
        </div>
      </div>

      <div className={'flex items-start gap-3 rounded-lg border p-3 text-xs ' + (watermarkStyle[data.meta.watermark] || watermarkStyle.DRAFT)}>
        {data.meta.watermark === 'APPROVED' ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div>
          <p className="font-medium">Status: {data.meta.watermark.replace(/_/g, ' ')}</p>
          {data.meta.watermark_reason && <p className="mt-0.5">{data.meta.watermark_reason}</p>}
          <p className="mt-1 text-[10px] opacity-70">
            Data quality: {data.meta.data_quality} - Health: {data.meta.project_health.replace(/_/g, ' ')}
          </p>
        </div>
      </div>

      {hasUnassigned && (
        <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
          <Layers className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Ada task tanpa OBS code</p>
            <p className="mt-0.5 text-blue-800">
              Task tanpa <code className="rounded bg-blue-100 px-1">obs_code</code> dikelompokkan sebagai <strong>UNASSIGNED</strong>.
              Isi OBS code di Task Sheet agar rollup per divisi akurat.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="BAC" value={fmtRp(data.totals.bac)} sub="Budget at Completion" />
        <Stat label="PV" value={fmtRp(data.totals.pv)} sub="Planned Value" />
        <Stat label="EV" value={fmtRp(data.totals.ev)} sub="Earned Value" />
        <Stat label="AC" value={fmtRp(data.totals.ac)} sub="Actual Cost" />
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat
          label="SV"
          value={fmtRp(data.totals.sv)}
          sub={data.totals.sv >= 0 ? 'Ahead of schedule' : 'Behind schedule'}
          valueColor={data.totals.sv >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
        <Stat
          label="CV"
          value={fmtRp(data.totals.cv)}
          sub={data.totals.cv >= 0 ? 'Under budget' : 'Over budget'}
          valueColor={data.totals.cv >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
        <Stat
          label="SPI"
          value={fmtIdx(data.totals.spi)}
          sub={data.totals.spi_valid ? 'Schedule Perf. Index' : humanizeIndexReason(data.totals.spi_reason)}
          valueColor={spiColor(data.totals.spi)}
        />
        <Stat
          label="CPI"
          value={fmtIdx(data.totals.cpi)}
          sub={data.totals.cpi_valid ? 'Cost Perf. Index' : humanizeIndexReason(data.totals.cpi_reason)}
          valueColor={spiColor(data.totals.cpi)}
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="border-b bg-gray-50 px-4 py-2">
          <h3 className="text-sm font-semibold">Agregat per Divisi / Fungsi (OBS)</h3>
          <p className="text-[10px] text-muted-foreground">
            {data.rows.length} OBS - {data.rows.reduce((s, r) => s + r.task_count, 0)} leaf task
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
              <tr>
                <th className="w-24 px-2 py-2 text-left font-semibold">OBS</th>
                <th className="px-2 py-2 text-left font-semibold">Divisi / Fungsi</th>
                <th className="w-14 px-2 py-2 text-center font-semibold">Tasks</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">BAC</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">PV</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">EV</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">AC</th>
                <th className="w-20 px-2 py-2 text-right font-semibold">SV</th>
                <th className="w-20 px-2 py-2 text-right font-semibold">CV</th>
                <th className="w-14 px-2 py-2 text-right font-semibold">SPI</th>
                <th className="w-14 px-2 py-2 text-right font-semibold">CPI</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, idx) => (
                <tr key={r.obs_code + '-' + idx} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-2 py-1.5 font-mono text-[10px] text-blue-700">{r.obs_code}</td>
                  <td className="px-2 py-1.5">{r.obs_name}</td>
                  <td className="px-2 py-1.5 text-center font-mono text-muted-foreground">{r.task_count}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRibuan(r.bac)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRibuan(r.pv)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRibuan(r.ev)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRibuan(r.ac)}</td>
                  <td className={'px-2 py-1.5 text-right font-mono ' + (r.sv >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRibuan(r.sv)}</td>
                  <td className={'px-2 py-1.5 text-right font-mono ' + (r.cv >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRibuan(r.cv)}</td>
                  <td className={'px-2 py-1.5 text-right font-mono ' + spiColor(r.spi)}>{fmtIdx(r.spi)}</td>
                  <td className={'px-2 py-1.5 text-right font-mono ' + spiColor(r.cpi)}>{fmtIdx(r.cpi)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-semibold">
                <td colSpan={3} className="px-2 py-2 text-right">TOTAL</td>
                <td className="px-2 py-2 text-right font-mono">{fmtRibuan(data.totals.bac)}</td>
                <td className="px-2 py-2 text-right font-mono">{fmtRibuan(data.totals.pv)}</td>
                <td className="px-2 py-2 text-right font-mono">{fmtRibuan(data.totals.ev)}</td>
                <td className="px-2 py-2 text-right font-mono">{fmtRibuan(data.totals.ac)}</td>
                <td className={'px-2 py-2 text-right font-mono ' + (data.totals.sv >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRibuan(data.totals.sv)}</td>
                <td className={'px-2 py-2 text-right font-mono ' + (data.totals.cv >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRibuan(data.totals.cv)}</td>
                <td className={'px-2 py-2 text-right font-mono ' + spiColor(data.totals.spi)}>{fmtIdx(data.totals.spi)}</td>
                <td className={'px-2 py-2 text-right font-mono ' + spiColor(data.totals.cpi)}>{fmtIdx(data.totals.cpi)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label, value, sub, valueColor,
}: {
  label: string;
  value: string;
  sub?: string;
  valueColor?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={'mt-1 text-base font-bold ' + (valueColor || '')}>{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}