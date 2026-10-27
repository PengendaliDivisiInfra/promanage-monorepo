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
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
import type { SCurveData } from '@/app/actions/analytics';
import { useState } from 'react';
import { AlertTriangle, Activity, TrendingUp, Info } from 'lucide-react';
import {
  fitLogistic,
  detectDeviations,
  findInflection,
  computePhases,
  classifyDeviation,
} from '@/lib/scurve/logistic';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// -- Plugin: fase background bands --
const phaseBandPlugin = {
  id: 'phaseBands',
  beforeDatasetsDraw: function (chart: any, _args: any, opts: any) {
    const chartArea = chart.chartArea;
    const scales = chart.scales;
    if (!chartArea || !opts || !opts.phases) return;

    const xScale = scales.x;
    const phases = opts.phases;
    const ctx = chart.ctx;

    ctx.save();
    const bands: [number, number, string][] = [];
    if (phases.slowStart) bands.push([phases.slowStart[0], phases.slowStart[1], 'rgba(59, 130, 246, 0.05)']);
    if (phases.rapidGrowth) bands.push([phases.rapidGrowth[0], phases.rapidGrowth[1], 'rgba(16, 185, 129, 0.06)']);
    if (phases.taperingOff) bands.push([phases.taperingOff[0], phases.taperingOff[1], 'rgba(245, 158, 11, 0.06)']);

    bands.forEach(function (b) {
      const x1 = xScale.getPixelForValue(b[0]);
      const x2 = xScale.getPixelForValue(b[1]);
      ctx.fillStyle = b[2];
      ctx.fillRect(x1, chartArea.top, Math.max(0, x2 - x1), chartArea.bottom - chartArea.top);
    });
    ctx.restore();
  },
};

// -- Plugin: inflection line --
const inflectionPlugin = {
  id: 'inflectionLine',
  afterDatasetsDraw: function (chart: any, _args: any, opts: any) {
    const chartArea = chart.chartArea;
    if (!chartArea || !opts || opts.x0 == null) return;

    const xScale = chart.scales.x;
    const x = xScale.getPixelForValue(opts.x0);
    const ctx = chart.ctx;

    ctx.save();
    ctx.strokeStyle = 'rgba(217, 70, 239, 0.65)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();

    ctx.fillStyle = 'rgba(217, 70, 239, 0.9)';
    ctx.font = 'bold 10px Inter, ui-sans-serif, system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('Inflection (x\u2080)', x + 5, chartArea.top + 14);
    ctx.restore();
  },
};

interface SCurveChartProps {
  data: SCurveData;
}

