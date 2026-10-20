'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import type { PortfolioTrendData } from '@/lib/ipmr/types-portfolio-trend';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

interface Props {
  data: PortfolioTrendData;
}

const lastValueLabelPlugin = {
  id: 'lastValueLabelPortfolio',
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

function computeTightRange(series: (number | null)[][]): { min: number; max: number } {
  const valid: number[] = [];
  series.forEach((arr) => arr.forEach((v) => { if (v !== null && !isNaN(v)) valid.push(v); }));
  if (valid.length === 0) return { min: 0.8, max: 1.2 };
  const lo = Math.min(...valid);
  const hi = Math.max(...valid);
  const pad = Math.max(0.02, (hi - lo) * 0.05);
  return {
    min: Math.max(0, Math.round((lo - pad) * 100) / 100),
    max: Math.round((hi + pad) * 100) / 100,
  };
}

function fmtRpShort(v: number): string {
  if (Math.abs(v) >= 1e9) return 'Rp ' + (v / 1e9).toFixed(1) + 'M';
  if (Math.abs(v) >= 1e6) return 'Rp ' + (v / 1e6).toFixed(0) + 'jt';
  if (Math.abs(v) >= 1e3) return 'Rp ' + (v / 1e3).toFixed(0) + 'rb';
  return 'Rp ' + Math.round(v);
}

export function PortfolioTrendChart({ data }: Props) {
  if (!data.has_data) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-muted-foreground">
        Belum ada data snapshot EVM historis. Buka Dashboard untuk trigger snapshot bulanan.
      </div>
    );
  }

  const labels = data.points.map((p) => p.month_label);
  const spiSeries = data.points.map((p) => p.spi);
  const cpiSeries = data.points.map((p) => p.cpi);

  const yRange = computeTightRange([spiSeries, cpiSeries]);

  const kpiChartData: ChartData<'line'> = {
    labels,
    datasets: [
      {
        label: 'SPI',
        data: spiSeries,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.3,
        fill: false,
        spanGaps: false,
      },
      {
        label: 'CPI',
        data: cpiSeries,
        borderColor: 'rgb(245, 158, 11)',
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.3,
        fill: false,
        spanGaps: false,
      },
    ],
  };

  const kpiOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    layout: { padding: { right: 40 } },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: true, position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10, font: { size: 10 } } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = ctx.raw;
            if (v === null || v === undefined) return ctx.dataset.label + ': --';
            return ctx.dataset.label + ': ' + Number(v).toFixed(3);
          },
        },
      },
    },
    scales: {
      y: {
        min: yRange.min,
        max: yRange.max,
        ticks: { font: { size: 10 }, callback: (v) => Number(v).toFixed(2), maxTicksLimit: 6 },
        grid: { color: 'rgba(0,0,0,0.05)' },
      },
      x: { ticks: { font: { size: 10 } }, grid: { display: false } },
    },
  };

  const evSeries = data.points.map((p) => p.ev);
  const pvSeries = data.points.map((p) => p.pv);
  const acSeries = data.points.map((p) => p.ac);

  const costChartData: ChartData<'bar'> = {
    labels,
    datasets: [
      {
        label: 'PV (Plan)',
        data: pvSeries,
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        borderColor: 'rgb(59, 130, 246)',
        borderWidth: 1,
      },
      {
        label: 'EV (Earned)',
        data: evSeries,
        backgroundColor: 'rgba(16, 185, 129, 0.7)',
        borderColor: 'rgb(16, 185, 129)',
        borderWidth: 1,
      },
      {
        label: 'AC (Actual)',
        data: acSeries,
        backgroundColor: 'rgba(245, 158, 11, 0.7)',
        borderColor: 'rgb(245, 158, 11)',
        borderWidth: 1,
      },
    ],
  };

  const costOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: true, position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10, font: { size: 10 } } },
      tooltip: {
        callbacks: {
          label: (ctx) => ctx.dataset.label + ': ' + fmtRpShort(Number(ctx.raw || 0)),
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { font: { size: 10 }, callback: (v) => fmtRpShort(Number(v)), maxTicksLimit: 6 },
        grid: { color: 'rgba(0,0,0,0.05)' },
      },
      x: { ticks: { font: { size: 10 } }, grid: { display: false } },
    },
  };

  const latest = data.points[data.points.length - 1];

  return (
    <div className="space-y-6">
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Portfolio SPI / CPI Trend ({data.points.length} bulan)
        </h4>
        <div className="h-48">
          <Line data={kpiChartData} options={kpiOptions} plugins={[pmGlowPlugin, lastValueLabelPlugin]} />
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Portfolio Cumulative EV / PV / AC
        </h4>
        <div className="h-44">
          <Bar data={costChartData} options={costOptions} />
        </div>
      </div>

      {latest && (
        <div className="flex flex-wrap gap-3 rounded border bg-slate-50 p-2 text-[11px]">
          <div>
            <span className="text-muted-foreground">Bulan terakhir: </span>
            <span className="font-medium">{latest.month_label}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Proyek: </span>
            <span className="font-medium">{latest.project_count}</span>
          </div>
          <div>
            <span className="text-muted-foreground">SPI: </span>
            <span className={'font-medium ' + (latest.spi !== null && latest.spi < 0.95 ? 'text-red-600' : 'text-emerald-600')}>
              {latest.spi !== null ? latest.spi.toFixed(3) : '--'}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">CPI: </span>
            <span className={'font-medium ' + (latest.cpi !== null && latest.cpi < 0.95 ? 'text-amber-600' : 'text-emerald-600')}>
              {latest.cpi !== null ? latest.cpi.toFixed(3) : '--'}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">VAC: </span>
            <span className={'font-medium ' + ((latest.vac || 0) >= 0 ? 'text-emerald-600' : 'text-red-600')}>
              {latest.vac !== null ? fmtRpShort(latest.vac) : '--'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}