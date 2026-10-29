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

// IMPORT SEMUA BUILDER FORMAT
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

  // AMBIL SEMUA DATA SECARA PARALEL
  const [wbsData, obsData, baselineData, narrativeData, executiveData] = await Promise.all([
    buildWbsPerformanceData(projectId),
    buildObsReportData(projectId).catch(() => null),
    buildBaselineChangeLogData(projectId).catch(() => null),
    buildNarrativeReportData(projectId).catch(() => null),
    buildExecutiveForecastData(projectId).catch(() => null),
  ]);

  if (!wbsData) notFound();

  const data = wbsData;

  const fmtRp = (n: number) =>
    'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtRibuan = (n: number) =>
    Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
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
            title="Format 1 -- WBS Performance Report"
            description={
              data.project.name +
              ' - [' +
              data.project.code +
              '] - Periode ' +
              data.meta.period_label
            }
          />
          <div className="shrink-0">
            <Suspense fallback={<div className="h-8 w-24 bg-gray-200 animate-pulse rounded" />}>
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

      <div
        className={
          'flex items-start gap-3 rounded-lg border p-3 text-xs ' +
          (watermarkStyle[data.meta.watermark] || watermarkStyle.DRAFT)
        }
      >
        {data.meta.watermark === 'APPROVED' ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div>
          <p className="font-medium">Status: {data.meta.watermark.replace(/_/g, ' ')}</p>
          {data.meta.watermark_reason && (
            <p className="mt-0.5">{data.meta.watermark_reason}</p>
          )}
          <p className="mt-1 text-[10px] opacity-70">
            Data quality: {qualityLabel[data.meta.data_quality]} - Health:{' '}
            {data.meta.project_health.replace(/_/g, ' ')}
          </p>
        </div>
      </div>

      {/* BARIS 1: BAC, PV, EV, AC */}
      <div className="grid gap-3 md:grid-cols-4">
        <Stat 
          label={
            <div className="flex items-center">
              BAC
              <InfoTooltip 
                title="Budget at Completion (BAC)"
                reason="Total anggaran biaya yang direncanakan untuk menyelesaikan seluruh pekerjaan proyek."
                formula="BAC = Σ Total Biaya Seluruh Task"
                source="Diambil dari total cost di Task Sheet / RAB."
              />
            </div>
          } 
          value={fmtRp(data.totals.bac)} 
          sub="Budget at Completion" 
        />
        <Stat 
          label={
            <div className="flex items-center">
              PV
              <InfoTooltip 
                title="Planned Value (PV)"
                reason="Nilai anggaran dari pekerjaan yang DIJADWALKAN untuk diselesaikan pada tanggal evaluasi."
                formula="PV = (% Rencana Progress) × BAC"
                source="Dihitung dari tanggal start & finish di Baseline Schedule (Gantt Chart)."
              />
            </div>
          } 
          value={fmtRp(data.totals.pv)} 
          sub="Planned Value" 
        />
        <Stat 
          label={
            <div className="flex items-center">
              EV
              <InfoTooltip 
                title="Earned Value (EV)"
                reason="Nilai anggaran dari pekerjaan yang SUDAH SELESAI secara fisik hingga tanggal evaluasi."
                formula="EV = (% Progress Aktual) × BAC"
                source="Diambil dari input % progress di Task Sheet / Daily Target."
              />
            </div>
          } 
          value={fmtRp(data.totals.ev)} 
          sub="Earned Value" 
        />
        <Stat 
          label={
            <div className="flex items-center">
              AC
              <InfoTooltip 
                title="Actual Cost (AC)"
                reason="Total biaya riil yang sudah dikeluarkan untuk pekerjaan yang telah dilaksanakan."
                formula="AC = Σ Pengeluaran Aktual (Opname / Invoice)"
                source="Diambil dari input Actual Cost di Task Sheet atau modul Procurement."
              />
            </div>
          } 
          value={fmtRp(data.totals.ac)} 
          sub="Actual Cost" 
        />
      </div>

      {/* BARIS 2: SV, CV, SPI, CPI */}
      <div className="grid gap-3 md:grid-cols-4">
        <Stat
          label={
            <div className="flex items-center">
              SV
              <InfoTooltip 
                title="Schedule Variance (SV)"
                reason="Selisih antara pekerjaan yang sudah didapat (EV) dengan yang direncanakan (PV). Nilai positif berarti Ahead, negatif berarti Behind."
                formula="SV = EV - PV"
                source="Dihitung otomatis dari EV dan PV."
              />
            </div>
          }
          value={fmtRp(data.totals.sv)}
          sub={data.totals.sv >= 0 ? 'Ahead of schedule' : 'Behind schedule'}
          valueColor={data.totals.sv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}
        />
        <Stat
          label={
            <div className="flex items-center">
              CV
              <InfoTooltip 
                title="Cost Variance (CV)"
                reason="Selisih antara nilai pekerjaan yang didapat (EV) dengan biaya riil (AC). Nilai positif berarti Hemat, negatif berarti Over Budget."
                formula="CV = EV - AC"
                source="Dihitung otomatis dari EV dan AC."
              />
            </div>
          }
          value={fmtRp(data.totals.cv)}
          sub={data.totals.cv >= 0 ? 'Under budget' : 'Over budget'}
          valueColor={data.totals.cv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}
        />
        <Stat
          label={
            <div className="flex items-center">
              SPI
              <InfoTooltip 
                title="Schedule Performance Index (SPI)"
                reason="Indeks efisiensi jadwal. Nilai < 1.0 berarti proyek terlambat dari jadwal. Nilai > 1.0 berarti lebih cepat."
                formula="SPI = EV / PV"
                source="Dihitung otomatis dari EV dan PV."
              />
            </div>
          }
          value={fmtIdx(data.totals.spi)}
          sub={
            data.totals.spi_valid
              ? 'Schedule Performance Index'
              : humanizeIndexReason(data.totals.spi_reason)
          }
          valueColor={spiColor(data.totals.spi)}
        />
        <Stat
          label={
            <div className="flex items-center">
              CPI
              <InfoTooltip 
                title="Cost Performance Index (CPI)"
                reason="Indeks efisiensi biaya. Nilai < 1.0 berarti pengeluaran lebih boros dari anggaran. Nilai > 1.0 berarti lebih hemat."
                formula="CPI = EV / AC"
                source="Dihitung otomatis dari EV dan AC."
              />
            </div>
          }
          value={fmtIdx(data.totals.cpi)}
          sub={
            data.totals.cpi_valid
              ? 'Cost Performance Index'
              : humanizeIndexReason(data.totals.cpi_reason)
          }
          valueColor={cpiColor(data.totals.cpi)}
        />
      </div>

      {/* TABEL WBS ENTERPRISE */}
      <div className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
        <div className="border-b bg-muted/30 px-4 py-3">
          <h3 className="text-sm font-semibold">Rincian per WBS</h3>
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
                <th className="w-24 px-3 py-2.5 text-right font-semibold tabular-nums">BAC</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold tabular-nums">PV</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold tabular-nums">EV</th>
                <th className="w-24 px-3 py-2.5 text-right font-semibold tabular-nums">AC</th>
                <th className="w-20 px-3 py-2.5 text-right font-semibold tabular-nums">SV</th>
                <th className="w-20 px-3 py-2.5 text-right font-semibold tabular-nums">CV</th>
                <th className="w-14 px-3 py-2.5 text-right font-semibold tabular-nums">SPI</th>
                <th className="w-14 px-3 py-2.5 text-right font-semibold tabular-nums">CPI</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, idx) => {
                const indent = (r.outline_level - 1) * 12;
                const rowBg = r.is_summary ? 'bg-blue-50/40 dark:bg-blue-900/10 font-semibold' : 'hover:bg-muted/30 transition-colors';
                return (
                  <tr key={r.id + '-' + idx} className={'border-b last:border-0 ' + rowBg}>
                    <td className="px-3 py-2 font-mono text-[10px] text-blue-700 dark:text-blue-400">
                      {r.wbs || '-'}
                    </td>
                    <td className="px-3 py-2" style={{ paddingLeft: 12 + indent }}>
                      {r.name}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtRibuan(r.bac)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtRibuan(r.pv)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtRibuan(r.ev)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtRibuan(r.ac)}</td>
                    <td className={'px-3 py-2 text-right font-mono tabular-nums ' + (r.sv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                      {fmtRibuan(r.sv)}
                    </td>
                    <td className={'px-3 py-2 text-right font-mono tabular-nums ' + (r.cv >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                      {fmtRibuan(r.cv)}
                    </td>
                    <td className={'px-3 py-2 text-right font-mono tabular-nums font-semibold ' + spiColor(r.spi)}>
                      {fmtIdx(r.spi)}
                    </td>
                    <td className={'px-3 py-2 text-right font-mono tabular-nums font-semibold ' + cpiColor(r.cpi)}>
                      {fmtIdx(r.cpi)}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-border bg-muted/80 font-bold">
                <td colSpan={2} className="px-3 py-2.5 text-right">
                  TOTAL
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtRibuan(data.totals.bac)}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtRibuan(data.totals.pv)}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtRibuan(data.totals.ev)}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtRibuan(data.totals.ac)}</td>
                <td className={'px-3 py-2.5 text-right font-mono tabular-nums ' + (data.totals.sv >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                  {fmtRibuan(data.totals.sv)}
                </td>
                <td className={'px-3 py-2.5 text-right font-mono tabular-nums ' + (data.totals.cv >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                  {fmtRibuan(data.totals.cv)}
                </td>
                <td className={'px-3 py-2.5 text-right font-mono tabular-nums ' + spiColor(data.totals.spi)}>
                  {fmtIdx(data.totals.spi)}
                </td>
                <td className={'px-3 py-2.5 text-right font-mono tabular-nums ' + cpiColor(data.totals.cpi)}>
                  {fmtIdx(data.totals.cpi)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ====================================================
// KOMPONEN STAT (Enterprise Version)
// ====================================================
function Stat({
  label,
  value,
  sub,
  valueColor,
}: {
  label: React.ReactNode;
  value: string;
  sub?: string;
  valueColor?: string;
}) {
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