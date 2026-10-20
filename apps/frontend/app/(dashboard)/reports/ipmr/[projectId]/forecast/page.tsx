export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { buildExecutiveForecastData } from '@/lib/ipmr/build-executive-forecast';
import { PageHeader } from '@/components/shared/page-header';
import { ForecastExportButtons } from '@/components/reports/ForecastExportButtons';
import { humanizeIndexReason } from '@/lib/ipmr/format-utils';

export default async function IpmrForecastPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  const currentProject = await getCurrentProject();
  if (currentProject && currentProject.id !== projectId) {
    redirect('/reports/ipmr/' + currentProject.id + '/forecast');
  }

  const data = await buildExecutiveForecastData(projectId);
  if (!data) notFound();

  const cur = data.current;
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

  const vacPositive = cur.vac_primary !== null && cur.vac_primary >= 0;
  const eacOver = cur.eac_primary !== null && cur.bac > 0 && cur.eac_primary > cur.bac;
  const spiCritical = cur.spi_valid && cur.spi !== null && (cur.spi as number) < 0.85;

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
            title="Format 5 -- Executive Forecasting Summary"
            description={data.project.name + ' - [' + data.project.code + '] - Periode ' + data.meta.period_label}
          />
          <div className="shrink-0">
            <ForecastExportButtons data={data} />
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
            Metode EAC primary: {cur.eac_primary_method} - Data quality: {data.meta.data_quality}
          </p>
        </div>
      </div>

      {spiCritical && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Peringatan Jadwal Berat (SPI = {fmtIdx(cur.spi)})</p>
            <p className="mt-0.5">
              Proyek mengalami keterlambatan signifikan. TCPI(BAC) = {fmtIdx(cur.tcpi_bac)} hanya merefleksikan sisi biaya.
              Lihat <strong>TCPI Schedule-Adjusted</strong> di bawah untuk melihat tekanan jadwal terhadap target efisiensi.
            </p>
          </div>
        </div>
      )}

      {eacOver && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Proyeksi Over Budget</p>
            <p className="mt-0.5">
              EAC ({fmtRp(cur.eac_primary)}) melebihi BAC ({fmtRp(cur.bac)}) sebesar{' '}
              <strong>{fmtRp(cur.eac_primary !== null ? cur.eac_primary - cur.bac : null)}</strong>.
              VAC = {fmtRp(cur.vac_primary)}.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="BAC" value={fmtRp(cur.bac)} sub="Budget at Completion" />
        <Stat
          label="EAC"
          value={fmtRp(cur.eac_primary)}
          sub={'Estimate at Completion (' + cur.eac_primary_method + ')'}
          valueColor={eacOver ? 'text-red-600' : 'text-emerald-600'}
        />
        <Stat label="ETC" value={fmtRp(cur.etc_primary)} sub="Estimate to Complete" />
        <Stat
          label="VAC"
          value={fmtRp(cur.vac_primary)}
          sub={vacPositive ? 'Under budget' : 'Over budget'}
          valueColor={vacPositive ? 'text-emerald-600' : 'text-red-600'}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        <Stat
          label="CPI"
          value={fmtIdx(cur.cpi)}
          sub={cur.cpi_valid ? 'Cost Perf. Index' : humanizeIndexReason(cur.cpi_reason)}
          valueColor={!cur.cpi_valid ? 'text-muted-foreground' : ((cur.cpi as number) >= 0.95 && (cur.cpi as number) <= 1.05 ? 'text-emerald-600' : 'text-amber-600')}
        />
        <Stat
          label="SPI"
          value={fmtIdx(cur.spi)}
          sub={cur.spi_valid ? 'Schedule Perf. Index' : humanizeIndexReason(cur.spi_reason)}
          valueColor={!cur.spi_valid ? 'text-muted-foreground' : ((cur.spi as number) >= 0.95 ? 'text-emerald-600' : 'text-red-600')}
        />
        <Stat label="TCPI (BAC)" value={fmtIdx(cur.tcpi_bac)} sub="To-complete perf. index" />
        <Stat label="TCPI (EAC)" value={fmtIdx(cur.tcpi_eac)} sub="TCPI terhadap EAC" />
        <Stat
          label="TCPI (Sched. Adj.)"
          value={fmtIdx(cur.tcpi_schedule_adjusted)}
          sub="Adjust. schedule pressure"
          valueColor={cur.tcpi_schedule_adjusted !== null && cur.tcpi_schedule_adjusted > 1.10 ? 'text-red-600' : 'text-amber-600'}
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="border-b bg-gray-50 px-4 py-2">
          <h3 className="text-sm font-semibold">EAC Variants (PMI / ANSI-EIA-748)</h3>
          <p className="text-[10px] text-muted-foreground">
            Tiga metode forecasting sesuai standar. EAC primary yang dipakai di report = <strong>{cur.eac_primary_method}</strong>.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
              <tr>
                <th className="px-2 py-2 text-left font-semibold">Metode</th>
                <th className="px-2 py-2 text-left font-semibold">Formula</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">EAC</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">ETC</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">VAC</th>
              </tr>
            </thead>
            <tbody>
              {data.variants.map((v, i) => (
                <tr key={v.method + '-' + i} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-2 py-2 font-medium">{v.label}</td>
                  <td className="px-2 py-2 font-mono text-[10px] text-muted-foreground">{v.formula}</td>
                  <td className={'px-2 py-2 text-right font-mono ' + (v.vac !== null && v.vac < 0 ? 'text-red-600' : '')}>{fmtRp(v.eac)}</td>
                  <td className="px-2 py-2 text-right font-mono">{fmtRp(v.etc)}</td>
                  <td className={'px-2 py-2 text-right font-mono ' + (v.vac !== null && v.vac >= 0 ? 'text-emerald-600' : 'text-red-600')}>{fmtRp(v.vac)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="border-b bg-gray-50 px-4 py-2">
          <h3 className="text-sm font-semibold">Proyeksi 6 Bulan ke Depan</h3>
          <p className="text-[10px] text-muted-foreground">
            Actual (dari snapshot) + Forecast (SPI/CPI-based burn rate). Baris berwarna hijau = actual, kuning = forecast.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
              <tr>
                <th className="w-24 px-2 py-2 text-left font-semibold">Bulan</th>
                <th className="w-20 px-2 py-2 text-center font-semibold">Status</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">Plan EV</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">Plan AC</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">Forecast EV</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">Forecast AC</th>
              </tr>
            </thead>
            <tbody>
              {data.projections.map((p, i) => (
                <tr key={p.month_key + '-' + i} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-2 py-1.5 font-mono">{p.month_label}</td>
                  <td className={'px-2 py-1.5 text-center ' + (p.is_actual ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold')}>
                    {p.is_actual ? 'Actual' : 'Forecast'}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRp(p.planned_cum_ev)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRp(p.planned_cum_ac)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmtRp(p.actual_or_forecast_cum_ev)}</td>
                  <td className={'px-2 py-1.5 text-right font-mono ' + (p.actual_or_forecast_cum_ac > p.actual_or_forecast_cum_ev ? 'text-red-600' : 'text-emerald-600')}>
                    {fmtRp(p.actual_or_forecast_cum_ac)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">Cara baca laporan ini</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong>EAC</strong> (Estimate at Completion) = proyeksi total biaya akhir proyek.</li>
          <li><strong>ETC</strong> (Estimate to Complete) = perkiraan biaya untuk menyelesaikan sisa pekerjaan.</li>
          <li><strong>VAC</strong> (Variance at Completion) = BAC - EAC. Positif = di bawah budget, negatif = over budget.</li>
          <li><strong>TCPI (BAC)</strong> = efisiensi biaya agar selesai sesuai BAC. Murni sisi biaya, TIDAK memperhitungkan jadwal.</li>
          <li><strong>TCPI (EAC)</strong> = efisiensi terhadap proyeksi EAC. Lebih realistis ketika CPI sudah terdegradasi.</li>
          <li><strong>TCPI (Schedule-Adjusted)</strong> = efisiensi biaya yang harus dicapai untuk mengejar jadwal: (BAC-EV)/((BAC-AC) x SPI).<ul className="mt-1 ml-4 list-circle space-y-0.5 text-[11px]"><li><strong>Mengapa bisa &gt; 1.0?</strong> Penyebut mengandung SPI. Ketika jadwal sangat mundur (SPI kecil), penyebut mengecil sehingga TCPI melonjak.</li><li><strong>Contoh:</strong> SPI = 0.13 artinya setiap Rp 1 yang dibelanjakan hanya menghasilkan 13% nilai yang direncanakan. Tim harus bekerja ~7-8 kali lebih efisien untuk mengejar target awal.</li><li><strong>Implikasi:</strong> TCPI Sched-Adj &gt; 1.5 biasanya jadi sinyal bahwa target awal tidak lagi achievable tanpa re-baseline / tambah sumber daya.</li></ul></li>
          <li>Metode <strong>BAC/CPI</strong> (typical) = asumsi variance biaya berlanjut. Ini default.</li>
          <li>Metode <strong>AC+(BAC-EV)</strong> (atypical) = asumsi variance satu kali, sisa dikerjakan sesuai budget.</li>
          <li>Metode <strong>composite</strong> = asumsi variance biaya &amp; jadwal keduanya berlanjut (paling konservatif).</li>
          <li className="text-amber-700"><strong>Catatan penting:</strong> TCPI(BAC) &lt; 1.0 BUKAN berarti proyek santai. Wajib cross-check dengan SPI dan TCPI Schedule-Adjusted.</li>
        </ul>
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