export function SCurveChart({ data }: SCurveChartProps) {
  const [showTheoretical, setShowTheoretical] = useState(true);
  const [showPhases, setShowPhases] = useState(true);

  // Fit logistic ke PV
  const fit = fitLogistic(data.pv);
  const x0 = findInflection(data.pv);
  const phases = computePhases(x0, data.labels.length);
  const deviations = detectDeviations(data.pv, data.ev, data.labels);

  // Session 31: hitung status deviasi untuk badge PUPR
  const lastPv = data.pv.length > 0 ? data.pv[data.pv.length - 1] : 0;
  const lastEv = data.ev.length > 0 ? data.ev[data.ev.length - 1] : 0;
  const currentDeviation = lastPv > 0 ? ((lastEv - lastPv) / lastPv) * 100 : 0;
  const deviationStatus = classifyDeviation(currentDeviation);

  // Normalize theoretical curve ke skala PV (PV max)
  const pvMax = Math.max.apply(null, data.pv.concat([0]));
  const theoreticalScaled = fit.curve.map(function (v) {
    return fit.L > 0 ? (v / fit.L) * pvMax : 0;
  });

  const datasets: any[] = [
    {
      label: 'Planned Value (PV)',
      data: data.pv,
      borderColor: '#2563EB',
      backgroundColor: 'rgba(37, 99, 235, 0.08)',
      fill: true,
      tension: 0.35,
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      order: 1,
    },
    {
      label: 'Earned Value (EV)',
      data: data.ev,
      borderColor: '#10B981',
      backgroundColor: 'rgba(16, 185, 129, 0.08)',
      fill: true,
      tension: 0.35,
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      order: 1,
    },
    {
      label: 'Actual Cost (AC)',
      data: data.ac,
      borderColor: '#E11D48',
      backgroundColor: 'rgba(225, 29, 72, 0.08)',
      fill: true,
      tension: 0.35,
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      order: 1,
    },
  ];

  if (showTheoretical) {
    datasets.push({
      label: 'Teoretis (Logistic)',
      data: theoreticalScaled,
      borderColor: 'rgba(168, 85, 247, 0.55)',
      backgroundColor: 'transparent',
      borderDash: [6, 4],
      borderWidth: 1.8,
      tension: 0.4,
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
      order: 0,
    });
  }

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top' as const },
      title: {
        display: true,
        text: 'Kurva S â€” Perbandingan PV, EV, AC, dan Teoretis',
      },
      tooltip: {
        callbacks: {
          label: function (context: any) {
            let label = context.dataset.label || '';
            if (label) label += ': ';
            if (context.parsed.y !== null) {
              label += new Intl.NumberFormat('id-ID', {
                style: 'currency',
                currency: 'IDR',
                maximumFractionDigits: 0,
              }).format(context.parsed.y);
            }
            return label;
          },
        },
      },
      phaseBands: showPhases ? { phases: phases } : null,
      inflectionLine: { x0: x0 },
    },
    scales: {
      y: {
        grid: {
          color: 'rgba(148, 163, 184, 0.15)',
          borderDash: [4, 4],
        },
        ticks: {
          callback: function (value: any) {
            return new Intl.NumberFormat('id-ID', {
              notation: 'compact',
              compactDisplay: 'short',
            }).format(value);
          },
        },
      },
    },
  };

  if (data.labels.length === 0) {
    return (
      <div className="p-8 text-center text-gray-500 border rounded-lg">
        Belum ada data yang cukup untuk menampilkan Kurva S.
      </div>
    );
  }

  const criticalCount = deviations.filter(function (d) { return d.severity === 'critical'; }).length;
  const warningCount = deviations.filter(function (d) { return d.severity === 'warning'; }).length;

  return (
    <div className="space-y-4">
      {/* Toolbar toggle */}
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={showTheoretical}
            onChange={function (e) { setShowTheoretical(e.target.checked); }}
          />
          <span className="flex items-center gap-1">
            <Activity className="h-3.5 w-3.5 text-purple-500" />
            Teoretis (Logistic)
          </span>
        </label>
        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={showPhases}
            onChange={function (e) { setShowPhases(e.target.checked); }}
          />
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            Fase Pertumbuhan
          </span>
        </label>
      </div>

      {/* Session 31: Badge Deviasi 3 Kondisi PUPR */}
      <div className={'rounded-lg border-2 p-4 ' + deviationStatus.bgClass + ' ' + deviationStatus.borderClass}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="metric-label">Status Kinerja Proyek</div>
            <div className={'metric-lg text-2xl mt-1 ' + deviationStatus.color}>
              {deviationStatus.label}
            </div>
          </div>
          <div className="text-right">
            <div className="metric-label">Deviasi Kumulatif</div>
            <div className={'metric-lg text-2xl mt-1 ' + deviationStatus.color}>
              {currentDeviation >= 0 ? '+' : ''}{currentDeviation.toFixed(2)}%
            </div>
          </div>
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          <span className="font-medium">Tindakan: </span>{deviationStatus.recommendation}
        </div>
      </div>

      {/* Deviation alert */}
      {criticalCount > 0 && (
        <div className="card-accent card-accent-crimson p-3 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <div className="font-semibold text-destructive">
              KRITIS: {criticalCount} minggu deviasi lebih dari -10%
            </div>
            <div className="text-muted-foreground mt-0.5">
              Sesuai SE PUPR, deviasi -5% (awas) / -10% (kritis) memerlukan SCM (Show Cause Meeting).
            </div>
          </div>
        </div>
      )}

      {criticalCount === 0 && warningCount > 0 && (
        <div className="card-accent card-accent-amber p-3 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <div className="font-semibold text-amber-700">
              AWAS: {warningCount} minggu deviasi lebih dari -5%
            </div>
            <div className="text-muted-foreground mt-0.5">
              Pantau ketat, pertimbangkan penambahan resource.
            </div>
          </div>
        </div>
      )}

      {/* Info fase */}
      {showPhases && (
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground print:hidden">
          <span className="font-medium">Fase:</span>
          <div className="flex items-center gap-1.5">
            <div className="h-3 w-4 rounded-sm" style={{ backgroundColor: 'rgba(59, 130, 246, 0.3)' }} />
            <span>Slow Start (Minggu 1-{phases.slowStart[1] + 1})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-3 w-4 rounded-sm" style={{ backgroundColor: 'rgba(16, 185, 129, 0.3)' }} />
            <span>Rapid Growth (Minggu {phases.rapidGrowth[0] + 1}-{phases.rapidGrowth[1] + 1})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-3 w-4 rounded-sm" style={{ backgroundColor: 'rgba(245, 158, 11, 0.3)' }} />
            <span>Tapering Off (Minggu {phases.taperingOff[0] + 1}-{data.labels.length})</span>
          </div>
          <div className="flex items-center gap-1 ml-auto">
            <Info className="h-3 w-3" />
            <span>Inflection xâ‚€ di minggu {x0 + 1}</span>
          </div>
        </div>
      )}

      {/* Chart */}
      <div className="h-[500px] w-full">
        <Line data={{ labels: data.labels, datasets: datasets }} options={options} plugins={[pmGlowPlugin, phaseBandPlugin, inflectionPlugin]} />
      </div>

      {/* Deviation table (collapsible) */}
      {deviations.length > 0 && (
        <details className="rounded-lg border bg-card p-3">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
            Lihat detail {deviations.length} minggu dengan deviasi (klik untuk expand)
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="table-clean text-[10px]">
              <thead>
                <tr>
                  <th>Minggu</th>
                  <th className="text-right">PV</th>
                  <th className="text-right">EV</th>
                  <th className="text-right">Deviasi</th>
                  <th>Severity</th>
                </tr>
              </thead>
              <tbody>
                {deviations.slice(0, 20).map(function (d, i) {
                  return (
                    <tr key={i}>
                      <td>{d.label}</td>
                      <td className="text-right tabular-nums">{d.pv.toLocaleString('id-ID')}</td>
                      <td className="text-right tabular-nums">{d.ev.toLocaleString('id-ID')}</td>
                      <td className="text-right tabular-nums text-destructive">{d.deviation.toFixed(2)}%</td>
                      <td>
                        <span className={'badge-soft ' + (d.severity === 'critical' ? 'badge-soft-crimson' : 'badge-soft-amber')}>
                          {d.severity === 'critical' ? 'KRITIS' : 'AWAS'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}