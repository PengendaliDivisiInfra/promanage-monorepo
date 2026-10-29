export const revalidate = 60;

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { buildRabData } from '@/lib/rab/generate-rab';
import { RabPreviewClient, RabPreviewActions } from '@/components/reports/RabPreviewClient';
import { PageLayout } from '@/components/shared/page-layout';
import { RabProjectSync } from '@/components/reports/RabProjectSync';
import { cn } from '@/lib/utils';

export default async function RabReportPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const data = await buildRabData(projectId);
  if (!data) notFound();

  const fmt = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
  const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;

  const varianceColor = data.variance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
  const varianceBg = data.variance >= 0 ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-red-500/10 border-red-500/20';
  const VarianceIcon = data.variance > 0 ? TrendingDown : data.variance < 0 ? TrendingUp : Minus;

  return (
    <PageLayout
      title="RAB — Rencana Anggaran Biaya"
      description={`${data.project.name} · [${data.project.code}]`}
      actions={<RabPreviewActions data={data} />}
    >
      {/* Auto-redirect saat project switcher diganti */}
      <RabProjectSync currentProjectId={projectId} />

      <div className="mb-4">
        <Link href={`/settings/projects/${projectId}`} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          <ChevronLeft className="h-3 w-3" /> Kembali ke Proyek
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3 mb-6">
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

      <div className="grid gap-4 md:grid-cols-2 mb-6">
        <div className="rounded-xl border border-border/60 bg-card p-4 shadow-sm">
          <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-3">RAB — Rencana Anggaran Biaya</div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Total Pekerjaan</span><span className="font-mono tabular-nums">{fmt(data.total_rab)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Overhead ({data.overhead_pct}%)</span><span className="font-mono tabular-nums">{fmt(data.total_overhead)}</span></div>
            <div className="flex justify-between border-t border-border/40 pt-2 mt-2 font-bold"><span>Grand Total</span><span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums">{fmt(data.grand_total)}</span></div>
          </div>
        </div>
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4 shadow-sm">
          <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-3">RAP — Rencana Anggaran Pelaksanaan</div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Total Pekerjaan</span><span className="font-mono tabular-nums">{fmt(data.total_actual)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Overhead ({data.overhead_pct}%)</span><span className="font-mono tabular-nums">{fmt(data.total_actual_overhead)}</span></div>
            <div className="flex justify-between border-t border-border/40 pt-2 mt-2 font-bold"><span>Grand Total</span><span className="font-mono text-foreground tabular-nums">{fmt(data.grand_total_actual)}</span></div>
          </div>
        </div>
      </div>

      {data.ahsp_summary.length > 0 && (
        <div className="border border-border/60 rounded-xl overflow-hidden bg-card shadow-sm mb-6">
          <div className="bg-muted/50 px-4 py-3 border-b border-border/60">
            <h3 className="font-semibold text-sm">Rekapitulasi per AHSP Code</h3>
            <p className="text-[10px] text-muted-foreground mt-0.5">Grouping pekerjaan berdasarkan kode AHSP SE 47/2026</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/30 border-b border-border/60 text-[10px] uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-3 py-2.5 font-semibold w-24">Kode</th>
                  <th className="text-left px-3 py-2.5 font-semibold">Deskripsi</th>
                  <th className="text-right px-3 py-2.5 font-semibold w-16">Task</th>
                  <th className="text-right px-3 py-2.5 font-semibold w-24">Volume</th>
                  <th className="text-right px-3 py-2.5 font-semibold w-32">Total Cost</th>
                  <th className="text-right px-3 py-2.5 font-semibold w-16">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {data.ahsp_summary.map((a, idx) => {
                  const pct = data.total_rab > 0 ? (a.total_cost / data.total_rab) * 100 : 0;
                  return (
                    <tr key={`ahsp-${a.ahsp_code || 'unknown'}-${idx}`} className="hover:bg-muted/30 transition-colors even:bg-muted/10">
                      <td className="px-3 py-2.5 font-mono text-[10px] text-blue-600 dark:text-blue-400 font-semibold">{a.ahsp_code}</td>
                      <td className="px-3 py-2.5 truncate max-w-md" title={a.ahsp_description || ''}>{a.ahsp_description || '-'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.task_count}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {a.total_volume.toLocaleString('id-ID', { maximumFractionDigits: 2 })} <span className="text-muted-foreground text-[10px]">{a.unit || ''}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">{fmt(a.total_cost)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-[10px] text-muted-foreground tabular-nums">{pct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-border bg-muted/50 font-bold">
                  <td colSpan={4} className="px-3 py-3 text-right uppercase tracking-wider text-[10px]">TOTAL</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{fmt(data.total_rab)}</td>
                  <td className="px-3 py-3 text-right font-mono text-[10px] tabular-nums">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3 mb-6">
        <CategoryCard label="Upah" itemCount={data.resources.upah.length} rab={data.resources.total_upah} rap={data.resources.total_upah_actual || 0} fmt={fmt} />
        <CategoryCard label="Bahan" itemCount={data.resources.bahan.length} rab={data.resources.total_bahan} rap={data.resources.total_bahan_actual || 0} fmt={fmt} />
        <CategoryCard label="Alat" itemCount={data.resources.alat.length} rab={data.resources.total_alat} rap={data.resources.total_alat_actual || 0} fmt={fmt} />
      </div>

      <div className="rounded-xl border border-border/60 bg-muted/10 p-4 shadow-sm">
        <div className="grid grid-cols-3 gap-4 text-xs text-center">
          <div>
            <div className="text-muted-foreground uppercase font-bold tracking-wider mb-1">Total RAB</div>
            <div className="text-lg font-bold text-blue-600 dark:text-blue-400 tabular-nums">{fmt(data.resources.grand_total)}</div>
          </div>
          <div>
            <div className="text-muted-foreground uppercase font-bold tracking-wider mb-1">Total RAP</div>
            <div className="text-lg font-bold text-foreground tabular-nums">{fmt(data.resources.grand_total_actual || 0)}</div>
          </div>
          <div>
            <div className="text-muted-foreground uppercase font-bold tracking-wider mb-1">Variance</div>
            <div className={`text-lg font-bold tabular-nums ${(data.resources.grand_total - (data.resources.grand_total_actual || 0)) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {fmt(Math.abs(data.resources.grand_total - (data.resources.grand_total_actual || 0)))}
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}

function StatCard({ label, value, subtitle, highlight, icon, valueColor }: any) {
  return (
    <div className={cn("rounded-xl border p-4 shadow-sm transition-all hover:shadow-md", highlight || 'bg-card border-border/60')}>
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      </div>
      <p className={cn("text-xl font-bold tabular-nums tracking-tight", valueColor || 'text-foreground')}>{value}</p>
      {subtitle && <p className="text-[11px] text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

function CategoryCard({ label, itemCount, rab, rap, fmt }: { label: string; itemCount: number; rab: number; rap: number; fmt: (n: number) => string }) {
  const diff = rab - rap;
  const diffColor = diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
  const diffPct = rab > 0 ? (diff / rab) * 100 : 0;
  return (
    <div className="rounded-xl border border-border/60 p-4 bg-card shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="text-[10px] text-muted-foreground font-mono">{itemCount} item</span>
      </div>
      <div className="space-y-2">
        <div className="flex justify-between items-baseline text-xs">
          <span className="text-blue-600 dark:text-blue-400 font-medium">RAB</span>
          <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">{fmt(rab)}</span>
        </div>
        <div className="flex justify-between items-baseline text-xs">
          <span className="text-foreground font-medium">RAP</span>
          <span className="font-mono font-bold text-foreground tabular-nums">{rap > 0 ? fmt(rap) : '-'}</span>
        </div>
        {rab > 0 && rap > 0 && (
          <div className="flex justify-between items-baseline text-[10px] border-t border-border/40 pt-2 mt-2">
            <span className="text-muted-foreground">Variance</span>
            <span className={cn("font-mono font-semibold tabular-nums", diffColor)}>
              {diff >= 0 ? '-' : '+'}{fmt(Math.abs(diff))} ({diffPct.toFixed(1)}%)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}