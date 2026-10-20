'use client';

import { PlusCircle, Pencil, Clock } from 'lucide-react';
import type { ActivityItem } from '@/app/actions/dashboard';

interface ActivityFeedProps {
  items: ActivityItem[];
}

export function ActivityFeed({ items }: ActivityFeedProps) {
  if (!items || items.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
        Belum ada aktivitas terbaru
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {items.map((it) => {
        const Icon = it.type === 'created' ? PlusCircle : Pencil;
        const iconCls =
          it.type === 'created'
            ? 'text-emerald-600 bg-emerald-50'
            : 'text-blue-600 bg-blue-50';
        return (
          <li key={it.id} className="flex items-start gap-3">
            <span className={'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ' + iconCls}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium text-foreground" title={it.title}>
                  {it.title}
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground" title={new Date(it.ts).toLocaleString('id-ID')}>
                  {relativeTime(it.ts)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="truncate" title={it.project_name}>{it.project_name}</span>
                <span className="text-muted-foreground/50">•</span>
                <span>{it.type === 'created' ? 'dibuat' : 'diperbarui'}</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!t) return '-';
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'baru saja';
  if (min < 60) return min + 'm lalu';
  const hr = Math.floor(min / 60);
  if (hr < 24) return hr + 'j lalu';
  const d = Math.floor(hr / 24);
  if (d < 30) return d + 'h lalu';
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _unusedClock = Clock;