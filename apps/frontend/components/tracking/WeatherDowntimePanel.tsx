'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { CloudRain, Check } from 'lucide-react';
import { toggleWeatherDowntime } from '@/app/actions/daily-target';

type Props = {
  projectId: string;
  dates: string[]; // ISO dates in range
  downtimeDates: string[]; // dates already marked
};

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return d + '/' + m;
}

function dayName(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const names = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return names[dt.getDay()];
}

export function WeatherDowntimePanel({ projectId, dates, downtimeDates }: Props) {
  const [marked, setMarked] = useState<Set<string>>(new Set(downtimeDates));
  const [pending, startTransition] = useTransition();

  function toggle(date: string) {
    const isCurrentlyDown = marked.has(date);
    const next = new Set(marked);
    if (isCurrentlyDown) next.delete(date);
    else next.add(date);
    setMarked(next);

    startTransition(async () => {
      const res = await toggleWeatherDowntime({
        projectId,
        date,
        isDowntime: !isCurrentlyDown,
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal toggle');
        // Rollback
        const rollback = new Set(marked);
        setMarked(rollback);
        return;
      }
      toast.success(
        !isCurrentlyDown ? 'Tanggal ditandai downtime' : 'Downtime dihapus',
      );
    });
  }

  if (dates.length === 0) return null;

  return (
    <div className="border rounded-lg bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <CloudRain className="h-4 w-4 text-blue-600" />
        <span className="font-semibold text-sm">
          Weather Downtime - Tandai Hari Kerja Hilang
        </span>
        <span className="text-[11px] text-gray-500">
          ({marked.size} ditandai dari {dates.length} hari)
        </span>
      </div>
      <p className="text-[11px] text-gray-500 mb-3">
        Klik tanggal untuk menandai sebagai downtime (hujan/badai). Target di mode
        Recovery akan otomatis membesar sebagai burn-down.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {dates.map((d) => {
          const isDown = marked.has(d);
          return (
            <button
              key={d}
              type="button"
              disabled={pending}
              onClick={() => toggle(d)}
              title={isDown ? 'Downtime' : 'Hari normal'}
              className={
                'px-2 py-1 rounded border text-[11px] font-medium transition-colors ' +
                (isDown
                  ? 'bg-blue-600 text-white border-blue-700'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50')
              }
            >
              <span className="opacity-70 mr-1">{dayName(d)}</span>
              {fmtDate(d)}
              {isDown && <Check className="h-3 w-3 inline ml-1" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}