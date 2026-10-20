'use client';

import { useState, useTransition, useEffect } from 'react';
import { toast } from 'sonner';
import { updateTask } from '@/app/actions/tasks';
import type { GanttTask } from '@/lib/gantt/types';

interface Props {
  task: GanttTask;
  onClose: () => void;
  onSaved?: () => void;
}

const CONSTRAINT_OPTIONS: Array<{ value: string; label: string; needDate: boolean; desc: string }> = [
  { value: 'ASAP', label: 'As Soon As Possible', needDate: false, desc: 'Mulai secepat mungkin (default)' },
  { value: 'MSO',  label: 'Must Start On',        needDate: true,  desc: 'Harus mulai pada tanggal' },
  { value: 'MFO',  label: 'Must Finish On',       needDate: true,  desc: 'Harus selesai pada tanggal' },
  { value: 'SNET', label: 'Start No Earlier Than', needDate: true, desc: 'Mulai tidak lebih awal dari' },
  { value: 'SNLT', label: 'Start No Later Than',  needDate: true,  desc: 'Mulai tidak lebih lambat dari' },
  { value: 'FNET', label: 'Finish No Earlier Than', needDate: true, desc: 'Selesai tidak lebih awal dari' },
  { value: 'FNLT', label: 'Finish No Later Than', needDate: true,  desc: 'Selesai tidak lebih lambat dari' },
];

export default function ConstraintDialog({ task, onClose, onSaved }: Props) {
  const [type, setType] = useState<string>(task.constraint_type || 'ASAP');
  const [date, setDate] = useState<string>(task.constraint_date || '');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [onClose]);

  const opt = CONSTRAINT_OPTIONS.find(o => o.value === type) || CONSTRAINT_OPTIONS[0];

  function save() {
    if (opt.needDate && !date) {
      toast.error('Tanggal wajib diisi untuk tipe ' + opt.label);
      return;
    }
    startTransition(async () => {
      const res = await updateTask(task.id, {
        constraint_type: type,
        constraint_date: opt.needDate ? date : null,
      } as any);
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal simpan');
        return;
      }
      toast.success('Constraint disimpan');
      onSaved?.();
      onClose();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="mb-4">
          <h2 className="text-lg font-semibold">Set Constraint</h2>
          <p className="text-xs text-gray-500">
            Task: <span className="font-mono">{task.task_code}</span> — {task.name}
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Tipe Constraint</label>
            <select
              className="w-full rounded-md border px-3 py-2 text-sm"
              value={type}
              onChange={e => setType(e.target.value)}
            >
              {CONSTRAINT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>
                  {o.value} — {o.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">{opt.desc}</p>
          </div>

          {opt.needDate && (
            <div>
              <label className="mb-1 block text-sm font-medium">Tanggal</label>
              <input
                type="date"
                className="w-full rounded-md border px-3 py-2 text-sm"
                value={date}
                onChange={e => setDate(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-md border px-4 py-2 text-sm hover:bg-gray-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {pending ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}