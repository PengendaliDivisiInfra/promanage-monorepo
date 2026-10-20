export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import Link from 'next/link';
import { Droplet, ShieldAlert, Info, ArrowLeft, AlertTriangle, TrendingUp, TrendingDown, Lightbulb , Building2 } from 'lucide-react';
import { getVisibleProjects, userIsSuperAdmin } from '@/lib/projects/queries';
import { buildPortfolioLiquidity } from '@/lib/ipmr/build-portfolio-liquidity';
import { PageHeader } from '@/components/shared/page-header';
import { LiquidityCashflowChart } from '@/components/reports/LiquidityCashflowChart';
import { LiquidityProjectFilter } from '@/components/reports/LiquidityProjectFilter';

export default async function PortfolioLiquidityPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const sp = await searchParams;
  const selectedProjectId = sp?.project?.trim() || null;

  const projects = await getVisibleProjects();
  const isSuperAdmin = await userIsSuperAdmin();

  // Validasi: project harus ada di list visible projects
  const validProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId)
    : null;
  const activeProjectId = validProject ? validProject.id : null;

  // Filter projectIds: kalau ada selected, hanya 1; kalau tidak, semua
  const projectIds = activeProjectId
    ? [activeProjectId]
    : projects.map((p) => p.id);

  const data = await buildPortfolioLiquidity(projectIds);

  const fmtRp = (n: number) =>
    'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtRpShort = (n: number) => {
    const abs = Math.abs(n);
    if (abs >= 1e9) return 'Rp ' + (n / 1e9).toFixed(2) + 'M';
    if (abs >= 1e6) return 'Rp ' + (n / 1e6).toFixed(1) + 'jt';
    if (abs >= 1e3) return 'Rp ' + (n / 1e3).toFixed(0) + 'rb';
    return 'Rp ' + Math.round(n);
  };

  const spiColor = (spi: number | null) => {
    if (spi === null) return 'text-muted-foreground';
    if (spi >= 1.0) return 'text-emerald-600';
    if (spi >= 0.9) return 'text-amber-600';
    return 'text-red-600';
  };

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <Link
          href="/reports/portfolio"
          className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> Kembali ke Portfolio Report
        </Link>
        <PageHeader
          title="Portfolio Liquidity Calendar"
          description={
            (activeProjectId && validProject
              ? 'Proyek: ' + validProject.name + ' - Cash Flow Forward (SPI-aware) - '
              : 'Konsolidasi ' + projects.length + ' proyek - Cash Flow Forward (SPI-aware) - '
            ) + (data?.period_label || '')
          }
          icon={Droplet}
        />
      </div>

            {/* Project Filter Dropdown */}
      <div className="rounded-lg border bg-card p-3">
        <LiquidityProjectFilter
          projects={projects.map((p) => ({ id: p.id, name: p.name, code: p.code || '-' }))}
          currentProjectId={activeProjectId}
          isSuperAdmin={isSuperAdmin}
        />
      </div>

      <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 text-xs">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-bold text-amber-900">PORTFOLIO VIEW - NOT AN OFFICIAL IPMR</p>
            <p className="mt-1 text-amber-800">
              Estimasi cash flow konsolidasi dengan <strong>SPI-conditioning</strong> (proyek telat = outflow di-shift).
              Untuk audit per kontrak tetap acuan IPMR per proyek.
            </p>
            {data && (
              <p className="mt-1 text-[10px] text-amber-700">
                <strong>SPI Policy:</strong> {data.spi_policy.formula}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Info Panel: Catatan Asumsi Model */}
      <div className="rounded-lg border-l-4 border-l-blue-500 border border-blue-200 bg-blue-50/60 p-4 text-xs">
        <div className="flex items-start gap-3">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <div>
            <p className="text-sm font-bold text-blue-900">
              Catatan Asumsi Model Proyeksi (Early Warning System)
            </p>
            <ul className="mt-2 space-y-2 text-blue-900">
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <div>
                  <strong>Proyeksi Inflow:</strong> Menggunakan pendekatan distribusi linear nilai kontrak.
                  Realisasi penerimaan kas tetap mengikuti termin berita acara progres lapangan
                  (<em>Progress Billing</em>).
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <div>
                  <strong>Proyeksi Outflow:</strong> Menggunakan metode perataan beban biaya tugas
                  (<em>Task Cost Smoothing</em>). Realisasi pengeluaran kas di lapangan dapat bervariasi
                  tergantung metode pengadaan (seperti pembelian material <em>bulk</em> di awal).
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <div>
                  <strong>Fungsi Utama:</strong> Dashboard ini dirancang murni sebagai <strong>Alat
                  Peringatan Dini Penjadwalan Kas</strong> untuk mendeteksi potensi bulan yang membutuhkan
                  suntikan dana (<em>Cash Injection</em>). Keputusan keuangan final wajib mengacu pada
                  <strong>Cash Flow Statement</strong> aktual dari Departemen Keuangan perusahaan.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
      {/* Banner Mode Isolasi Proyek */}
      {activeProjectId && validProject && (
        <div className="rounded-lg border border-blue-300 bg-blue-50 p-3 text-xs">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <div>
              <p className="font-medium text-blue-900">
                Mode Isolasi Proyek: {validProject.name} [{validProject.code || '-'}]
              </p>
              <p className="mt-0.5 text-blue-800">
                Grafik dan tabel di bawah menampilkan <strong>simulasi kas khusus 1 proyek ini saja</strong>.
                Untuk melihat konsolidasi portofolio, pilih <strong>"Semua Proyek (Konsolidasi)"</strong> di dropdown filter atas.
              </p>
            </div>
          </div>
        </div>
      )}
      {!data || data.months.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-12 text-center">
          <Droplet className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Belum ada data jadwal + biaya task</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Pastikan task sudah punya start_date + finish_date + cost.
          </p>
        </div>
      ) : (
        <>
          {/* Totals */}
          <div className="grid gap-3 md:grid-cols-4">
            <Stat
              label="Total Inflow"
              value={fmtRp(data.totals.total_inflow)}
              sub="Termijn dari owner"
              valueColor="text-emerald-600"
            />
            <Stat
              label="Total Outflow (Forecast)"
              value={fmtRp(data.totals.total_forecast)}
              sub="SPI-shifted"
              valueColor="text-blue-600"
            />
            <Stat
              label="Net Position"
              value={fmtRp(data.totals.net_position)}
              sub={data.totals.net_position >= 0 ? 'Surplus' : 'Defisit'}
              valueColor={data.totals.net_position >= 0 ? 'text-emerald-600' : 'text-red-600'}
            />
            <Stat
              label="Proyek Telat (shifted)"
              value={data.totals.shifted_project_count + '/' + data.projects.length}
              sub="SPI < 1.0"
              valueColor={data.totals.shifted_project_count > 0 ? 'text-amber-600' : 'text-emerald-600'}
            />
          </div>

          {/* Chart */}
          <div className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <h3 className="text-sm font-semibold">Cash Flow Forward (Inflow vs Outflow)</h3>
              <span className="ml-auto text-[10px] text-muted-foreground">
                Inflow (hijau) - Outflow SPI-shifted (biru) - Actual (oranye) - Net (ungu)
              </span>
            </div>
            <LiquidityCashflowChart data={data} />
          </div>

          {/* Warning project shifted */}
          {data.totals.shifted_project_count > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-medium text-amber-900">
                    {data.totals.shifted_project_count} proyek mengalami delay (SPI &lt; 1.0) - outflow di-shift
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    Proyek dengan keterlambatan jadwal diproyeksikan menggeser pengeluaran kas ke bulan-bulan berikutnya.
                    Lihat detail per proyek di tabel di bawah.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Monthly table */}
          <div className="overflow-hidden rounded-lg border bg-white">
            <div className="border-b bg-gray-50 px-4 py-2">
              <h3 className="text-sm font-semibold">Cash Flow Bulanan</h3>
              <p className="text-[10px] text-muted-foreground">
                {data.months.length} bulan - inflow (termijn) vs outflow (SPI-shifted) + net
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Bulan</th>
                    <th className="w-16 px-2 py-2 text-center font-semibold">Status</th>
                    <th className="w-28 px-3 py-2 text-right font-semibold text-emerald-700">Inflow</th>
                    <th className="w-28 px-3 py-2 text-right font-semibold text-blue-700">Outflow Fcst</th>
                    <th className="w-28 px-3 py-2 text-right font-semibold text-amber-700">Actual</th>
                    <th className="w-28 px-3 py-2 text-right font-semibold text-purple-700">Net</th>
                    <th className="w-32 px-3 py-2 text-right font-semibold">Cum. Net</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months.map((m) => {
                    const isPeak = m.month_key === data.totals.peak_month_key;
                    const netPositive = m.net_cash_flow >= 0;
                    return (
                      <tr
                        key={m.month_key}
                        className={
                          'border-b last:border-0 ' +
                          (m.is_current ? 'bg-blue-50/40 ' : '') +
                          (isPeak ? 'ring-1 ring-inset ring-red-200 ' : '')
                        }
                      >
                        <td className="px-3 py-2 font-mono font-medium">
                          {m.month_label}
                          {m.is_current && (
                            <span className="ml-2 inline-flex rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">
                              NOW
                            </span>
                          )}
                          {isPeak && !m.is_current && (
                            <span className="ml-2 inline-flex rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold text-red-700">
                              PEAK
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {m.is_past ? (
                            <span className="text-[10px] text-muted-foreground">Past</span>
                          ) : m.is_current ? (
                            <span className="text-[10px] font-medium text-blue-700">Current</span>
                          ) : (
                            <span className="text-[10px] text-amber-600">Future</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-700">
                          {m.inflow_termijn > 0 ? fmtRp(m.inflow_termijn) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-blue-700">
                          {m.forecast_cash_out > 0 ? fmtRp(m.forecast_cash_out) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-amber-700">
                          {m.actual_cash_out > 0 ? fmtRp(m.actual_cash_out) : '-'}
                        </td>
                        <td className={'px-3 py-2 text-right font-mono font-semibold ' + (netPositive ? 'text-emerald-600' : 'text-red-600')}>
                          {netPositive ? '+' : ''}{fmtRp(m.net_cash_flow)}
                        </td>
                        <td className={'px-3 py-2 text-right font-mono ' + (m.cumulative_net >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                          {m.cumulative_net >= 0 ? '+' : ''}{fmtRp(m.cumulative_net)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t-2 border-slate-300 bg-slate-100 font-semibold">
                    <td colSpan={2} className="px-3 py-2 text-right">TOTAL</td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-700">{fmtRp(data.totals.total_inflow)}</td>
                    <td className="px-3 py-2 text-right font-mono text-blue-700">{fmtRp(data.totals.total_forecast)}</td>
                    <td className="px-3 py-2 text-right font-mono text-amber-700">{fmtRp(data.totals.total_actual)}</td>
                    <td className={'px-3 py-2 text-right font-mono ' + (data.totals.net_position >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                      {data.totals.net_position >= 0 ? '+' : ''}{fmtRp(data.totals.net_position)}
                    </td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Per-project breakdown dengan SPI + shift */}
          {data.projects.length > 0 && (
            <div className="overflow-hidden rounded-lg border bg-white">
              <div className="border-b bg-gray-50 px-4 py-2">
                <h3 className="text-sm font-semibold">Breakdown Per Proyek (SPI-aware)</h3>
                <p className="text-[10px] text-muted-foreground">
                  Proyek dengan SPI &lt; 1.0 di-shift ke bulan berikutnya sesuai tingkat keterlambatan
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Proyek</th>
                      <th className="w-20 px-2 py-2 text-right font-semibold">BAC</th>
                      <th className="w-16 px-2 py-2 text-right font-semibold">SPI</th>
                      <th className="w-16 px-2 py-2 text-center font-semibold">Shift</th>
                      <th className="w-28 px-2 py-2 text-right font-semibold">Contract</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.projects.map((p) => (
                      <tr key={p.project_id} className="border-b last:border-0 hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <Link href={'/reports/ipmr/' + p.project_id} className="font-medium text-blue-700 hover:underline">
                            {p.project_name}
                          </Link>
                          <div className="text-[10px] text-muted-foreground">[{p.project_code}]</div>
                        </td>
                        <td className="px-2 py-2 text-right font-mono">{fmtRp(p.bac)}</td>
                        <td className={'px-2 py-2 text-right font-mono font-semibold ' + spiColor(p.spi)}>
                          {p.spi !== null ? p.spi.toFixed(3) : '--'}
                        </td>
                        <td className="px-2 py-2 text-center">
                          {p.spi_shift_months === 0 ? (
                            <span className="inline-flex rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              On Track
                            </span>
                          ) : (
                            <span className="inline-flex rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                              +{p.spi_shift_months} bln
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right font-mono text-muted-foreground">
                          {p.contract_value ? fmtRp(p.contract_value) : '--'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium text-foreground">Cara baca halaman ini (Cash Flow Forward)</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li><strong>Inflow (Termijn)</strong> = proyeksi penerimaan dari owner (distribusi linear contract value).</li>
                  <li><strong>Outflow SPI-shifted</strong> = pengeluaran kas sesuai jadwal, <em>disesuaikan dengan tingkat keterlambatan</em>:
                    <ul className="mt-1 ml-4 list-circle text-[11px]">
                      <li>SPI &ge; 1.0 (On Track): sesuai jadwal asli</li>
                      <li>SPI 0.90 - 1.00 (Minor delay): shift <strong>1 bulan</strong></li>
                      <li>SPI 0.75 - 0.90 (Moderate): shift <strong>2 bulan</strong></li>
                      <li>SPI &lt; 0.75 (Severe): shift <strong>ceil((1-SPI) x 4)</strong> bulan, max 6</li>
                    </ul>
                  </li>
                  <li><strong>Net Cash Flow</strong> = Inflow - Outflow. Positif = surplus, negatif = butuh cash injection.</li>
                  <li><strong>PEAK</strong> = bulan dengan kebutuhan kas terbesar (setelah shift SPI).</li>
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
