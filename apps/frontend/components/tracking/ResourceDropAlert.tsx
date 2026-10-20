'use client';

import { AlertOctagon, TrendingDown } from 'lucide-react';

type Alert = {
  taskId: string;
  taskCode: string;
  taskName: string;
  firstDate: string;
  lastDate: string;
  dropPct: number;
  baselineAvg: number;
  capacityAvg: number;
};

type Props = { alerts: Alert[] };

export function ResourceDropAlert({ alerts }: Props) {
  if (alerts.length === 0) return null;

  const fmt = (n: number) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });

  return (
    <div className="border border-amber-200 rounded-lg overflow-hidden bg-white">
      <div className="bg-amber-50 px-4 py-2 flex items-center gap-2 border-b border-amber-200">
        <AlertOctagon className="h-4 w-4 text-amber-700" />
        <span className="font-semibold text-sm text-amber-800">
          Resource Drop Alert - {alerts.length} task di bawah garis aman baseline
        </span>
      </div>
      <div className="p-3 space-y-2">
        {alerts.map((a) => (
          <div
            key={a.taskId}
            className="flex items-start gap-3 rounded border border-amber-100 bg-amber-50/40 p-2.5"
          >
            <TrendingDown className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs">
              <div className="font-semibold text-gray-800">
                <span className="font-mono text-[10px] text-amber-700 mr-2">
                  {a.taskCode}
                </span>
                {a.taskName}
              </div>
              <div className="text-[11px] text-gray-600 mt-0.5">
                Kapasitas turun <strong>{a.dropPct.toFixed(1)}%</strong> di bawah
                baseline (dari {fmt(a.baselineAvg)} ke {fmt(a.capacityAvg)} per hari)
              </div>
              <div className="text-[10px] text-gray-500 mt-0.5">
                Periode: {a.firstDate} s/d {a.lastDate}
              </div>
            </div>
          </div>
        ))}
        <div className="text-[11px] text-amber-800 mt-2 px-1">
          Aksi: tambah resource / lembur / review produktivitas alat. Hindari assign
          target melebihi kapasitas aktual.
        </div>
      </div>
    </div>
  );
}