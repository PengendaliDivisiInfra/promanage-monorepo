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
      <div className="border border-border/60 rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 border-b border-border/60">
              <tr>
                <th className="text-center px-3 py-3 font-semibold w-12 text-[10px] uppercase text-muted-foreground">Update</th>
                <th className="text-left px-3 py-3 font-semibold w-20 text-[10px] uppercase text-muted-foreground">Kode</th>
                <th className="text-left px-3 py-3 font-semibold text-[10px] uppercase text-muted-foreground">Nama Task</th>
                <th className="text-right px-3 py-3 font-semibold w-20 text-[10px] uppercase text-muted-foreground">Bobot</th>
                <th className="text-right px-3 py-3 font-semibold w-24 text-[10px] uppercase text-muted-foreground">Volume</th>
                <th className="text-left px-3 py-3 font-semibold w-24 text-[10px] uppercase text-muted-foreground">Start</th>
                <th className="text-left px-3 py-3 font-semibold w-24 text-[10px] uppercase text-muted-foreground">Finish</th>
                <th className="text-right px-3 py-3 font-semibold w-14 text-[10px] uppercase text-muted-foreground">Durasi</th>
                <th className="text-right px-3 py-3 font-semibold w-16 text-[10px] uppercase text-muted-foreground">PV</th>
                <th className="text-right px-3 py-3 font-semibold w-16 text-[10px] uppercase text-muted-foreground">EV</th>
                <th className="text-right px-3 py-3 font-semibold w-20 text-[10px] uppercase text-muted-foreground">SV</th>
                <th className="text-left px-3 py-3 font-semibold w-24 text-[10px] uppercase text-muted-foreground">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={12} className="text-center py-10 text-muted-foreground">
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
                      ? 'text-muted-foreground'
                      : evm.sv > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400';
                  const rowClass = r.is_summary
                    ? 'bg-muted/30 font-semibold'
                    : 'hover:bg-muted/30 transition-colors cursor-pointer';

                  return (
                    <tr
                      key={r.id}
                      className={rowClass}
                      onClick={() => setEditing(r)}
                    >
                      <td className="px-3 py-2 text-center">
                        {!r.is_summary && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditing(r);
                            }}
                            className="rounded border border-blue-500/20 bg-blue-500/10 p-1 hover:bg-blue-500/20"
                            title="Update progress"
                          >
                            <Pencil className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-blue-600 dark:text-blue-400">
                        {r.task_code}
                      </td>
                      <td
                        className="px-3 py-2 truncate max-w-sm text-foreground"
                        style={{ paddingLeft: 12 + indent * 16 + 'px' }}
                        title={r.name}
                      >
                        {r.name}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {included ? fmtNum(evm!.weight) + '%' : '-'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground/80">
                        {r.volume != null && r.volume > 0 ? (
                          <>
                            {fmtNum(r.volume)}{' '}
                            <span className="text-muted-foreground text-[10px]">
                              {r.volume_unit || ''}
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground font-mono">
                        {r.start_date || '-'}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground font-mono">
                        {r.finish_date || '-'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {r.duration_days || 0}d
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        {included ? fmtNum(evm!.pv) : '-'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {included ? fmtNum(evm!.ev) : '-'}
                      </td>
                      <td className={'px-3 py-2 text-right font-mono tabular-nums ' + svColor}>
                        {included ? (evm!.sv >= 0 ? '+' : '') + fmtNum(evm!.sv) : '-'}
                      </td>
                      <td className="px-3 py-2">
                        <span className={'text-[10px] px-2 py-0.5 rounded-md font-medium border border-border/50 ' + r.statusColor}>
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
        <div className="border-t border-border/60 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
          Klik baris leaf untuk update progress. Summary (tebal) = rollup dari sub-task.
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