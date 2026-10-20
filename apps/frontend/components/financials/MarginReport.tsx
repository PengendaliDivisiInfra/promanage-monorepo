import { TrendingUp, TrendingDown, DollarSign, Wallet, Receipt, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
  revenue: number;
  revenueSource?: 'Kontrak' | 'RAB';
  rabTotal?: number;
  contractTotal?: number;
  direct: number;
  indirect: number;
  contingencyPct: number;
};

const fmtRp = (n: number) => 'Rp ' + Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
const fmtPct = (n: number) => n.toFixed(2) + '%';

function pctOf(part: number, whole: number) { return whole > 0 ? (part / whole) * 100 : 0; }

export function MarginReport({ revenue, revenueSource = 'RAB', rabTotal, contractTotal, direct, indirect, contingencyPct }: Props) {
  const contingency = direct * (contingencyPct / 100);
  const totalCost = direct + indirect + contingency;
  const margin = revenue - totalCost;
  const marginPct = pctOf(margin, revenue);

  const health: 'healthy' | 'warning' | 'critical' =
    marginPct >= 15 ? 'healthy' : marginPct >= 5 ? 'warning' : 'critical';

  const tone = {
    healthy:  { ring: 'ring-emerald-500/30', glow: 'shadow-[0_0_30px_rgba(16,185,129,0.20)]', text: 'text-emerald-400', bg: 'bg-emerald-500/10', bar: 'bg-emerald-500' },
    warning:  { ring: 'ring-amber-500/30',   glow: 'shadow-[0_0_30px_rgba(245,158,11,0.20)]',  text: 'text-amber-400',   bg: 'bg-amber-500/10',   bar: 'bg-amber-500' },
    critical: { ring: 'ring-rose-500/30',    glow: 'shadow-[0_0_30px_rgba(244,63,94,0.25)]',    text: 'text-rose-400',    bg: 'bg-rose-500/10',    bar: 'bg-rose-500' },
  }[health];

  const trendIcon = margin >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />;

  return (
    <div className="space-y-4">
      {/* HERO: Gross Margin */}
      <div className={cn('pm-panel rounded-2xl p-6 ring-1', tone.ring, tone.glow)}>
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Gross Profit Margin</div>
            <div className={cn('mt-2 flex items-center gap-3', tone.text)}>
              {trendIcon}
              <span className="text-4xl font-bold font-mono">{fmtPct(marginPct)}</span>
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              Net: <span className="font-mono">{fmtRp(margin)}</span>
            </div>
            <div className="mt-2 text-[11px] text-muted-foreground">
              Revenue source: <span className="font-semibold text-foreground">{revenueSource}</span>
              {revenueSource === 'Kontrak' && rabTotal !== undefined && rabTotal !== revenue && (
                <span className="ml-2">(RAB: {fmtRp(rabTotal)})</span>
              )}
            </div>
          </div>
          <div className={cn('rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide', tone.bg, tone.text)}>
            {health === 'healthy' ? 'Sehat' : health === 'warning' ? 'Perhatian' : 'Kritis'}
          </div>
        </div>
      </div>

      {/* 4-CARD ROW */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card icon={DollarSign} label={`Revenue (${revenueSource})`} value={fmtRp(revenue)} sub={fmtPct(100)} />
        <Card icon={Wallet}     label="Direct Cost (RAP)" value={fmtRp(direct)} sub={fmtPct(pctOf(direct, revenue))} />
        <Card icon={Receipt}    label="Indirect Cost"     value={fmtRp(indirect)} sub={fmtPct(pctOf(indirect, revenue))} />
        <Card icon={ShieldAlert} label={`Contingency ${contingencyPct}%`} value={fmtRp(contingency)} sub={fmtPct(pctOf(contingency, revenue))} />
      </div>

      {/* HORIZONTAL BAR COMPARISON */}
      <div className="pm-panel rounded-xl p-5 space-y-3">
        <div className="text-sm font-semibold text-foreground">Struktur Biaya vs Revenue</div>
        {[
          { label: `Revenue (${revenueSource})`, value: revenue, color: 'bg-sky-500' },
          { label: 'Direct Cost', value: direct, color: 'bg-cyan-500' },
          { label: 'Indirect Cost', value: indirect, color: 'bg-amber-500' },
          { label: `Contingency (${contingencyPct}%)`, value: contingency, color: 'bg-violet-500' },
          { label: 'Margin', value: Math.max(0, margin), color: tone.bar },
        ].map((row) => (
          <div key={row.label}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-muted-foreground">{row.label}</span>
              <span className="font-mono text-foreground">{fmtRp(row.value)}</span>
            </div>
            <div className="h-2 rounded-full bg-white/5 overflow-hidden">
              <div className={cn('h-full rounded-full transition-all duration-500', row.color)}
                style={{ width: `${Math.min(100, pctOf(row.value, revenue))}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Card({ icon: Icon, label, value, sub }: { icon: any; label: string; value: string; sub: string }) {
  return (
    <div className="pm-panel rounded-xl p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="mt-2 font-mono text-base font-semibold text-foreground">{value}</div>
      <div className="text-[11px] text-muted-foreground">{sub} dari Revenue</div>
    </div>
  );
}