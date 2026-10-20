'use client';

import type { MilestoneRow } from '@/lib/tracking/types';

type Props = { milestones: MilestoneRow[] };

const STATUS_STYLES: Record<MilestoneRow['status'], string> = {
  planned: 'bg-gray-100 text-gray-700 border-gray-300',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-300',
  done: 'bg-green-50 text-green-700 border-green-300',
  late: 'bg-red-50 text-red-700 border-red-300',
};

const STATUS_LABELS: Record<MilestoneRow['status'], string> = {
  planned: 'Planned',
  in_progress: 'Berjalan',
  done: 'Selesai',
  late: 'Terlambat',
};

export function MilestoneTracker({ milestones }: Props) {
  if (!milestones.length) {
    return (
      <div className="rounded border border-dashed p-6 text-center text-sm text-muted-foreground">
        Belum ada milestone di project ini.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr className="text-left">
            <th className="px-3 py-2">Kode</th>
            <th className="px-3 py-2">Nama</th>
            <th className="px-3 py-2">Finish</th>
            <th className="px-3 py-2">Progress</th>
            <th className="px-3 py-2">Variance</th>
            <th className="px-3 py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {milestones.map((m) => (
            <tr key={m.id} className="border-t">
              <td className="px-3 py-2 font-mono text-xs">{m.task_code}</td>
              <td className="px-3 py-2">{m.name}</td>
              <td className="px-3 py-2 text-xs">
                {m.finish_date ? new Date(m.finish_date).toLocaleDateString('id-ID') : '-'}
              </td>
              <td className="px-3 py-2">{Number(m.progress_pct).toFixed(0)}%</td>
              <td className="px-3 py-2">
                {m.variance_days === 0
                  ? '-'
                  : (m.variance_days > 0 ? '+' : '') + m.variance_days + 'd'}
              </td>
              <td className="px-3 py-2">
                <span className={"inline-block rounded border px-2 py-0.5 text-xs " + STATUS_STYLES[m.status]}>
                  {STATUS_LABELS[m.status]}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
