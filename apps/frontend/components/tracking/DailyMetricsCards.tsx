'use client';

type Metrics = {
  targetToday: number;
  actualToday: number;
  varianceToday: number;
  efficiencyToday: number | null;
  targetRange: number;
  actualRange: number;
  efficiencyRange: number | null;
};

type Props = { metrics: Metrics };

export function DailyMetricsCards({ metrics }: Props) {
  const effColor = (eff: number | null) => {
    if (eff === null) return 'bg-gray-50 text-gray-700 border-gray-200';
    if (eff >= 100) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (eff >= 80) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  const fmt = (n: number) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="border rounded-lg p-3 bg-blue-50 text-blue-700 border-blue-200">
        <div className="text-[10px] uppercase tracking-wider opacity-80">Target Hari Ini</div>
        <div className="text-2xl font-bold">{fmt(metrics.targetToday)}</div>
        <div className="text-[10px] opacity-70 mt-0.5">
          Range: {fmt(metrics.targetRange)}
        </div>
      </div>

      <div className="border rounded-lg p-3 bg-violet-50 text-violet-700 border-violet-200">
        <div className="text-[10px] uppercase tracking-wider opacity-80">Aktual Hari Ini</div>
        <div className="text-2xl font-bold">{fmt(metrics.actualToday)}</div>
        <div className="text-[10px] opacity-70 mt-0.5">
          Range: {fmt(metrics.actualRange)}
        </div>
      </div>

      <div
        className={
          'border rounded-lg p-3 ' +
          (metrics.varianceToday >= 0
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-red-50 text-red-700 border-red-200')
        }
      >
        <div className="text-[10px] uppercase tracking-wider opacity-80">Daily Variance</div>
        <div className="text-2xl font-bold">
          {(metrics.varianceToday >= 0 ? '+' : '') + fmt(metrics.varianceToday)}
        </div>
        <div className="text-[10px] opacity-70 mt-0.5">
          {metrics.varianceToday >= 0 ? 'Melebihi target' : 'Di bawah target'}
        </div>
      </div>

      <div className={'border rounded-lg p-3 ' + effColor(metrics.efficiencyToday)}>
        <div className="text-[10px] uppercase tracking-wider opacity-80">
          Daily Efficiency
        </div>
        <div className="text-2xl font-bold">
          {metrics.efficiencyToday === null
            ? '-'
            : metrics.efficiencyToday.toFixed(1) + '%'}
        </div>
        <div className="text-[10px] opacity-70 mt-0.5">
          Range: {metrics.efficiencyRange === null ? '-' : metrics.efficiencyRange.toFixed(1) + '%'}
        </div>
      </div>
    </div>
  );
}