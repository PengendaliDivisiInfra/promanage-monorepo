export const revalidate = 60;

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, FileText, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { buildRabData } from '@/lib/rab/generate-rab';
import { RabPreviewClient, RabPreviewActions } from '@/components/reports/RabPreviewClient';
import { PageHeader } from '@/components/shared/page-header';
import { RabProjectSync } from '@/components/reports/RabProjectSync';

export default async function RabReportPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const data = await buildRabData(projectId);
  if (!data) notFound();

  const fmt = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
  const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;

  const varianceColor = data.variance >= 0 ? 'text-emerald-600' : 'text-red-600';
  const varianceBg = data.variance >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200';
  const VarianceIcon = data.variance > 0 ? TrendingDown : data.variance < 0 ? TrendingUp : Minus;

  return (
    <div className="container mx-auto py-6 px-4 max-w-7xl space-y-6">
      {/* Auto-redirect saat project switcher diganti */}
      <RabProjectSync currentProjectId={projectId} />

      <div>
        <Link href={`/settings/projects/${projectId}`} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2">
          <ChevronLeft className="h-3 w-3" /> Kembali ke Proyek
        </Link>
        <PageHeader
          title="RAB — Rencana Anggaran Biaya"
          description={`${data.project.name} · [${data.project.code}]`}
          actions={<RabPreviewActions data={data} />}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Total RAB (Plan AHSP)" value={fmt(data.total_rab)} />
        <StatCard label="Total RAP (Actual Lapangan)" value={fmt(data.total_actual)} />
        <StatCard
          label={`Variance (${fmtPct(data.variance_pct)})`}
          value={data.variance >= 0 ? `- ${fmt(Math.abs(data.variance))}` : `+ ${fmt(Math.abs(data.variance))}`}
          highlight={varianceBg}
          icon={<VarianceIcon className={`h-4 w-4 ${varianceColor}`} />}
          valueColor={varianceColor}
          subtitle={data.variance >= 0 ? 'Hemat' : 'Over budget'}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border p-4">
          <div className="text-xs text-muted-foreground uppercase font-semibold mb-2">RAB — Rencana Anggaran Biaya</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>Total Pekerjaan</span><span className="font-mono">{fmt(data.total_rab)}</span></div>
            <div className="flex justify-between"><span>Overhead ({data.overhead_pct}%)</span><span className="font-mono">{fmt(data.total_overhead)}</span></div>
            <div className="flex justify-between border-t pt-1 mt-1 font-semibold"><span>Grand Total</span><span className="font-mono text-blue-700">{fmt(data.grand_total)}</span></div>
          </div>
        </div>
        <div className="rounded-lg border p-4 bg-slate-50">
          <div className="text-xs text-muted-foreground uppercase font-semibold mb-2">RAP — Rencana Anggaran Pelaksanaan</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>Total Pekerjaan</span><span className="font-mono">{fmt(data.total_actual)}</span></div>
            <div className="flex justify-between"><span>Overhead ({data.overhead_pct}%)</span><span className="font-mono">{fmt(data.total_actual_overhead)}</span></div>
            <div className="flex justify-between border-t pt-1 mt-1 font-semibold"><span>Grand Total</span><span className="font-mono text-slate-700">{fmt(data.grand_total_actual)}</span></div>
          </div>
        </div>
      </div>

      {data.ahsp_summary.length > 0 && (
        <div className="border rounded-lg overflow-hidden bg-white">
          <div className="bg-gray-50 px-4 py-2 border-b">
            <h3 className="font-semibold text-sm">Rekapitulasi per AHSP Code</h3>
            <p className="text-[10px] text-muted-foreground">Grouping pekerjaan berdasarkan kode AHSP SE 47/2026</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold w-24">Kode</th>
                  <th className="text-left px-3 py-2 font-semibold">Deskripsi</th>
                  <th className="text-right px-3 py-2 font-semibold w-16">Task</th>
                  <th className="text-right px-3 py-2 font-semibold w-24">Volume</th>
                  <th className="text-right px-3 py-2 font-semibold w-32">Total Cost</th>
                  <th className="text-right px-3 py-2 font-semibold w-16">%</th>
                </tr>
              </thead>
              <tbody>
                {data.ahsp_summary.map((a, idx) => {
                  const pct = data.total_rab > 0 ? (a.total_cost / data.total_rab) * 100 : 0;
                  return (
                    <tr key={`ahsp-${a.ahsp_code || 'unknown'}-${idx}`} className="border-b last:border-0 hover:bg-blue-50/40">
                      <td className="px-3 py-2 font-mono text-[10px] text-blue-700 font-semibold">{a.ahsp_code}</td>
                      <td className="px-3 py-2 truncate max-w-md" title={a.ahsp_description || ''}>{a.ahsp_description || '-'}</td>
                      <td className="px-3 py-2 text-right font-mono">{a.task_count}</td>
                      <td className="px-3 py-2 text-right font-mono">
                        {a.total_volume.toLocaleString('id-ID', { maximumFractionDigits: 2 })} <span className="text-gray-500">{a.unit || ''}</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">{fmt(a.total_cost)}</td>
                      <td className="px-3 py-2 text-right font-mono text-[10px] text-gray-500">{pct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
                  <td colSpan={4} className="px-3 py-2 text-right">TOTAL</td>
                  <td className="px-3 py-2 text-right font-mono">{fmt(data.total_rab)}</td>
                  <td className="px-3 py-2 text-right font-mono text-[10px]">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <CategoryCard label="Upah" itemCount={data.resources.upah.length} rab={data.resources.total_upah} rap={data.resources.total_upah_actual || 0} fmt={fmt} />
        <CategoryCard label="Bahan" itemCount={data.resources.bahan.length} rab={data.resources.total_bahan} rap={data.resources.total_bahan_actual || 0} fmt={fmt} />
        <CategoryCard label="Alat" itemCount={data.resources.alat.length} rab={data.resources.total_alat} rap={data.resources.total_alat_actual || 0} fmt={fmt} />
      </div>

      <div className="rounded-lg border bg-muted/30 p-4">
        <div className="grid grid-cols-3 gap-4 text-xs">
          <div className="text-center">
            <div className="text-muted-foreground uppercase font-semibold mb-1">Total RAB</div>
            <div className="text-base font-bold text-blue-700">{fmt(data.resources.grand_total)}</div>
          </div>
          <div className="text-center">
            <div className="text-muted-foreground uppercase font-semibold mb-1">Total RAP</div>
            <div className="text-base font-bold text-slate-700">{fmt(data.resources.grand_total_actual || 0)}</div>
          </div>
          <div className="text-center">
            <div className="text-muted-foreground uppercase font-semibold mb-1">Variance</div>
            <div className={`text-base font-bold ${(data.resources.grand_total - (data.resources.grand_total_actual || 0)) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {fmt(Math.abs(data.resources.grand_total - (data.resources.grand_total_actual || 0)))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border bg-muted/30 p-4 text-sm space-y-1">
        <p className="font-medium">Preview & Download</p>
        <p className="text-muted-foreground text-xs">
          Klik <b>Print Preview</b> untuk membuka PDF di tab baru. <b>Download PDF</b> untuk simpan file.
        </p>
      </div>
    </div>
  );
}

function StatCard({ label, value, subtitle, highlight, icon, valueColor }: any) {
  return (
    <div className={`rounded-lg border p-4 ${highlight || 'bg-card'}`}>
      <div className="flex items-center gap-1.5">
        {icon}
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
      <p className={`text-lg font-bold mt-1 ${valueColor || ''}`}>{value}</p>
      {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

function CategoryCard({ label, itemCount, rab, rap, fmt }: { label: string; itemCount: number; rab: number; rap: number; fmt: (n: number) => string }) {
  const diff = rab - rap;
  const diffColor = diff >= 0 ? 'text-emerald-600' : 'text-red-600';
  const diffPct = rab > 0 ? (diff / rab) * 100 : 0;
  return (
    <div className="rounded-lg border p-3 bg-card">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
        <span className="text-[10px] text-muted-foreground">{itemCount} item</span>
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between items-baseline text-xs">
          <span className="text-blue-700 font-medium">RAB</span>
          <span className="font-mono font-semibold text-blue-700">{fmt(rab)}</span>
        </div>
        <div className="flex justify-between items-baseline text-xs">
          <span className="text-slate-700 font-medium">RAP</span>
          <span className="font-mono font-semibold text-slate-700">{rap > 0 ? fmt(rap) : '-'}</span>
        </div>
        {rab > 0 && rap > 0 && (
          <div className="flex justify-between items-baseline text-[10px] border-t pt-1 mt-1">
            <span className="text-muted-foreground">Variance</span>
            <span className={`font-mono font-semibold ${diffColor}`}>
              {diff >= 0 ? '-' : '+'}{fmt(Math.abs(diff))} ({diffPct.toFixed(1)}%)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}