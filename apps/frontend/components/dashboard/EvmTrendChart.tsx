'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import { AlertCircle, Info } from 'lucide-react';
import type { EvmTrendData } from '@/app/actions/dashboard';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

interface EvmTrendChartProps {
  data: EvmTrendData;
}

// Tight Y-range: hanya sedikit padding di atas/bawah data valid
function computeTightRange(series: (number | null)[][]): { min: number; max: number } {
  const valid: number[] = [];
  series.forEach((arr) => arr.forEach((v) => { if (v !== null && !isNaN(v)) valid.push(v); }));
  if (valid.length === 0) return { min: 0.8, max: 1.2 };
  const lo = Math.min(...valid);
  const hi = Math.max(...valid);
  // Padding 5% dari rentang, minimum 0.02
  const pad = Math.max(0.02, (hi - lo) * 0.05);
  return {
    min: Math.max(0, Math.round((lo - pad) * 100) / 100),
    max: Math.round((hi + pad) * 100) / 100,
  };
}

// Plugin: label nilai tepat di sebelah titik terakhir setiap garis
const lastValueLabelPlugin = {
  id: 'lastValueLabel',
  afterDatasetsDraw: (chart: any) => {
    const ctx = chart.ctx;
    chart.data.datasets.forEach((ds: any, dsIdx: number) => {
      const meta = chart.getDatasetMeta(dsIdx);
      if (!meta || !meta.data || meta.data.length === 0) return;
      const lastIdx = ds.data.length - 1;
      const raw = ds.data[lastIdx];
      if (raw === null || raw === undefined) return;
      const pt = meta.data[lastIdx];
      if (!pt) return;
      ctx.save();
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = ds.borderColor || '#000';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const label = Number(raw).toFixed(3);
      ctx.fillText(label, pt.x + 6, pt.y);
      ctx.restore();
    });
  },
};

