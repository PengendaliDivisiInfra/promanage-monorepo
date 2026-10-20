'use client';

import { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Title, Tooltip, Legend, Filler,
} from 'chart.js';
import type { ProgressSnapshot } from '@/lib/tracking/types';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement,
  Title, Tooltip, Legend, Filler);

type Props = {
  history: ProgressSnapshot[];
  taskName?: string;
};

export function TrackingChart({ history, taskName }: Props) {
  const { labels, values } = useMemo(() => {
    const sorted = [...history].sort(
      (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
    );
    return {
      labels: sorted.map((h) =>
        new Date(h.recorded_at).toLocaleDateString('id-ID', {
          day: '2-digit', month: 'short',
        })
      ),
      values: sorted.map((h) => Number(h.progress_pct)),
    };
  }, [history]);

  const data = {
    labels,
    datasets: [
      {
        label: taskName ? 'Progress - ' + taskName : 'Progress (%)',
        data: values,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        fill: true,
        tension: 0.3,
        pointRadius: 3,
      },
    ],
  };

  if (!history.length) {
    return (
      <div className="rounded border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada riwayat progress.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <Line
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100, ticks: { stepSize: 25 } },
          },
          plugins: { legend: { display: true, position: 'top' } },
        }} plugins={[pmGlowPlugin]}
      />
    </div>
  );
}
