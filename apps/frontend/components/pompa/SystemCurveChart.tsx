'use client';

import { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  type ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import { type SystemCurvePoint, type OperatingPoint } from '@/lib/pompa/types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

interface Props {
  systemCurve: SystemCurvePoint[];
  pumpCurve: { q: number; h: number }[];
  operatingPoint: OperatingPoint;
  qRated: number;
  hRated: number;
}

export function SystemCurveChart({ systemCurve, pumpCurve, operatingPoint, qRated, hRated }: Props) {
  const data = useMemo(() => {
    const labels = systemCurve.map((p) => p.q.toFixed(0));

    // Pump curve: align with system curve labels via interpolation
    const pumpH = systemCurve.map((p) => {
      // Linear interpolation dari pump curve
      const sorted = [...pumpCurve].sort((a, b) => a.q - b.q);
      if (p.q <= sorted[0].q) return sorted[0].h;
      if (p.q >= sorted[sorted.length - 1].q) return 0;
      for (let i = 0; i < sorted.length - 1; i++) {
        if (p.q >= sorted[i].q && p.q <= sorted[i + 1].q) {
          const t = (p.q - sorted[i].q) / (sorted[i + 1].q - sorted[i].q);
          return sorted[i].h + t * (sorted[i + 1].h - sorted[i].h);
        }
      }
      return 0;
    });

    return {
      labels,
      datasets: [
        {
          label: 'System Curve',
          data: systemCurve.map((p) => p.h),
          borderColor: 'rgb(59, 130, 246)',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          tension: 0.3,
          pointRadius: 3,
        },
        {
          label: 'Pump Curve',
          data: pumpH,
          borderColor: 'rgb(16, 185, 129)',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          tension: 0.3,
          pointRadius: 3,
          borderDash: [6, 4],
        },
      ],
    };
  }, [systemCurve, pumpCurve]);

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: { size: 11 },
          boxWidth: 12,
          padding: 8,
        },
      },
      tooltip: {
        callbacks: {
          title: (items) => 'Q = ' + items[0].label + ' m3/jam',
          label: (ctx) => {
            const val = ctx.parsed.y;
            return ctx.dataset.label + ': ' + (val != null ? val.toFixed(2) : '0') + ' m';
          },
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: 'Debit Q (m3/jam)',
          font: { size: 11, weight: 'bold' },
        },
        grid: { color: 'rgba(0,0,0,0.05)' },
        ticks: { font: { size: 10 } },
      },
      y: {
        title: {
          display: true,
          text: 'Head H (m)',
          font: { size: 11, weight: 'bold' },
        },
        grid: { color: 'rgba(0,0,0,0.05)' },
        ticks: { font: { size: 10 } },
        beginAtZero: true,
      },
    },
  };

  return (
    <div className="border rounded-md bg-white p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
          System Curve dan Pump Curve
        </div>
        {operatingPoint.found && (
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-gray-500">Operating Point:</span>
            <span className="font-mono font-semibold text-blue-700">
              Q = {operatingPoint.q.toFixed(1)} m3/jam
            </span>
            <span className="text-gray-300">|</span>
            <span className="font-mono font-semibold text-blue-700">
              H = {operatingPoint.h.toFixed(1)} m
            </span>
          </div>
        )}
      </div>
      <div style={{ height: '320px' }}>
        <Line data={data} options={options} plugins={[pmGlowPlugin]} />
      </div>
      {!operatingPoint.found && (
        <div className="text-[10px] text-amber-600 mt-2">
          Operating point tidak ditemukan dalam range. Cek Q_rated dan H_rated pompa.
        </div>
      )}
    </div>
  );
}