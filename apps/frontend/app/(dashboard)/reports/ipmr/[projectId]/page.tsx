export const revalidate = 300;

import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { humanizeIndexReason } from '@/lib/ipmr/format-utils';
import { IpmrExportButtons } from '@/components/reports/IpmrExportButtons';
import { IpmrTabs } from '@/components/reports/IpmrTabs';
import { InfoTooltip } from '@/components/shared/info-tooltip';

import { buildWbsPerformanceData } from '@/lib/ipmr/build-wbs-performance';
import { buildObsReportData } from '@/lib/ipmr/build-obs-report';
import { buildBaselineChangeLogData } from '@/lib/ipmr/build-baseline-change-log';
import { buildNarrativeReportData } from '@/lib/ipmr/build-narrative-report';
import { buildExecutiveForecastData } from '@/lib/ipmr/build-executive-forecast';

export default async function IpmrProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const [wbsData, obsData, baselineData, narrativeData, executiveData] = await Promise.all([
    buildWbsPerformanceData(projectId),
    buildObsReportData(projectId).catch(() => null),
    buildBaselineChangeLogData(projectId).catch(() => null),
    buildNarrativeReportData(projectId).catch(() => null),
    buildExecutiveForecastData(projectId).catch(() => null),
  ]);

  if (!wbsData) notFound();

  const data = wbsData;

  const fmtRp = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtRibuan = (n: number) => Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtIdx = (v: number | null) => (v === null ? '--' : v.toFixed(3));

  const spiColor = (v: number | null) => {
    if (v === null) return 'text-muted-foreground';
    if (v >= 0.95 && v <= 1.05) return 'text-emerald-600 dark:text-emerald-400';
    if (v >= 0.85) return 'text-amber-600 dark:text-amber-400';
    return 'text-red-600 dark:text-red-400';
  };

  const cpiColor = spiColor;

  const watermarkStyle: Record<string, string> = {
    DRAFT: 'border-slate-300 bg-slate-100 text-slate-700',
    APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900',
    UNVERIFIED_COST_DATA: 'border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900',
  };

  const qualityLabel: Record<string, string> = {
    estimate: 'Estimasi (data terbatas)',
    partial: 'Parsial (snapshot)',
    complete: 'Lengkap',
  };

  return (
    <div className="container mx-auto max-w-[1600px] space-y-6 px-4 py-6">
      <div>
        <Link href="/reports/ipmr" className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="h-3 w-3" /> Kembali ke daftar
        </Link>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <PageHeader
            title="Format 1 -- WBS Performance Report"
            description={data.project.name + ' - [' + data.project.code + '] - Periode ' + data.meta.period_label}
          />
          <div className="shrink-0">
            <Suspense fallback={<div className="h-8 w-24 bg-muted animate-pulse rounded" />}>
              <IpmrExportButtons
                projectId={projectId}
                wbsData={data}
                obsData={obsData}
                baselineData={baselineData}
                narrativeData={narrativeData}
                executiveData={executiveData}
              />
            </Suspense>
          </div>
        </div>
      </div>

      <IpmrTabs projectId={projectId} />

      <div className={'flex items-start gap-3 rounded-lg border p-3 text-xs ' + (watermarkStyle[data.meta.watermark] || watermarkStyle.DRAFT)}>
        {data.meta.watermark === 'APPROVED' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />}
        <div>
          <p className="font-medium">Status: {data.meta.watermark.replace(/_/g, ' ')}</p>
          {data.meta.watermark_reason && <p className="mt-0.5">{data.meta.watermark_reason}</p>}
          <p className="mt-1 text-[10px] opacity-70">
            Data quality: {qualityLabel[data.meta.data_quality]} - Health: {data.meta.project_health.replace(/_/g, ' ')}
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label={<div className="flex items-center">BAC <InfoTooltip title="Budget at Completion (BAC)" reason="Total anggaran biaya." formula="BAC = Σ Total Biaya Task" source="Task Sheet / RAB" /></div>} value={fmtRp(data.totals.bac)} sub="Budget at Completion" />
        <Stat label={<div className="flex items-center">PV <InfoTooltip title="Planned Value (PV)" reason="Nilai anggaran pekerjaan terjadwal." formula="PV = (% Rencana) × BAC" source="Baseline Schedule" /></div>} value={fmtRp(data.totals.pv)} sub="Planned Value" />
        <Stat label={<div className="flex items-center">EV <InfoTooltip title="Earned Value (EV)" reason="Nilai anggaran pekerjaan selesai." formula="EV = (% Aktual) × BAC" source="Task Sheet / Daily Target" /></div>} value={fmtRp(data.totals.ev)} sub="Earned Value" />
        <Stat label={<div className="flex items-center">AC <InfoTooltip title="Actual Cost (AC)" reason="Total biaya riil dikeluarkan." formula="AC = Σ Pengeluaran Aktual" source="Procurement / Opname" /></div>} value={fmtRp(data.totals.ac)} sub="Actual Cost" />
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label={<div className="flex items-center">SV <InfoTooltip title="Schedule Variance" reason="Selisih EV dan PV." formula="SV = EV - PV" source="Otomatis" /></div>} value={fmtRp(data.totals.sv)} sub={data.totals.sv >= 0 ? 'Ahead of schedule' : 'Behind schedule'} valueColor={data.totals.sv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'} />
        <Stat label={<div className="flex items-center">CV <InfoTooltip title="Cost Variance" reason="Selisih EV dan AC." formula="CV = EV - AC" source="Otomatis" /></div>} value={fmtRp(data.totals.cv)} sub={data.totals.cv >= 0 ? 'Under budget' : 'Over budget'} valueColor={data.totals.cv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'} />
        <Stat label={<div className="flex items-center">SPI <InfoTooltip title="Schedule Performance Index" reason="Indeks efisiensi jadwal." formula="SPI = EV / PV" source="Otomatis" /></div>} value={fmtIdx(data.totals.spi)} sub={data.totals.spi_valid ? 'Schedule Perf. Index' : humanizeIndexReason(data.totals.spi_reason)} valueColor={spiColor(data.totals.spi)} />
        <Stat label={<div className="flex items-center">CPI <InfoTooltip title="Cost Performance Index" reason="Indeks efisiensi biaya." formula="CPI = EV / AC" source="Otomatis" /></div>} value={fmtIdx(data.totals.cpi)} sub={data.totals.cpi_valid ? 'Cost Perf. Index' : humanizeIndexReason(data.totals.cpi_reason)} valueColor={cpiColor(data.totals.cpi)} />
      </div>

      {/* TABEL WBS ENTERPRISE */}
      <div className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
        <div className="border-b bg-muted/30 px-4 py-3">
          <h3 className="text-sm font-semibold tracking-tight">Rincian per WBS</h3>
          <p className="text-[10px] text-muted-foreground">
            {data.rows.length} baris - {data.rows.filter((r) => !r.is_summary).length} leaf task
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="w-16 px-3 py-2.5 text-left font-semibold">WBS</th>
                <th className="px-3 py-2.5 text-left font-semibold">Uraian Pekerjaan</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold">BAC</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold">PV</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold">EV</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold">AC</th>
                <th className="w-20 px-3 py-2.5 text-right font-semibold">SV</th>
                <th className="w-20 px-3 py-2.5 text-right font-semibold">CV</th>
                <th className="w-14 px-3 py-2.5 text-right font-semibold">SPI</th>
                <th className="w-14 px-3 py-2.5 text-right font-semibold">CPI</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, idx) => {
                const indent = (r.outline_level - 1) * 16;
                const rowBg = r.is_summary 
                  ? 'bg-blue-50/60 dark:bg-blue-900/20 font-bold' 
                  : 'hover:bg-muted/60 even:bg-muted/30 transition-colors';
                  
                return (
                  <tr key={r.id + '-' + idx} className={'border-b border-border/40 last:border-0 ' + rowBg}>
                    <td className="px-3 py-2.5 font-mono text-[10px] text-blue-700 dark:text-blue-400 align-middle">
                      {r.wbs || '-'}
                    </td>
                    <td className="px-3 py-2.5 align-middle text-foreground" style={{ paddingLeft: 12 + indent }}>
                      {r.name}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground/90 align-middle">{fmtRibuan(r.bac)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground/90 align-middle">{fmtRibuan(r.pv)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground/90 align-middle">{fmtRibuan(r.ev)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-foreground/90 align-middle">{fmtRibuan(r.ac)}</td>
                    <td className={'px-3 py-2.5 text-right font-mono tabular-nums align-middle ' + (r.sv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                      {fmtRibuan(r.sv)}
                    </td>
                    <td className={'px-3 py-2.5 text-right font-mono tabular-nums align-middle ' + (r.cv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                      {fmtRibuan(r.cv)}
                    </td>
                    <td className={'px-3 py-2.5 text-right font-mono tabular-nums font-bold align-middle ' + spiColor(r.spi)}>
                      {fmtIdx(r.spi)}
                    </td>
                    <td className={'px-3 py-2.5 text-right font-mono tabular-nums font-bold align-middle ' + cpiColor(r.cpi)}>
                      {fmtIdx(r.cpi)}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-border bg-muted font-bold">
                <td colSpan={2} className="px-3 py-3 text-right">TOTAL KESELURUHAN</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{fmtRibuan(data.totals.bac)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{fmtRibuan(data.totals.pv)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{fmtRibuan(data.totals.ev)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{fmtRibuan(data.totals.ac)}</td>
                <td className={'px-3 py-3 text-right font-mono tabular-nums ' + (data.totals.sv >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRibuan(data.totals.sv)}</td>
                <td className={'px-3 py-3 text-right font-mono tabular-nums ' + (data.totals.cv >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRibuan(data.totals.cv)}</td>
                <td className={'px-3 py-3 text-right font-mono tabular-nums ' + spiColor(data.totals.spi)}>{fmtIdx(data.totals.spi)}</td>
                <td className={'px-3 py-3 text-right font-mono tabular-nums ' + cpiColor(data.totals.cpi)}>{fmtIdx(data.totals.cpi)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, valueColor }: { label: React.ReactNode; value: string; sub?: string; valueColor?: string; }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 shadow-sm transition-all hover:shadow-md">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
        {label}
      </div>
      <p className={'text-xl sm:text-2xl font-bold tabular-nums tracking-tight ' + (valueColor || 'text-foreground')}>
        {value}
      </p>
      {sub && <p className="mt-1 text-[11px] font-medium text-muted-foreground/80">{sub}</p>}
    </div>
  );
}