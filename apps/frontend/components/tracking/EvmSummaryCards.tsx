'use client';

import type { EvmProjectSummary } from '@/lib/tracking/evm';

type Props = { summary: EvmProjectSummary };

const COLORS: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  gray: 'bg-gray-50 text-gray-700 border-gray-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
};

function Card({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color: string;
}) {
  return (
    <div className={'border rounded-lg p-3 ' + (COLORS[color] || COLORS.gray)}>
      <div className="text-[10px] uppercase tracking-wider opacity-80">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
      {sub && <div className="text-[10px] opacity-70 mt-0.5">{sub}</div>}
    </div>
  );
}

export function EvmSummaryCards({ summary }: Props) {
  const fmtPct = (n: number) => n.toFixed(1) + '%';
  const svColor =
    Math.abs(summary.sv_total) < 1
      ? 'gray'
      : summary.sv_total > 0
        ? 'emerald'
        : 'red';
  const spiColor =
    summary.spi === null
      ? 'gray'
      : summary.spi >= 1.0
        ? 'emerald'
        : summary.spi >= 0.9
          ? 'amber'
          : 'red';

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Card
        label="Planned Value (PV)"
        value={fmtPct(summary.pv_total)}
        sub={'Durasi terpakai: ' + fmtPct(summary.elapsed_pct)}
        color="blue"
      />
      <Card
        label="Earned Value (EV)"
        value={fmtPct(summary.ev_total)}
        sub={summary.tasks_counted + ' task berbobot'}
        color="violet"
      />
      <Card
        label="Schedule Variance (SV)"
        value={(summary.sv_total >= 0 ? '+' : '') + summary.sv_total.toFixed(2) + '%'}
        sub={summary.sv_total >= 0 ? 'Ahead of schedule' : 'Behind schedule'}
        color={svColor}
      />
      <Card
        label="SPI"
        value={summary.spi === null ? '-' : summary.spi.toFixed(3)}
        sub={summary.spi === null ? 'PV = 0' : summary.spi >= 1.0 ? 'Efisien waktu' : 'Lambat'}
        color={spiColor}
      />
    </div>
  );
}