'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { recordProgress } from '@/app/actions/tracking';

type Props = {
  taskId: string;
  taskCode: string;
  taskName: string;
  currentPct: number;
  taskVolume: number | null;
  volumeUnit: string | null;
  onClose: () => void;
};

function fmtNum(n: number, dec = 2) {
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: dec });
}

export function ProgressInputDialog({
  taskId,
  taskCode,
  taskName,
  currentPct,
  taskVolume,
  volumeUnit,
  onClose,
}: Props) {
  const hasVolume = taskVolume !== null && taskVolume > 0;
  const initPct = Math.max(0, Math.min(100, Number(currentPct) || 0));
  const [pct, setPct] = useState<number>(initPct);
  const [volumeActual, setVolumeActual] = useState<number>(
    hasVolume ? (initPct / 100) * (taskVolume as number) : 0,
  );
  const [notes, setNotes] = useState('');
  const [pending, startTransition] = useTransition();

  function handlePctChange(newPct: number) {
    const safe = Math.max(0, Math.min(100, newPct));
    setPct(safe);
    if (hasVolume) {
      const v = (safe / 100) * (taskVolume as number);
      setVolumeActual(Number(v.toFixed(4)));
    }
  }

  function handleVolumeChange(newVol: number) {
    const safe = Math.max(0, newVol);
    setVolumeActual(safe);
    if (hasVolume && (taskVolume as number) > 0) {
      const p = (safe / (taskVolume as number)) * 100;
      setPct(Math.max(0, Math.min(100, Math.round(p * 100) / 100)));
    }
  }

  function handleSave() {
    startTransition(async () => {
      const res = await recordProgress({
        taskId,
        progressPct: pct,
        volumeActual: hasVolume ? volumeActual : undefined,
        notes,
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal simpan');
        return;
      }
      toast.success('Progress tersimpan');
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-background p-6 shadow-xl">
        <h2 className="text-lg font-semibold">Update Progress</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {taskCode} - {taskName}
        </p>

        {!hasVolume && (
          <div className="mt-3 flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              Task ini belum punya volume target. Isi <strong>AHSP + Volume</strong> di{' '}
              <strong>Task Sheet</strong> dulu untuk unlock mode volume.
            </div>
          </div>
        )}

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-sm font-medium">Progress (%)</label>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={pct}
              onChange={(e) => handlePctChange(Number(e.target.value))}
              className="mt-1 w-full"
            />
            <input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={pct}
              onChange={(e) => handlePctChange(Number(e.target.value))}
              className="mt-1 w-28 rounded border px-2 py-1 text-sm"
            />
          </div>

          {hasVolume && (
            <div>
              <label className="block text-sm font-medium">
                Volume Aktual ({volumeUnit || 'unit'})
              </label>
              <input
                type="number"
                min={0}
                max={taskVolume as number}
                step="0.01"
                value={volumeActual}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Target: {fmtNum(taskVolume as number)} {volumeUnit || 'unit'}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium">Catatan (opsional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded border px-2 py-1 text-sm"
              placeholder="Misal: pekerjaan galian selesai, mulai pasangan..."
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded border px-3 py-1.5 text-sm"
            disabled={pending}
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            disabled={pending}
          >
            {pending ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}