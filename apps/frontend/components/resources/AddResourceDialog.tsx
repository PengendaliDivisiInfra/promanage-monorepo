'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { addManualResource } from '@/app/actions/resources';

type Props = { projectId: string; onClose: () => void };

export function AddResourceDialog({ projectId, onClose }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'upah' | 'bahan' | 'alat'>('upah');
  const [unit, setUnit] = useState('OH');
  const [rate, setRate] = useState<number>(0);
  const [source, setSource] = useState<'manual' | 'sewa' | 'jasa'>('manual');
  const [pending, startTransition] = useTransition();

  function handleSave() {
    if (!name.trim()) {
      toast.error('Nama wajib diisi');
      return;
    }
    startTransition(async () => {
      const res = await addManualResource({
        projectId,
        name: name.trim(),
        category,
        unit,
        stdRate: rate,
        source,
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal');
        return;
      }
      toast.success('Resource ditambahkan');
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-background p-6 shadow-xl">
        <h2 className="text-lg font-semibold">Tambah Resource Manual</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Untuk item non-AHSP: sewa alat, jasa, material khusus.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-sm font-medium">Nama</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded border px-2 py-1 text-sm"
              placeholder="Misal: Sewa Pompa 3 inch"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'upah' | 'bahan' | 'alat')}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              >
                <option value="upah">Upah</option>
                <option value="bahan">Bahan</option>
                <option value="alat">Alat</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium">Satuan</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium">Harga Satuan</label>
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Sumber</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as 'manual' | 'sewa' | 'jasa')}
                className="mt-1 w-full rounded border px-2 py-1 text-sm"
              >
                <option value="manual">Manual</option>
                <option value="sewa">Sewa</option>
                <option value="jasa">Jasa</option>
              </select>
            </div>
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