export function EvmTrendChart({ data }: EvmTrendChartProps) {
  const showSpi = data?.spi_valid || false;
  const showCpi = data?.cpi_valid || false;

  const datasets: any[] = [];

  if (showSpi) {
    datasets.push({
      label: 'SPI',
      data: data?.spi || [],
      borderColor: 'rgb(59, 130, 246)',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      borderWidth: 2,
      pointRadius: 3,
      pointHoverRadius: 5,
      tension: 0.3,
      fill: false,
      spanGaps: false,
    });
  }

  if (showCpi) {
    datasets.push({
      label: 'CPI',
      data: data?.cpi || [],
      borderColor: 'rgb(245, 158, 11)',
      backgroundColor: 'rgba(245, 158, 11, 0.1)',
      borderWidth: 2,
      pointRadius: 3,
      pointHoverRadius: 5,
      tension: 0.3,
      fill: false,
      spanGaps: false,
    });
  }

  if (datasets.length === 0) {
    datasets.push({
      label: 'baseline',
      data: data.labels.map(() => 1),
      borderColor: 'rgba(148, 163, 184, 0.6)',
      backgroundColor: 'rgba(148, 163, 184, 0.05)',
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      tension: 0,
      fill: false,
    });
  }

  const yRange = computeTightRange([data?.spi || [], data?.cpi || []]);

  const chartData: ChartData<'line'> = {
    labels: data.labels,
    datasets,
  };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    layout: { padding: { right: 40 } },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: datasets.length > 1 || showSpi || showCpi,
        position: 'top',
        align: 'end',
        labels: { boxWidth: 10, boxHeight: 10, font: { size: 10 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = ctx.raw;
            if (v === null || v === undefined) return ctx.dataset.label + ': â€”';
            return ctx.dataset.label + ': ' + Number(v).toFixed(3);
          },
        },
      },
    },
    scales: {
      y: {
        min: yRange.min,
        max: yRange.max,
        ticks: {
          font: { size: 10 },
          callback: (v) => Number(v).toFixed(2),
          maxTicksLimit: 6,
        },
        grid: { color: 'rgba(0,0,0,0.05)' },
      },
      x: {
        ticks: { font: { size: 10 } },
        grid: { display: false },
      },
    },
  };

  return (
    <div className="space-y-2">
      <div className="h-44">
        <Line data={chartData} options={options} plugins={[pmGlowPlugin, lastValueLabelPlugin]} />
      </div>

      {!showSpi && (
        <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" />
          <div className="text-slate-900">
            <div className="font-medium">SPI belum bermakna</div>
            <div className="text-slate-700">
              {spiReasonLabel(data.spi_reason, data.pv_ratio)}
            </div>
          </div>
        </div>
      )}

      {!showCpi && (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-[11px]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <div className="text-amber-900">
            <div className="font-medium">CPI belum dapat dihitung</div>
            <div className="text-amber-700">
              {cpiReasonLabel(data.cpi_reason, data.ac_ratio)}
            </div>
          </div>
        </div>
      )}

      {data.contradiction === 'late_but_efficient' && (
        <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-[11px]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          <div className="text-red-900">
            <div className="font-medium">Data belum konsisten (periksa input)</div>
            <div className="text-red-700">
              SPI menunjukkan keterlambatan berat, tetapi CPI menunjukkan efisiensi
              luar biasa. Menurut PMI, kombinasi ini biasanya berarti{' '}
              <span className="font-medium">actual cost belum lengkap</span>{' '}
              (labor/overhead belum diinput) atau{' '}
              <span className="font-medium">progress fisik over-claimed</span>.
              Lengkapi data biaya &amp; verifikasi progress untuk analisa akurat.
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t pt-2 text-xs">
        <div>
          <span className="text-muted-foreground">SPI </span>
          {showSpi && data.current_spi !== null ? (
            <span className={'font-semibold ' + spiColor(data.current_spi)}>
              {data.current_spi.toFixed(3)}
            </span>
          ) : (
            <span className="font-semibold text-muted-foreground">â€”</span>
          )}
        </div>
        <div>
          <span className="text-muted-foreground">CPI </span>
          {showCpi && data.current_cpi !== null ? (
            <span
              className={'font-semibold ' + spiColor(data.current_cpi)}
              title={data.cpi_reason === 'outlier' ? 'Nilai di luar rentang wajar (>1.5)' : 'Cost Performance Index'}
            >
              {data.current_cpi.toFixed(3)}
              {data.cpi_reason === 'outlier' && (
                <AlertCircle className="ml-1 inline h-3 w-3 text-amber-500" />
              )}
            </span>
          ) : (
            <span className="font-semibold text-muted-foreground">â€”</span>
          )}
        </div>
        <QualityBadge data={data} />
      </div>
    </div>
  );
}

function QualityBadge({ data }: { data: EvmTrendData }) {
  if (data.source === 'estimate') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] italic text-muted-foreground">
        <Info className="h-3 w-3" />
        estimasi sementara
      </span>
    );
  }
  if (data.data_quality === 'ok') {
    return <span className="text-[10px] text-emerald-600">data lengkap</span>;
  }
  if (data.data_quality === 'partial') {
    return <span className="text-[10px] text-amber-600">data parsial</span>;
  }
  return <span className="text-[10px] text-muted-foreground">data belum lengkap</span>;
}

function cpiReasonLabel(reason: string | null, acRatio: number): string {
  const pct = (acRatio * 100).toFixed(1);
  switch (reason) {
    case 'no_actual_cost':
      return 'Actual cost belum diinput. Isi biaya realisasi di Task Sheet.';
    case 'no_earned_value':
      return 'Belum ada progress pekerjaan. Update progress % task terlebih dahulu.';
    case 'insufficient_actual_cost':
      return 'Actual cost baru ' + pct + '% dari nilai progress. Minimal 20% agar CPI akurat.';
    default:
      return 'Belum cukup data untuk menghitung CPI.';
  }
}

function spiReasonLabel(reason: string | null, pvRatio: number): string {
  const pct = (pvRatio * 100).toFixed(1);
  switch (reason) {
    case 'no_planned_value':
      return 'Belum ada planned value. Pastikan task punya start & finish date.';
    case 'early_stage':
      return 'Proyek masih tahap awal (PV baru ' + pct + '% dari BAC). SPI baru bermakna setelah minimal 5%.';
    case 'no_budget':
      return 'Belum ada anggaran task terdaftar.';
    default:
      return 'Belum cukup data untuk menghitung SPI.';
  }
}

function spiColor(v: number): string {
  if (v >= 0.95 && v <= 1.05) return 'text-emerald-600';
  if (v >= 0.85) return 'text-amber-600';
  return 'text-red-600';
}
