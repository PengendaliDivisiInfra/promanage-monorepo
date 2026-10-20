'use client';

import type { TopTaskItem } from '@/app/actions/dashboard';

interface CompactGanttProps {
  tasks: TopTaskItem[];
}

export function CompactGantt({ tasks }: CompactGanttProps) {
  if (!tasks || tasks.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
        Belum ada task dengan jadwal
      </div>
    );
  }

  // Range global
  const starts = tasks.map((t) => new Date(t.start_date as string).getTime());
  const finishes = tasks.map((t) => new Date(t.finish_date as string).getTime());
  const min = Math.min(...starts);
  const max = Math.max(...finishes);
  const span = Math.max(1, max - min);

  const today = Date.now();
  const todayLeftPct = today >= min && today <= max ? ((today - min) / span) * 100 : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{new Date(min).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}</span>
        <span>{new Date(max).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}</span>
      </div>
      <div className="relative space-y-1.5">
        {todayLeftPct !== null && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-red-500/60"
            style={{ left: todayLeftPct + '%' }}
            title="Hari ini"
          />
        )}
        {tasks.map((t) => {
          const s = new Date(t.start_date as string).getTime();
          const f = new Date(t.finish_date as string).getTime();
          const leftPct = ((s - min) / span) * 100;
          const widthPct = Math.max(2, ((f - s) / span) * 100);
          const isLate = f < today && t.progress_pct < 100;
          const barColor =
            t.progress_pct >= 100
              ? 'bg-emerald-500'
              : isLate
              ? 'bg-red-500'
              : 'bg-blue-500';
          const bgColor =
            t.progress_pct >= 100
              ? 'bg-emerald-100'
              : isLate
              ? 'bg-red-100'
              : 'bg-blue-100';

          return (
            <div key={t.id} className="group">
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px]">
                <span
                  className="min-w-0 flex-1 truncate font-medium text-foreground"
                  title={t.name}
                >
                  {t.name}
                </span>
                <span className="shrink-0 pl-2 text-muted-foreground tabular-nums">
                  {t.progress_pct}%
                </span>
              </div>
              <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={'absolute top-0 h-full rounded-full ' + bgColor}
                  style={{ left: leftPct + '%', width: widthPct + '%' }}
                />
                <div
                  className={'absolute top-0 h-full rounded-full ' + barColor}
                  style={{
                    left: leftPct + '%',
                    width: (widthPct * Math.min(100, t.progress_pct)) / 100 + '%',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}