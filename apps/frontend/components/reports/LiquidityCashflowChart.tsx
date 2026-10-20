'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import type { PortfolioLiquidityData } from '@/lib/ipmr/types-portfolio-liquidity';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend);

interface Props {
  data: PortfolioLiquidityData;
}

function fmtRpShort(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1e9) return 'Rp ' + (v / 1e9).toFixed(2) + 'M';
  if (abs >= 1e6) return 'Rp ' + (v / 1e6).toFixed(1) + 'jt';
  if (abs >= 1e3) return 'Rp ' + (v / 1e3).toFixed(0) + 'rb';
  return 'Rp ' + Math.round(v);
}

export function LiquidityCashflowChart({ data }: Props) {
  if (!data.months || data.months.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-muted-foreground">
        Belum ada data jadwal + biaya.
      </div>
    );
  }

  const labels = data.months.map((m) => m.month_label);
  const inflowSeries = data.months.map((m) => m.inflow_termijn);
  const outflowForecastSeries = data.months.map((m) => m.forecast_cash_out);
  const actualSeries = data.months.map((m) => (m.is_past ? m.actual_cash_out : 0));
  const netSeries = data.months.map((m) => m.net_cash_flow);

  // Mixed chart (bar + line) -- pakai any untuk bypass chart.js generic strictness
  const chartData: any = {
    labels,
    datasets: [
      {
        type: 'bar' as const,
        label: 'Inflow (Termijn)',
        data: inflowSeries,
        backgroundColor: 'rgba(16, 185, 129, 0.75)',
        borderColor: 'rgb(16, 185, 129)',
        borderWidth: 1,
        order: 2,
      },
      {
        type: 'bar' as const,
        label: 'Outflow Forecast (SPI-shifted)',
        data: outflowForecastSeries,
        backgroundColor: 'rgba(59, 130, 246, 0.75)',
        borderColor: 'rgb(59, 130, 246)',
        borderWidth: 1,
        order: 2,
      },
      {
        type: 'bar' as const,
        label: 'Actual Outflow',
        data: actualSeries,
        backgroundColor: 'rgba(245, 158, 11, 0.75)',
        borderColor: 'rgb(245, 158, 11)',
        borderWidth: 1,
        order: 3,
      },
      {
        type: 'line' as const,
        label: 'Net Cash Flow',
        data: netSeries,
        borderColor: 'rgb(168, 85, 247)',
        backgroundColor: 'rgba(168, 85, 247, 0.1)',
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.3,
        fill: false,
        order: 1,
      },
    ],
  };

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: { boxWidth: 10, boxHeight: 10, font: { size: 10 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => {
            const v = Number(ctx.raw || 0);
            return ctx.dataset.label + ': ' + fmtRpShort(v);
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          font: { size: 10 },
          callback: (v: any) => fmtRpShort(Number(v)),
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
    <div className="h-72">
      <Chart type="bar" data={chartData} options={options} />
    </div>
  );
}