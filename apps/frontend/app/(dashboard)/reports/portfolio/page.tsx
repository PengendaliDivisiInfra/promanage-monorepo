export const revalidate = 60;
import { redirect } from 'next/navigation';
// dynamic force-dynamic removed for ISR

import Link from 'next/link';
import { Building2, AlertTriangle, ShieldAlert, Info, Users, ArrowRight, Droplet } from 'lucide-react';
import { getVisibleProjects, userIsSuperAdmin } from '@/lib/projects/queries';
import { buildPortfolioReport } from '@/lib/ipmr/build-portfolio-report';
import { buildPortfolioTrend } from '@/lib/ipmr/build-portfolio-trend';
import { PortfolioTrendChart } from '@/components/reports/PortfolioTrendChart';
import { PageHeader } from '@/components/shared/page-header';

export default async function PortfolioReportPage() {
  const projects = await getVisibleProjects();
  const projectIds = projects.map((p) => p.id);
  const data = await buildPortfolioReport(projectIds);
  const trend = await buildPortfolioTrend(projectIds, 12);

  const fmtRp = (n: number) =>
    'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });

  // fmtRpAbs: untuk summary card -- drop tanda minus karena sub-label sudah menyatakan arah (Ahead/Behind, Under/Over budget)
  const fmtRpAbs = (n: number) =>
    'Rp ' + Math.round(Math.abs(n)).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtIdx = (v: number | null) => (v === null ? '--' : v.toFixed(3));

  const healthBg = (h: string) => {
    if (h === 'critical') return 'bg-red-100 text-red-700';
    if (h === 'behind') return 'bg-amber-100 text-amber-800';
    if (h === 'on_track') return 'bg-emerald-100 text-emerald-700';
    return 'bg-slate-100 text-slate-600';
  };
  const healthLabel = (h: string) => {
    if (h === 'critical') return 'CRITICAL';
    if (h === 'behind') return 'BEHIND';
    if (h === 'on_track') return 'ON TRACK';
    return 'NOT STARTED';
  };
  const spiColor = (v: number | null) => {
    if (v === null) return 'text-muted-foreground';
    if (v >= 0.95 && v <= 1.05) return 'text-emerald-600';
    if (v >= 0.85) return 'text-amber-600';
    return 'text-red-600';
  };

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <PageHeader
        title="Portfolio Performance Report"
        description={'Agregat ' + projects.length + ' proyek untuk Direksi - ' + (data?.period_label || '')}
        icon={Building2}
      />

      <div className="grid gap-3 md:grid-cols-3">
        <Link
          href="/reports/portfolio/resources"
          className="group rounded-lg border bg-card p-3 transition hover:border-blue-400 hover:shadow-md"
        >
          <div className="flex items-start gap-3">
            <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Cross-Project Resource Capacity</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Deteksi benturan jadwal SDM & alat antar proyek. Top resource yang dipakai di 2+ proyek.
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
          </div>
        </Link>
        <Link
          href="/reports/ipmr"
          className="group rounded-lg border bg-card p-3 transition hover:border-blue-400 hover:shadow-md"
        >
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">IPMR Report (Per Proyek)</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Dokumen IPMR resmi Format 1-5 untuk audit. Setiap dokumen mengikat 1 nomor kontrak.
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
          </div>
        </Link>
        <Link
          href="/reports/portfolio/liquidity"
          className="group rounded-lg border bg-card p-3 transition hover:border-blue-400 hover:shadow-md"
        >
          <div className="flex items-start gap-3">
            <Droplet className="mt-0.5 h-5 w-5 shrink-0 text-cyan-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Liquidity Calendar</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Proyeksi cash out bulanan konsolidasi. Deteksi peak bulan untuk treasury planning.
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-cyan-600" />
          </div>
        </Link>
      </div>
      <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 text-xs">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-bold text-amber-900">PORTFOLIO VIEW - NOT AN OFFICIAL IPMR</p>
            <p className="mt-1 text-amber-800">
              Halaman ini adalah <strong>Portfolio Performance Report</strong> untuk kebutuhan manajemen portofolio korporat.
              Sesuai standar <strong>NDIA/ANSI-EIA-748</strong>, dokumen IPMR resmi mengikat <strong>1 nomor kontrak proyek</strong>.
              Untuk audit atau pelaporan ke owner, unduh dokumen IPMR Format 1-5 <strong>per proyek</strong>.
            </p>
            <Link
              href="/reports/ipmr"
              className="mt-2 inline-flex items-center gap-1 font-medium text-amber-900 underline hover:text-amber-950"
            >
              Buka IPMR Report Generator (per proyek)
            </Link>
          </div>
        </div>
      </div>

      {!data || data.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-12 text-center">
          <Building2 className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Belum ada proyek</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Buat proyek dulu di <Link href="/settings/projects/new" className="text-blue-600 underline">Settings &rarr; Projects</Link>.
          </p>
        </div>
      ) : (
        <>
          {/* Row 1: Progress */}
          <div className="grid gap-3 md:grid-cols-4">
            <Stat label="Jumlah Proyek" value={String(data.totals.project_count)} sub="Kontrak aktif" />
            <Stat label="Total BAC" value={fmtRp(data.totals.total_bac)} sub="Konsolidasi" />
            <Stat
              label="Total EV"
              value={fmtRp(data.totals.total_ev)}
              sub={'Progress ' + ((data.totals.total_bac > 0 ? (data.totals.total_ev / data.totals.total_bac) * 100 : 0).toFixed(1)) + '%'}
            />
            <Stat label="Total AC" value={fmtRp(data.totals.total_ac)} sub="Realisasi biaya" />
          </div>

          {/* Row 2: Variance + KPI */}
          <div className="grid gap-3 md:grid-cols-4">
            <Stat
              label="Total SV"
              value={fmtRpAbs(data.totals.total_sv)}
              sub={data.totals.total_sv >= 0 ? 'Ahead of schedule' : 'Behind schedule'}
              valueColor={data.totals.total_sv >= 0 ? 'text-emerald-600' : 'text-red-600'}
            />
            <Stat
              label="Total CV"
              value={fmtRpAbs(data.totals.total_cv)}
              sub={data.totals.total_cv >= 0 ? 'Under budget' : 'Over budget'}
              valueColor={data.totals.total_cv >= 0 ? 'text-emerald-600' : 'text-red-600'}
            />
            <Stat
              label="Portfolio SPI"
              value={fmtIdx(data.totals.portfolio_spi)}
              sub={data.totals.spi_valid ? 'Weighted by BAC' : 'Belum valid'}
              valueColor={spiColor(data.totals.portfolio_spi)}
            />
            <Stat
              label="Portfolio CPI"
              value={fmtIdx(data.totals.portfolio_cpi)}
              sub={data.totals.cpi_valid ? 'Weighted by BAC' : 'Belum valid'}
              valueColor={spiColor(data.totals.portfolio_cpi)}
            />
          </div>

          {/* Row 3: EAC / ETC / VAC Forecast */}
          <div className="grid gap-3 md:grid-cols-4">
            <Stat
              label="Portfolio EAC"
              value={data.totals.portfolio_eac !== null ? fmtRp(data.totals.portfolio_eac) : '--'}
              sub={data.totals.portfolio_eac_method}
              valueColor={data.totals.portfolio_eac !== null && data.totals.portfolio_eac > data.totals.total_bac ? 'text-red-600' : 'text-foreground'}
            />
            <Stat
              label="Portfolio ETC"
              value={data.totals.portfolio_etc !== null ? fmtRp(data.totals.portfolio_etc) : '--'}
              sub="Sisa biaya dari sekarang"
            />
            <Stat
              label="Portfolio VAC"
              value={data.totals.portfolio_vac !== null ? fmtRpAbs(data.totals.portfolio_vac) : '--'}
              sub={(data.totals.portfolio_vac !== null && data.totals.portfolio_vac >= 0) ? 'Under budget' : 'Over budget'}
              valueColor={(data.totals.portfolio_vac !== null && data.totals.portfolio_vac >= 0) ? 'text-emerald-600' : 'text-red-600'}
            />
            <Stat
              label="Kontrak Profitabilitas"
              value={data.totals.total_bac > 0 && data.totals.portfolio_vac !== null
                ? Math.abs((data.totals.portfolio_vac / data.totals.total_bac) * 100).toFixed(2) + '%'
                : '--'}
              sub={(data.totals.portfolio_vac !== null && data.totals.portfolio_vac >= 0) ? 'Margin (VAC / BAC)' : 'Loss (VAC / BAC)'}
              valueColor={(data.totals.portfolio_vac !== null && data.totals.portfolio_vac >= 0) ? 'text-emerald-600' : 'text-red-600'}
            />
          </div>

          {/* Portfolio Historical Trend */}
          {trend && (
            <div className="rounded-lg border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <h3 className="text-sm font-semibold">Portfolio Historical Trend</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">
                  Data dari evm_snapshots bulanan
                </span>
              </div>
              <PortfolioTrendChart data={trend} />
            </div>
          )}
          {/* Top risks */}
          {data.top_risks.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50/40 p-4">
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <h3 className="text-sm font-semibold text-red-900">Top Risk Proyek ({data.top_risks.length})</h3>
                <span className="ml-auto text-[10px] text-red-700">Perlu perhatian Direksi</span>
              </div>
              <div className="space-y-2">
                {data.top_risks.map((r) => (
                  <div key={r.project_id} className="flex flex-wrap items-center gap-3 rounded border border-red-200 bg-white p-2 text-xs">
                    <span className={'inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold ' + healthBg(r.health)}>
                      {healthLabel(r.health)}
                    </span>
                    <Link href={'/reports/ipmr/' + r.project_id} className="min-w-0 flex-1 truncate font-medium hover:underline">
                      {r.project_name} <span className="text-muted-foreground">[{r.project_code}]</span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-4 font-mono text-[11px]">
                      <span className={r.sv >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                        SV {fmtRp(r.sv)}
                      </span>
                      <span className={spiColor(r.spi)}>SPI {fmtIdx(r.spi)}</span>
                      {r.vac !== null && (
                        <span className={r.vac >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                          VAC {fmtRpAbs(r.vac)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Konsolidasi table */}
          <div className="overflow-hidden rounded-lg border bg-white">
            <div className="border-b bg-gray-50 px-4 py-2">
              <h3 className="text-sm font-semibold">Konsolidasi Semua Proyek</h3>
              <p className="text-[10px] text-muted-foreground">
                {data.rows.length} proyek - sortir BAC descending
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Proyek</th>
                    <th className="w-20 px-2 py-2 text-center font-semibold">Health</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">BAC</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">PV</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">EV</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">AC</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">SV</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">CV</th>
                    <th className="w-16 px-2 py-2 text-right font-semibold">SPI</th>
                    <th className="w-16 px-2 py-2 text-right font-semibold">CPI</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">EAC</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">VAC</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.project_id} className="border-b last:border-0 hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <Link href={'/reports/ipmr/' + r.project_id} className="font-medium text-blue-700 hover:underline">
                          {r.project_name}
                        </Link>
                        <div className="text-[10px] text-muted-foreground">
                          [{r.project_code}] {r.contract_number ? '- ' + r.contract_number : ''} - {r.task_count} task
                        </div>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <span className={'inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold ' + healthBg(r.health)}>
                          {healthLabel(r.health)}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{fmtRp(r.bac)}</td>
                      <td className="px-2 py-2 text-right font-mono">{fmtRp(r.pv)}</td>
                      <td className="px-2 py-2 text-right font-mono">{fmtRp(r.ev)}</td>
                      <td className="px-2 py-2 text-right font-mono">{fmtRp(r.ac)}</td>
                      <td className={'px-2 py-2 text-right font-mono ' + (r.sv >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                        {fmtRp(r.sv)}
                      </td>
                      <td className={'px-2 py-2 text-right font-mono ' + (r.cv >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                        {fmtRp(r.cv)}
                      </td>
                      <td className={'px-2 py-2 text-right font-mono ' + spiColor(r.spi)}>{fmtIdx(r.spi)}</td>
                      <td className={'px-2 py-2 text-right font-mono ' + spiColor(r.cpi)}>{fmtIdx(r.cpi)}</td>
                      <td className="px-2 py-2 text-right font-mono text-muted-foreground">
                        {r.eac !== null ? fmtRp(r.eac) : '--'}
                      </td>
                      <td className={'px-2 py-2 text-right font-mono ' + ((r.vac || 0) >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                        {r.vac !== null ? fmtRp(r.vac) : '--'}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-slate-300 bg-slate-100 font-semibold">
                    <td colSpan={2} className="px-3 py-2 text-right">TOTAL</td>
                    <td className="px-2 py-2 text-right font-mono">{fmtRp(data.totals.total_bac)}</td>
                    <td className="px-2 py-2 text-right font-mono">{fmtRp(data.totals.total_pv)}</td>
                    <td className="px-2 py-2 text-right font-mono">{fmtRp(data.totals.total_ev)}</td>
                    <td className="px-2 py-2 text-right font-mono">{fmtRp(data.totals.total_ac)}</td>
                    <td className={'px-2 py-2 text-right font-mono ' + (data.totals.total_sv >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                      {fmtRp(data.totals.total_sv)}
                    </td>
                    <td className={'px-2 py-2 text-right font-mono ' + (data.totals.total_cv >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                      {fmtRp(data.totals.total_cv)}
                    </td>
                    <td className={'px-2 py-2 text-right font-mono ' + spiColor(data.totals.portfolio_spi)}>
                      {fmtIdx(data.totals.portfolio_spi)}
                    </td>
                    <td className={'px-2 py-2 text-right font-mono ' + spiColor(data.totals.portfolio_cpi)}>
                      {fmtIdx(data.totals.portfolio_cpi)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">
                      {data.totals.portfolio_eac !== null ? fmtRp(data.totals.portfolio_eac) : '--'}
                    </td>
                    <td className={'px-2 py-2 text-right font-mono ' + ((data.totals.portfolio_vac || 0) >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                      {data.totals.portfolio_vac !== null ? fmtRp(data.totals.portfolio_vac) : '--'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium text-foreground">Cara pakai halaman ini</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>Halaman ini untuk <strong>Direksi / Manajemen Portofolio</strong> melihat performa keseluruhan.</li>
                  <li>Angka SPI/CPI konsolidasi adalah <strong>weighted by BAC</strong> -- bukan rata-rata sederhana.</li>
                  <li><strong>Portfolio EAC</strong> = sum of project EAC. <strong>VAC</strong> = BAC - EAC (positif = di bawah budget).</li>
                  <li><strong>Kontrak Profitabilitas</strong> = VAC/BAC, proyeksi margin korporat.</li>
                  <li>Untuk audit kontrak, klik nama proyek &rarr; unduh IPMR Format 1-5 <strong>per proyek</strong>.</li>
                  <li>Top Risk menampilkan 5 proyek dengan SV negatif terbesar + health critical/behind.</li>
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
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
