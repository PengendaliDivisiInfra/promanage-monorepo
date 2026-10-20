'use client';

import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

interface HealthDonutProps {
  notStarted: number;
  onTrack: number;
  behind: number;
  critical: number;
}

export function HealthDonut({ notStarted, onTrack, behind, critical }: HealthDonutProps) {
  const sum = notStarted + onTrack + behind + critical;
  const pct = sum > 0 ? Math.round((onTrack / sum) * 100) : 0;

  const data: ChartData<'doughnut'> = {
    labels: ['Not Started', 'On Track', 'Behind', 'Critical'],
    datasets: [
      {
        data: [notStarted, onTrack, behind, critical],
        backgroundColor: [
          'rgba(148, 163, 184, 0.85)',
          'rgba(16, 185, 129, 0.85)',
          'rgba(245, 158, 11, 0.85)',
          'rgba(239, 68, 68, 0.85)',
        ],
        borderColor: [
          'rgb(148, 163, 184)',
          'rgb(16, 185, 129)',
          'rgb(245, 158, 11)',
          'rgb(239, 68, 68)',
        ],
        borderWidth: 1,
        hoverOffset: 4,
      },
    ],
  };

  const options: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = Number(ctx.raw) || 0;
            const p = sum > 0 ? Math.round((v / sum) * 100) : 0;
            return ctx.label + ': ' + v + ' (' + p + '%)';
          },
        },
      },
    },
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-32 w-32 shrink-0">
        {sum > 0 ? (
          <>
            <Doughnut data={data} options={options} />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-xl font-bold text-emerald-700">{pct}%</div>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">On Track</div>
            </div>
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-full border-4 border-dashed border-muted text-xs text-muted-foreground">
            No data
          </div>
        )}
      </div>
      <div className="flex-1 space-y-1.5 text-sm">
        <LegendRow color="bg-slate-400" label="Not Started" value={notStarted} total={sum} />
        <LegendRow color="bg-emerald-500" label="On Track" value={onTrack} total={sum} />
        <LegendRow color="bg-amber-500" label="Behind" value={behind} total={sum} />
        <LegendRow color="bg-red-500" label="Critical" value={critical} total={sum} />
      </div>
    </div>
  );
}

function LegendRow({
  color,
  label,
  value,
  total,
}: {
  color: string;
  label: string;
  value: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className={'h-2.5 w-2.5 rounded-full ' + color} />
      <span className="flex-1 text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
      <span className="w-8 text-right text-[10px] text-muted-foreground tabular-nums">{pct}%</span>
    </div>
  );
}