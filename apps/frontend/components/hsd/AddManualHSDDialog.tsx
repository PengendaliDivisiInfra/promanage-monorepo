'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { createManualProjectHSD } from '@/app/actions/hsd';
import { Button } from '@/components/ui/button';

interface Props {
  projectId: string;
  projectName: string;
}

const CATEGORIES = ['Upah', 'Bahan', 'Alat'] as const;
type Category = typeof CATEGORIES[number];

const PREFIX: Record<Category, string> = { Upah: 'L', Bahan: 'M', Alat: 'E' };

export function AddManualHSDDialog({ projectId, projectName }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const [category, setCategory] = useState<Category>('Upah');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('OH');
  const [basePrice, setBasePrice] = useState('');
  const [actualPrice, setActualPrice] = useState('');

  const reset = () => {
    setCategory('Upah');
    setCode('');
    setName('');
    setUnit('OH');
    setBasePrice('');
    setActualPrice('');
  };

  const autoCode = () => {
    const prefix = PREFIX[category];
    setCode(`${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}`);
  };

  const handleSubmit = () => {
    if (!code.trim() || !name.trim()) {
      toast.error('Kode dan nama wajib diisi');
      return;
    }
    startTransition(async () => {
      const res = await createManualProjectHSD({
        projectId,
        category,
        code: code.trim(),
        name: name.trim(),
        unit: unit.trim() || 'unit',
        base_price: Number(basePrice) || 0,
        actual_price: actualPrice ? Number(actualPrice) : undefined,
      });
      if (res.ok) {
        toast.success(`HSD "${res.code}" ditambahkan ke proyek ini`);
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal tambah HSD');
      }
    });
  };

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} size="sm">
        <Plus className="mr-1.5 h-4 w-4" />
        Tambah HSD Manual
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => !pending && setOpen(false)} />
      <div className="relative z-10 w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h3 className="text-base font-bold">Tambah HSD Manual</h3>
            <p className="text-[11px] text-muted-foreground">
              Proyek: {projectName} — HSD ini hanya terlihat di proyek ini
            </p>
          </div>
          <button
            type="button"
            onClick={() => !pending && setOpen(false)}
            className="text-gray-400 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div>
            <label className="block text-xs font-medium mb-1">Kategori *</label>
            <div className="flex gap-1 rounded-md border p-0.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCategory(c);
                    setUnit(c === 'Upah' ? 'OH' : c === 'Bahan' ? 'm3' : 'Jam');
                  }}
                  className={
                    'flex-1 rounded px-2 py-1.5 text-xs font-medium transition-colors ' +
                    (category === c ? 'bg-primary text-primary-foreground' : 'hover:bg-gray-100 text-gray-600')
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Kode *</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder={`${PREFIX[category]}-001`}
                className="flex-1 rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <button
                type="button"
                onClick={autoCode}
                className="rounded-md border px-2 text-[10px] hover:bg-gray-50"
                title="Auto-generate kode"
              >
                Auto
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Nama HSD *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. Pekerja terampil"
              className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-md border px-2 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium mb-1">Harga Dasar (Rp)</label>
              <input
                type="number"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-md border px-2 py-2 text-sm text-right"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Harga Aktual (Rp) — opsional</label>
            <input
              type="number"
              value={actualPrice}
              onChange={(e) => setActualPrice(e.target.value)}
              placeholder="Kalau kosong, pakai harga dasar"
              className="w-full rounded-md border px-3 py-2 text-sm text-right"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t px-4 py-3">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={pending}>
            {pending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Simpan
          </Button>
        </div>
      </div>
    </div>
  );
}