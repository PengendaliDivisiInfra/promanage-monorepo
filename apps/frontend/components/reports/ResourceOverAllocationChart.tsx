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
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import type { PortfolioResourceData } from '@/lib/ipmr/types-portfolio-resources';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend);

interface Props {
  data: PortfolioResourceData;
}

const PROJECT_COLORS = [
  'rgba(59, 130, 246, 0.85)',   // blue
  'rgba(16, 185, 129, 0.85)',   // emerald
  'rgba(245, 158, 11, 0.85)',   // amber
  'rgba(139, 92, 246, 0.85)',   // violet
  'rgba(236, 72, 153, 0.85)',   // pink
  'rgba(14, 165, 233, 0.85)',   // sky
  'rgba(234, 88, 12, 0.85)',    // orange
  'rgba(20, 184, 166, 0.85)',   // teal
];

const PROJECT_BORDER = [
  'rgb(59, 130, 246)',
  'rgb(16, 185, 129)',
  'rgb(245, 158, 11)',
  'rgb(139, 92, 246)',
  'rgb(236, 72, 153)',
  'rgb(14, 165, 233)',
  'rgb(234, 88, 12)',
  'rgb(20, 184, 166)',
];

export function ResourceOverAllocationChart({ data }: Props) {
  // Ambil top 3 family yang over-allocated atau punya utilization tinggi
  const interesting = data.families
    .filter((f) => f.capacity_units > 0 && (f.is_overallocated || f.max_utilization_pct > 70))
    .slice(0, 3);

  if (interesting.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
        Tidak ada resource family dengan utilization &gt; 70%. Kapasitas aman.
      </div>
    );
  }

  // Ambil semua project_id yang muncul
  const projectIds: string[] = [];
  data.families.forEach((f) => f.projects.forEach((pid) => { if (!projectIds.includes(pid)) projectIds.push(pid); }));

  // Chart per family (family index sebagai label)
  const labels = interesting.map((f) => f.family_name);

  // Build dataset per project
  const datasets = projectIds.map((pid, pIdx) => {
    const projectName = data.top_overlap.find((f) => f.projects.includes(pid))?.projects
      ? 'Proyek ' + (pIdx + 1)
      : 'Proyek ' + (pIdx + 1);

    return {
      label: 'Proyek ' + (pIdx + 1),
      data: interesting.map((f) => {
        // Distribusi kontribusi per proyek ini (proxy: pakai total_units Ã— apakah project ini ada)
        // Karena family-level aggregate tidak punya monthly breakdown, gunakan estimasi proporsional
        if (!f.projects.includes(pid)) return 0;
        // Proporsi sama rata untuk proyek yang sama-sama pakai
        return f.total_units / f.projects.length;
      }),
      backgroundColor: PROJECT_COLORS[pIdx % PROJECT_COLORS.length],
      borderColor: PROJECT_BORDER[pIdx % PROJECT_BORDER.length],
      borderWidth: 1,
      stack: 'stack1',
    };
  });

  // Capacity line dataset
  const capacityDataset = {
    type: 'line' as const,
    label: 'Capacity (max)',
    data: interesting.map((f) => f.capacity_units),
    borderColor: 'rgb(239, 68, 68)',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 2,
    borderDash: [6, 4],
    pointRadius: 5,
    pointHoverRadius: 7,
    tension: 0,
    fill: false,
    stack: 'line1',
  };

  const chartData: any = {
    labels,
    datasets: [...datasets, capacityDataset],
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
            return ctx.dataset.label + ': ' + v.toLocaleString('id-ID', { maximumFractionDigits: 2 });
          },
          afterBody: (ctx: any) => {
            const idx = ctx[0]?.dataIndex;
            if (idx === undefined) return '';
            const f = interesting[idx];
            return [
              '',
              'Capacity: ' + f.capacity_units.toLocaleString('id-ID'),
              'Max Util: ' + f.max_utilization_pct.toFixed(1) + '%',
              f.is_overallocated ? 'âš  OVER-ALLOCATED (' + f.overallocated_months.length + ' bulan)' : 'âœ“ On track',
            ];
          },
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        ticks: { font: { size: 10 } },
        grid: { display: false },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        ticks: {
          font: { size: 10 },
          callback: (v: any) => Number(v).toLocaleString('id-ID'),
          maxTicksLimit: 6,
        },
        grid: { color: 'rgba(0,0,0,0.05)' },
      },
    },
  };

  return (
    <div className="space-y-3">
      <div className="h-72">
        <Chart type="bar" data={chartData} options={options} />
      </div>
      <p className="text-[10px] text-muted-foreground">
        Bar stacked = distribusi unit per proyek. Garis merah putus-putus = kapasitas total (sum max_units).
        Bar &gt; garis = over-allocated.
      </p>
    </div>
  );
}