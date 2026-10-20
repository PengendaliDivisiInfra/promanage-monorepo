'use client';

import { Line } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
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
} from 'chart.js';
import type { DailySeries } from '@/lib/tracking/daily-metrics-utils';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

type Props = { series: DailySeries };

function shortDate(iso: string) {
  return iso.slice(5);
}

export function DailyTrendChart({ series }: Props) {
  if (series.dates.length === 0) {
    return (
      <div className="rounded border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada data target. Klik Hitung Target di atas.
      </div>
    );
  }

  const targetData = {
    labels: series.dates.map(shortDate),
    datasets: [
      {
        label: 'Target',
        data: series.target,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 2,
        fill: false,
      },
      {
        label: 'Aktual',
        data: series.actual,
        borderColor: 'rgb(139, 92, 246)',
        backgroundColor: 'rgba(139, 92, 246, 0.15)',
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 3,
        fill: true,
      },
    ],
  };

  const varianceData = {
    labels: series.dates.map(shortDate),
    datasets: [
      {
        label: 'Daily Variance (Aktual - Target)',
        data: series.variance,
        borderColor: series.variance.map((v) => (v >= 0 ? 'rgb(16, 185, 129)' : 'rgb(239, 68, 68)')),
        backgroundColor: 'rgba(0,0,0,0)',
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 3,
        pointBackgroundColor: series.variance.map((v) =>
          v >= 0 ? 'rgb(16, 185, 129)' : 'rgb(239, 68, 68)',
        ),
      },
    ],
  };

  const commonOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: 'index' as const },
    plugins: {
      legend: { display: true, position: 'top' as const },
      tooltip: { position: 'nearest' as const },
    },
    scales: {
      x: { ticks: { font: { size: 10 } } },
      y: { beginAtZero: true, ticks: { font: { size: 10 } } },
    },
  };

  return (
    <div className="space-y-4">
      <div className="border rounded-lg bg-white p-3">
        <div className="text-xs font-semibold text-gray-700 mb-2">
          Target vs Aktual Harian
        </div>
        <div className="h-64 w-full">
          <Line data={targetData} options={commonOptions} plugins={[pmGlowPlugin]} />
        </div>
      </div>

      <div className="border rounded-lg bg-white p-3">
        <div className="text-xs font-semibold text-gray-700 mb-2">
          Daily Variance (positif = melebihi target)
        </div>
        <div className="h-48 w-full">
          <Line data={varianceData} options={{ ...commonOptions, plugins: { ...commonOptions.plugins, legend: { display: false } } }} plugins={[pmGlowPlugin]} />
        </div>
      </div>
    </div>
  );
}