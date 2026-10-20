'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { updateActualVolume } from '@/app/actions/daily-target';

type Props = {
  targetId: string;
  taskCode: string;
  taskName: string;
  date: string;
  targetVolume: number;
  currentActual: number | null;
  volumeUnit: string | null;
  onClose: () => void;
};

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-');
  const dt = new Date(Number(y), Number(m) - 1, Number(d));
  const names = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return names[dt.getDay()] + ', ' + d + '/' + m + '/' + y;
}

export function ActualVolumeDialog({
  targetId,
  taskCode,
  taskName,
  date,
  targetVolume,
  currentActual,
  volumeUnit,
  onClose,
}: Props) {
  const [value, setValue] = useState<number>(currentActual ?? 0);
  const [pending, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      const res = await updateActualVolume(targetId, value);
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal simpan');
        return;
      }
      toast.success('Aktual tersimpan');
      onClose();
    });
  }

  function handleClear() {
    setValue(0);
  }

  const ratio = targetVolume > 0 ? (value / targetVolume) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-background p-6 shadow-xl">
        <h2 className="text-lg font-semibold">Input Volume Aktual</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {taskCode} - {taskName}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{fmtDate(date)}</p>

        <div className="mt-4 space-y-3">
          <div className="rounded border bg-blue-50 p-2 text-xs text-blue-800">
            <div>
              <strong>Target hari ini:</strong>{' '}
              {targetVolume.toFixed(2)} {volumeUnit || 'unit'}
            </div>
            {value > 0 && (
              <div className="mt-0.5">
                <strong>Progress:</strong> {ratio.toFixed(1)}% dari target
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium">
              Volume Aktual ({volumeUnit || 'unit'})
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="mt-1 w-full rounded border px-2 py-1 text-sm"
              autoFocus
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[0.25, 0.5, 0.75, 1.0].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setValue(Number((targetVolume * r).toFixed(2)))}
                className="rounded border px-2 py-1 text-[11px] hover:bg-gray-50"
              >
                {r * 100}% dari target
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex justify-between gap-2">
          <button
            onClick={handleClear}
            className="rounded border px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
            disabled={pending}
          >
            Reset ke 0
          </button>
          <div className="flex gap-2">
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
    </div>
  );
}