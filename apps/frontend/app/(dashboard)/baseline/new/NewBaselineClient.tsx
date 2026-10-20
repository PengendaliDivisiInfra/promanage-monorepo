'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { saveBaseline } from '@/app/actions/baseline';

interface Props {
  projectId: string;
  projectName: string;
  usedSlots: number[];
  defaultSlot: number;
}

export function NewBaselineClient({ projectId, projectName, usedSlots, defaultSlot }: Props) {
  const [slot, setSlot] = useState<number>(defaultSlot);
  const [name, setName] = useState(`Baseline #${defaultSlot}`);
  const [description, setDescription] = useState('');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleSave = () => {
    if (!name.trim()) {
      toast.error('Nama wajib diisi');
      return;
    }

    if (usedSlots.includes(slot)) {
      if (!confirm(`Slot #${slot} sudah dipakai. Timpa?`)) return;
    }

    startTransition(async () => {
      const res = await saveBaseline(projectId, slot, name.trim(), description.trim() || undefined);
      if (res.ok) {
        toast.success(`Baseline disimpan (${res.task_count} task)`);
        router.push('/baseline');
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal simpan');
      }
    });
  };

  return (
    <div className="border rounded-lg p-6 bg-white space-y-4 max-w-2xl">
      <div>
        <label className="text-xs font-medium text-gray-700 block mb-1">
          Slot (1-5)
        </label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setSlot(n)}
              className={`w-12 h-12 rounded-md border-2 text-sm font-semibold transition-all ${
                slot === n
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : usedSlots.includes(n)
                  ? 'border-amber-300 bg-amber-50 text-amber-700'
                  : 'border-gray-200 hover:border-gray-300 text-gray-700'
              }`}
              title={usedSlots.includes(n) ? `Slot #${n} sudah dipakai` : `Slot kosong`}
            >
              #{n}
            </button>
          ))}
        </div>
        <div className="text-[10px] text-gray-500 mt-1">
          {usedSlots.length > 0
            ? `Terpakai: ${usedSlots.map((s) => '#' + s).join(', ')}`
            : 'Semua slot masih kosong'}
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-gray-700 block mb-1">
          Nama Baseline
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Baseline Awal Proyek"
          className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </div>

      <div>
        <label className="text-xs font-medium text-gray-700 block mb-1">
          Deskripsi (opsional)
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Snapshot jadwal sebelum perubahan..."
          rows={3}
          className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
        />
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-md p-3 text-xs text-blue-800">
        Snapshot akan menyimpan <strong>semua task</strong> saat ini: jadwal, durasi, biaya,
        progress. Berguna untuk membandingkan rencana vs aktual di kemudian hari.
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={() => router.back()} disabled={isPending}>
          Batal
        </Button>
        <Button onClick={handleSave} disabled={isPending || !name.trim()}>
          {isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
          Simpan Baseline
        </Button>
      </div>
    </div>
  );
}