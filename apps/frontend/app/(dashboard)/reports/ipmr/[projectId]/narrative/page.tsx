export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { buildNarrativeReportData } from '@/lib/ipmr/build-narrative-report';
import { getReportBlockStatus } from '@/app/actions/narrative';
import { PageHeader } from '@/components/shared/page-header';
import { humanizeIndexReason } from '@/lib/ipmr/format-utils';
import { NarrativeForm } from '@/components/reports/NarrativeForm';
import { NarrativeExportButtons } from '@/components/reports/NarrativeExportButtons';

export default async function IpmrNarrativePage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/reports/ipmr/' + currentProject.id + '/narrative');
  }

  const data = await buildNarrativeReportData(projectId);
  if (!data) notFound();

  const blockStatus = await getReportBlockStatus(projectId, data.month_key);

  const fmtRp = (n: number | null) =>
    n === null || !isFinite(n)
      ? '--'
      : 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtIdx = (v: number | null) => (v === null ? '--' : v.toFixed(3));

  const watermarkStyle: Record<string, string> = {
    DRAFT: 'border-slate-300 bg-slate-100 text-slate-700',
    APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    UNVERIFIED_COST_DATA: 'border-amber-300 bg-amber-50 text-amber-800',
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
            title="Format 4 -- Narrative & Variance Analysis"
            description={data.project.name + ' - [' + data.project.code + '] - Periode ' + data.month_key}
          />
          <div className="shrink-0">
            <NarrativeExportButtons
              data={data}
              canExport={blockStatus.can_export}
              blockReason={
                !blockStatus.can_export
                  ? (blockStatus.unfilled.length > 0
                      ? 'Ada ' + blockStatus.unfilled.length + ' variance belum diisi narasinya'
                      : 'Laporan belum di-submit')
                  : undefined
              }
              unfilled={blockStatus.unfilled}
            />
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
            Threshold: Warning jika SPI/CPI &lt; 0.90 atau &gt; 1.10 - Critical jika &lt; 0.85 atau &gt; 1.15
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="BAC" value={fmtRp(data.summary.bac)} sub="Budget at Completion" />
        <Stat label="EV" value={fmtRp(data.summary.ev)} sub="Earned Value" />
        <Stat label="AC" value={fmtRp(data.summary.ac)} sub="Actual Cost" />
        <Stat
          label="SV"
          value={fmtRp(data.summary.sv)}
          sub={data.summary.sv >= 0 ? 'Ahead' : 'Behind'}
          valueColor={data.summary.sv >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Stat
          label="CV"
          value={fmtRp(data.summary.cv)}
          sub={data.summary.cv >= 0 ? 'Under budget' : 'Over budget'}
          valueColor={data.summary.cv >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
        <Stat
          label="SPI"
          value={fmtIdx(data.summary.spi)}
          sub={data.summary.spi_valid ? 'Schedule Perf. Index' : humanizeIndexReason(data.summary.spi_reason)}
          valueColor={!data.summary.spi_valid ? 'text-muted-foreground' : ((data.summary.spi as number) >= 0.95 ? 'text-emerald-600' : 'text-red-600')}
        />
        <Stat
          label="CPI"
          value={fmtIdx(data.summary.cpi)}
          sub={data.summary.cpi_valid ? 'Cost Perf. Index' : humanizeIndexReason(data.summary.cpi_reason)}
          valueColor={!data.summary.cpi_valid ? 'text-muted-foreground' : ((data.summary.cpi as number) >= 0.95 && (data.summary.cpi as number) <= 1.05 ? 'text-emerald-600' : 'text-amber-600')}
        />
        <Stat
          label="Triggers"
          value={String(data.triggers.length)}
          sub={data.triggers.length > 0 ? 'Variance perlu narasi' : 'Semua dalam toleransi'}
          valueColor={data.triggers.length > 0 ? 'text-amber-600' : 'text-emerald-600'}
        />
      </div>

      <NarrativeForm
        projectId={projectId}
        monthKey={data.month_key}
        triggers={data.triggers}
        narratives={data.narratives}
        allFilledAndSubmitted={blockStatus.can_export}
      />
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