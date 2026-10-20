'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { ProgressInputDialog } from './ProgressInputDialog';
import type { EvmTaskOutput } from '@/lib/tracking/evm';

export type TrackingRow = {
  id: string;
  task_code: string;
  name: string;
  wbs: string;
  outline_level: number;
  is_summary: boolean;
  start_date: string | null;
  finish_date: string | null;
  duration_days: number;
  expected: number;
  progress_pct: number;
  variance: number;
  status: string;
  statusColor: string;
  volume: number | null;
  volume_unit: string | null;
};

type Props = {
  rows: TrackingRow[];
  evmMap: Map<string, EvmTaskOutput>;
};

function compareWbs(a: string, b: string): number {
  const pa = a.split('.').map((p) => parseInt(p, 10) || 0);
  const pb = b.split('.').map((p) => parseInt(p, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? -1;
    const vb = pb[i] ?? -1;
    if (va !== vb) return va - vb;
  }
  return 0;
}

function fmtNum(n: number, dec = 2) {
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: dec });
}

export function TrackingTable({ rows, evmMap }: Props) {
  const [editing, setEditing] = useState<TrackingRow | null>(null);

  const sorted = [...rows].sort((a, b) => compareWbs(a.wbs || '', b.wbs || ''));

  return (
    <>
      <div className="border rounded-md overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-center px-2 py-2 font-semibold w-12">Update</th>
                <th className="text-left px-3 py-2 font-semibold w-20">Kode</th>
                <th className="text-left px-3 py-2 font-semibold">Nama Task</th>
                <th className="text-right px-3 py-2 font-semibold w-20">Bobot</th>
                <th className="text-right px-3 py-2 font-semibold w-24">Volume</th>
                <th className="text-left px-3 py-2 font-semibold w-24">Start</th>
                <th className="text-left px-3 py-2 font-semibold w-24">Finish</th>
                <th className="text-right px-3 py-2 font-semibold w-14">Durasi</th>
                <th className="text-right px-3 py-2 font-semibold w-16">PV</th>
                <th className="text-right px-3 py-2 font-semibold w-16">EV</th>
                <th className="text-right px-3 py-2 font-semibold w-20">SV</th>
                <th className="text-left px-3 py-2 font-semibold w-24">Status</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={12} className="text-center py-10 text-gray-400">
                    Belum ada task di project ini
                  </td>
                </tr>
              ) : (
                sorted.map((r) => {
                  const evm = evmMap.get(r.id);
                  const included = evm?.included_in_evm ?? false;
                  const indent = Math.max(0, Number(r.outline_level) || 0);
                  const svColor =
                    !evm || Math.abs(evm.sv) < 0.5
                      ? 'text-gray-500'
                      : evm.sv > 0
                        ? 'text-emerald-600'
                        : 'text-red-600';
                  const rowClass = r.is_summary
                    ? 'border-b bg-gray-50 font-semibold'
                    : 'border-b last:border-0 hover:bg-blue-50 cursor-pointer';

                  return (
                    <tr
                      key={r.id}
                      className={rowClass}
                      onClick={() => setEditing(r)}
                    >
                      <td className="px-2 py-1.5 text-center">
                        {!r.is_summary && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditing(r);
                            }}
                            className="rounded border border-blue-200 bg-blue-50 p-1 hover:bg-blue-100"
                            title="Update progress"
                          >
                            <Pencil className="h-3 w-3 text-blue-600" />
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[10px] text-blue-600">
                        {r.task_code}
                      </td>
                      <td
                        className="px-3 py-1.5 truncate max-w-sm"
                        style={{ paddingLeft: 12 + indent * 16 + 'px' }}
                        title={r.name}
                      >
                        {r.name}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        {included ? fmtNum(evm!.weight) + '%' : '-'}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-gray-700">
                        {r.volume != null && r.volume > 0 ? (
                          <>
                            {fmtNum(r.volume)}{' '}
                            <span className="text-gray-500 text-[10px]">
                              {r.volume_unit || ''}
                            </span>
                          </>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-gray-600">
                        {r.start_date || '-'}
                      </td>
                      <td className="px-3 py-1.5 text-gray-600">
                        {r.finish_date || '-'}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        {r.duration_days || 0}d
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-gray-500">
                        {included ? fmtNum(evm!.pv) : '-'}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        {included ? fmtNum(evm!.ev) : '-'}
                      </td>
                      <td
                        className={
                          'px-3 py-1.5 text-right font-mono ' + svColor
                        }
                      >
                        {included
                          ? (evm!.sv >= 0 ? '+' : '') + fmtNum(evm!.sv)
                          : '-'}
                      </td>
                      <td className="px-3 py-1.5">
                        <span
                          className={
                            'text-[10px] px-1.5 py-0.5 rounded font-medium ' +
                            r.statusColor
                          }
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t bg-blue-50 px-3 py-2 text-[11px] text-blue-700 font-medium">
          Klik baris leaf untuk update progress. Summary (tebal) = rollup dari
          sub-task.
        </div>
      </div>

      {editing && !editing.is_summary && (
        <ProgressInputDialog
          key={editing.id}
          taskId={editing.id}
          taskCode={editing.task_code}
          taskName={editing.name}
          currentPct={editing.progress_pct}
          taskVolume={editing.volume}
          volumeUnit={editing.volume_unit}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}