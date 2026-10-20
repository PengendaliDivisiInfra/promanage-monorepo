'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Settings2, RefreshCw, Loader2 } from 'lucide-react';
import {
  computeProjectDailyTargets,
  updateProjectDailyConfig,
} from '@/app/actions/daily-target';
import type { DailyTargetMode, WorkDaysPattern } from '@/lib/tracking/daily-target-types';
import { getModeMeta } from '@/lib/tracking/daily-target-modes';

type Props = {
  projectId: string;
  initialWorkHours: number;
  initialEfficiency: number;
  initialPattern: WorkDaysPattern;
};

const MODES: { value: DailyTargetMode; label: string; hint: string }[] = [
  { value: 'baseline', label: 'Baseline', hint: 'Volume / hari kerja' },
  { value: 'capacity', label: 'Capacity', hint: 'Kapasitas resource' },
  { value: 'weighted', label: 'Weighted', hint: 'Bobot harian (Jumat/Sabtu)' },
  { value: 'recovery', label: 'Recovery', hint: 'Burn-down sisa' },
];

const PATTERNS: WorkDaysPattern[] = ['mon-fri', 'mon-sat', 'mon-sun'];

export function DailyTargetConfigBar({
  projectId,
  initialWorkHours,
  initialEfficiency,
  initialPattern,
}: Props) {
  const [hours, setHours] = useState<number>(initialWorkHours);
  const [eff, setEff] = useState<number>(initialEfficiency);
  const [pattern, setPattern] = useState<WorkDaysPattern>(initialPattern);
  const [mode, setMode] = useState<DailyTargetMode>('baseline');
  const [showConfig, setShowConfig] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSaveConfig() {
    startTransition(async () => {
      const res = await updateProjectDailyConfig({
        projectId,
        workHoursPerDay: hours,
        efficiencyFactor: eff,
        workDaysPattern: pattern,
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal simpan config');
        return;
      }
      toast.success('Config tersimpan');
      setShowConfig(false);
    });
  }

  function handleCompute() {
    startTransition(async () => {
      const res = await computeProjectDailyTargets(projectId, mode);
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal hitung');
        return;
      }
      toast.success(
        res.tasks_processed + ' task diproses, ' + res.rows_created + ' baris target dibuat',
      );
    });
  }

  return (
    <div className="border rounded-lg bg-white p-3 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="text-xs font-semibold uppercase text-gray-600 mr-2">Mode:</div>
        <div className="flex items-center gap-1 rounded-md border p-0.5">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              title={m.hint}
              onClick={() => setMode(m.value)}
              className={
                'px-3 py-1.5 text-xs font-medium rounded transition-colors ' +
                (mode === m.value
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-gray-100 text-gray-600')
              }
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs hover:bg-gray-50"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Config
          </button>
          <button
            type="button"
            onClick={handleCompute}
            disabled={pending}
            className="inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Hitung Target
          </button>
        </div>
      </div>

      {/* Formula info untuk mode aktif */}
      {(() => {
        const meta = getModeMeta(mode);
        return (
          <div className="rounded border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
            <div className="flex items-center gap-2">
              <span className="font-semibold">{meta.label}</span>
              <span className="text-[10px] opacity-70">- {meta.short}</span>
            </div>
            <div className="mt-1 font-mono text-[11px] bg-white rounded px-2 py-1 border border-blue-100">
              {meta.formula}
            </div>
            <div className="mt-1 text-[10px] opacity-80">
              <span className="font-medium">Variabel:</span> {meta.variables}
            </div>
            <div className="mt-0.5 text-[10px] opacity-80">
              <span className="font-medium">Kapan dipakai:</span> {meta.when}
            </div>
          </div>
        );
      })()}

      {showConfig && (
        <div className="border-t pt-3 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-medium text-gray-600 mb-1">Jam Kerja / Hari</label>
            <input
              type="number"
              min={1}
              max={24}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="w-full rounded border px-2 py-1"
            />
          </div>
          <div>
            <label className="block font-medium text-gray-600 mb-1">
              Faktor Efisiensi ({(eff * 100).toFixed(0)}%)
            </label>
            <input
              type="range"
              min={0.5}
              max={1}
              step={0.05}
              value={eff}
              onChange={(e) => setEff(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <label className="block font-medium text-gray-600 mb-1">Pattern Kerja</label>
            <select
              value={pattern}
              onChange={(e) => setPattern(e.target.value as WorkDaysPattern)}
              className="w-full rounded border px-2 py-1"
            >
              <option value="mon-fri">Senin-Jumat</option>
              <option value="mon-sat">Senin-Sabtu</option>
              <option value="mon-sun">Senin-Minggu</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={pending}
              className="w-full rounded bg-emerald-600 px-3 py-1.5 text-white disabled:opacity-50"
            >
              Simpan Config
            </button>
          </div>
        </div>
      )}
    </div>
  );
}