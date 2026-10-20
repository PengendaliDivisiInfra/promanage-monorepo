'use client';

import { useState, useTransition } from 'react';
import { Loader2, Lock, Unlock, Snowflake, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { freezeEvmSnapshot, unfreezeEvmSnapshot } from '@/app/actions/snapshot-freeze';
import type { EvmSnapshotRow } from '@/lib/ipmr/types-snapshot';

interface Props {
  projectId: string;
  rows: EvmSnapshotRow[];
  currentMonth: string;
}

function fmtRp(n: number): string {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}
function fmtIdx(v: number | null): string {
  if (v === null || !isFinite(v)) return '--';
  return v.toFixed(3);
}

export function SnapshotFreezePanel({ projectId, rows, currentMonth }: Props) {
  const [pending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const handleFreeze = (monthKey: string) => {
    if (busyKey) return;
    setBusyKey(monthKey);
    startTransition(async () => {
      const res = await freezeEvmSnapshot(projectId, monthKey);
      if (res.ok) {
        toast.success('Snapshot ' + monthKey + ' berhasil di-freeze');
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal freeze');
      }
      setBusyKey(null);
    });
  };

  const handleUnfreeze = (monthKey: string) => {
    if (busyKey) return;
    if (!confirm('Unfreeze snapshot ' + monthKey + '? Hanya owner/admin yang boleh.')) return;
    setBusyKey(monthKey);
    startTransition(async () => {
      const res = await unfreezeEvmSnapshot(projectId, monthKey);
      if (res.ok) {
        toast.success('Snapshot ' + monthKey + ' di-unfreeze');
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal unfreeze');
      }
      setBusyKey(null);
    });
  };

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-card p-8 text-center">
        <Snowflake className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-2 text-sm font-medium">Belum ada snapshot EVM</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Snapshot akan otomatis terekam saat membuka halaman Dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-white">
      <table className="w-full text-xs">
        <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
          <tr>
            <th className="px-3 py-2 text-left font-semibold">Bulan</th>
            <th className="px-3 py-2 text-right font-semibold">EV</th>
            <th className="px-3 py-2 text-right font-semibold">PV</th>
            <th className="px-3 py-2 text-right font-semibold">AC</th>
            <th className="px-3 py-2 text-right font-semibold">SPI</th>
            <th className="px-3 py-2 text-right font-semibold">CPI</th>
            <th className="px-3 py-2 text-center font-semibold w-32">Status</th>
            <th className="px-3 py-2 text-right font-semibold w-32">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isCurrent = r.month_key === currentMonth;
            const canFreeze = !r.is_frozen && !isCurrent;
            return (
              <tr key={r.id} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-3 py-1.5 font-mono font-semibold">
                  {r.month_key}
                  {isCurrent && <span className="ml-2 text-[10px] text-blue-600">(bulan ini)</span>}
                </td>
                <td className="px-3 py-1.5 text-right font-mono">{fmtRp(r.ev)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmtRp(r.pv)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmtRp(r.ac)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmtIdx(r.spi)}</td>
                <td className="px-3 py-1.5 text-right font-mono">{fmtIdx(r.cpi)}</td>
                <td className="px-3 py-1.5 text-center">
                  {r.is_frozen ? (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      <Lock className="h-3 w-3" /> Frozen
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      <Unlock className="h-3 w-3" /> Open
                    </span>
                  )}
                </td>
                <td className="px-3 py-1.5 text-right">
                  {canFreeze && (
                    <Button size="sm" variant="default" onClick={() => handleFreeze(r.month_key)} disabled={!!busyKey} className="gap-1 h-6 text-[10px] px-2">
                      {busyKey === r.month_key ? <Loader2 className="h-3 w-3 animate-spin" /> : <Snowflake className="h-3 w-3" />}
                      Freeze
                    </Button>
                  )}
                  {r.is_frozen && (
                    <Button size="sm" variant="outline" onClick={() => handleUnfreeze(r.month_key)} disabled={!!busyKey} className="gap-1 h-6 text-[10px] px-2">
                      {busyKey === r.month_key ? <Loader2 className="h-3 w-3 animate-spin" /> : <Unlock className="h-3 w-3" />}
                      Unfreeze
                    </Button>
                  )}
                  {isCurrent && !r.is_frozen && (
                    <span className="text-[10px] text-muted-foreground">Bulan berjalan</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}