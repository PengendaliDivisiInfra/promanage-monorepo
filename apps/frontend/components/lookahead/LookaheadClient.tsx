'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import ReadinessCell from './ReadinessCell';
import { groupByWeek, summarizeReadiness, readinessScore, fmtDate } from '@/lib/lookahead/weekly';
import type { LookaheadTask } from '@/lib/lookahead/types';

interface Props {
  tasks: LookaheadTask[];
  daysAhead: number;
}

function statBoxClass(tone: string): string {
  if (tone === 'emerald') return 'border-emerald-200 bg-emerald-50';
  if (tone === 'amber') return 'border-amber-200 bg-amber-50';
  if (tone === 'red') return 'border-red-200 bg-red-50';
  return 'border-gray-200';
}

export default function LookaheadClient({ tasks, daysAhead }: Props) {
  const [filterReady, setFilterReady] = useState<'all' | 'incomplete' | 'notReady'>('all');
  const [days, setDays] = useState<number>(daysAhead);

  const filtered = useMemo(() => {
    let list = tasks;
    if (days !== daysAhead) {
      const today = new Date();
      const horizon = new Date();
      horizon.setUTCDate(today.getUTCDate() + days);
      const isoH = horizon.toISOString().slice(0, 10);
      list = list.filter(t => t.start_date <= isoH);
    }
    if (filterReady === 'incomplete') list = list.filter(t => t.progress_pct < 100);
    if (filterReady === 'notReady') {
      list = list.filter(t => readinessScore(t.readiness) < 100);
    }
    return list;
  }, [tasks, filterReady, days, daysAhead]);

  const summary = useMemo(() => summarizeReadiness(filtered), [filtered]);
  const groups = useMemo(() => groupByWeek(filtered), [filtered]);

  function exportCsv() {
    if (filtered.length === 0) { toast.info('Tidak ada data'); return; }
    const header = 'Week,WBS,Name,Start,Finish,Durasi,Pct,PIC,Material,Alat,Tenaga,Score';
    const lines: string[] = [header];
    const esc = (v: any) => {
      const s = v === null || v === undefined ? '' : String(v);
      return '"' + s.replace(/"/g, '""') + '"';
    };
    for (const g of groups) {
      for (const t of g.tasks) {
        lines.push([
          esc(g.week_label),
          esc(t.wbs),
          esc(t.name),
          esc(t.start_date),
          esc(t.finish_date),
          String(t.duration),
          String(t.progress_pct),
          esc(t.assignee ?? ''),
          t.readiness.material ? 'Y' : 'N',
          t.readiness.alat ? 'Y' : 'N',
          t.readiness.tenaga ? 'Y' : 'N',
          String(readinessScore(t.readiness)),
        ].join(','));
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lookahead-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Horizon</label>
          <select
            className="rounded-md border px-3 py-2 text-sm"
            value={days}
            onChange={e => setDays(Number(e.target.value))}
          >
            <option value={7}>7 hari</option>
            <option value={14}>14 hari</option>
            <option value={21}>21 hari</option>
            <option value={30}>30 hari</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Filter</label>
          <select
            className="rounded-md border px-3 py-2 text-sm"
            value={filterReady}
            onChange={e => setFilterReady(e.target.value as any)}
          >
            <option value="all">Semua</option>
            <option value="incomplete">Belum selesai</option>
            <option value="notReady">Belum siap (readiness kurang dari 100 persen)</option>
          </select>
        </div>
        <button
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="rounded-md border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
        >
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Total" value={summary.total} />
        <Stat label="Siap 100%" value={summary.ready100} tone="emerald" />
        <Stat label="Partial" value={summary.partial} tone="amber" />
        <Stat label="Belum Siap" value={summary.notReady} tone="red" />
      </div>

      {groups.length === 0 && (
        <div className="rounded-lg border bg-white p-8 text-center text-sm text-gray-500">
          Tidak ada task dalam horizon {days} hari.
        </div>
      )}
      {groups.map(g => (
        <div key={g.week_label} className="overflow-hidden rounded-lg border bg-white">
          <div className="flex items-center justify-between border-b bg-gray-50 px-4 py-2">
            <div className="text-sm font-semibold">
              {g.week_label} <span className="text-gray-500">({fmtDate(g.week_start)} - {fmtDate(g.week_end)})</span>
            </div>
            <div className="text-xs text-gray-500">{g.tasks.length} task</div>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">WBS</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Start</th>
                <th className="px-3 py-2">Finish</th>
                <th className="px-3 py-2 text-right">Pct</th>
                <th className="px-3 py-2">PIC</th>
                <th className="px-3 py-2">Readiness</th>
              </tr>
            </thead>
            <tbody>
              {g.tasks.map(t => (
                <tr key={t.id} className="border-t hover:bg-gray-50">
                  <td className="px-3 py-2 font-mono text-xs">{t.wbs}</td>
                  <td className="px-3 py-2">
                    {t.name}
                    {t.is_critical && (
                      <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] text-red-700">CRIT</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs">{t.start_date}</td>
                  <td className="px-3 py-2 text-xs">{t.finish_date}</td>
                  <td className="px-3 py-2 text-right font-mono">{t.progress_pct}%</td>
                  <td className="px-3 py-2 text-xs">{t.assignee ?? '-'}</td>
                  <td className="px-3 py-2">
                    <ReadinessCell taskId={t.id} value={t.readiness} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value, tone = 'gray' }: { label: string; value: number; tone?: string }) {
  return (
    <div className={'rounded-lg border p-3 ' + statBoxClass(tone)}>
      <div className="text-xs text-gray-600">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
    </div>
  );
}