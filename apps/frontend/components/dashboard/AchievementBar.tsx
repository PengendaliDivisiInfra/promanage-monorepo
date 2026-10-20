'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface AchievementBarProps {
  rab: number;
  rap: number;
  lap: number;
}

export function AchievementBar({ rab, rap, lap }: AchievementBarProps) {
  const max = Math.max(rab, rap, lap, 1);
  const pctRap = rab > 0 ? (rap / rab) * 100 : 0;
  const pctLap = rap > 0 ? (lap / rap) * 100 : 0;

  const rapDelta = rap - rab;
  const lapDelta = lap - rap;
  const rapDeltaPct = rab > 0 ? (rapDelta / rab) * 100 : 0;
  const lapDeltaPct = rap > 0 ? (lapDelta / rap) * 100 : 0;

  const formatRp = (n: number) =>
    'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });

  return (
    <div className="space-y-3">
      <BarRow
        label="RAB"
        sub="Rencana PUPR"
        value={rab}
        max={max}
        color="bg-blue-500"
        delta={null}
        formatRp={formatRp}
      />
      <BarRow
        label="RAP"
        sub="Rencana Pelaksanaan"
        value={rap}
        max={max}
        color="bg-amber-500"
        delta={{ abs: rapDelta, pct: rapDeltaPct }}
        formatRp={formatRp}
      />
      <BarRow
        label="Lap"
        sub="Realisasi"
        value={lap}
        max={max}
        color="bg-emerald-500"
        delta={lap > 0 ? { abs: lapDelta, pct: lapDeltaPct } : null}
        formatRp={formatRp}
      />

      <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs">
        <div>
          <div className="text-muted-foreground">RAP vs RAB</div>
          <div className={'mt-0.5 font-semibold ' + deltaColor(rapDelta)}>
            {rapDelta >= 0 ? '+' : ''}{rapDeltaPct.toFixed(2)}%
          </div>
        </div>
        <div>
          <div className="text-muted-foreground">Lap vs RAP</div>
          <div className={'mt-0.5 font-semibold ' + (lap > 0 ? deltaColor(lapDelta) : 'text-muted-foreground')}>
            {lap > 0 ? (lapDelta >= 0 ? '+' : '') + lapDeltaPct.toFixed(2) + '%' : '—'}
          </div>
        </div>
      </div>
    </div>
  );
}

function deltaColor(delta: number): string {
  if (Math.abs(delta) < 0.01) return 'text-muted-foreground';
  return delta > 0 ? 'text-red-600' : 'text-emerald-600';
}

function BarRow({
  label,
  sub,
  value,
  max,
  color,
  delta,
  formatRp,
}: {
  label: string;
  sub: string;
  value: number;
  max: number;
  color: string;
  delta: { abs: number; pct: number } | null;
  formatRp: (n: number) => string;
}) {
  const width = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  const Icon = delta === null ? Minus : delta.abs > 0 ? TrendingUp : delta.abs < 0 ? TrendingDown : Minus;
  const deltaCls = delta === null ? 'text-muted-foreground' : deltaColor(delta.abs);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-foreground">{label}</span>
          <span className="text-[10px] text-muted-foreground">{sub}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-medium tabular-nums">{formatRp(value)}</span>
          {delta !== null && (
            <span className={'inline-flex items-center gap-0.5 ' + deltaCls}>
              <Icon className="h-3 w-3" />
              <span className="text-[10px] tabular-nums">
                {delta.pct >= 0 ? '+' : ''}{delta.pct.toFixed(1)}%
              </span>
            </span>
          )}
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={'h-full rounded-full transition-all ' + color} style={{ width: width + '%' }} />
      </div>
    </div>
  );
}