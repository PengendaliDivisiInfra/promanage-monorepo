'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Check, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { updateProjectHSDPrice } from '@/app/actions/hsd';

interface Props {
  projectId: string;
  hsdId: string;
  currentPrice: number;
  hasOverride?: boolean;
}

const fmtRp = (v: number) =>
  v > 0 ? 'Rp ' + v.toLocaleString('id-ID', { maximumFractionDigits: 0 }) : '-';

export function EditableHSDPrice({ projectId, hsdId, currentPrice, hasOverride }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(currentPrice || 0));
  const [pending, startTransition] = useTransition();

  const save = () => {
    const price = Number(value) || 0;
    if (price === currentPrice) { setEditing(false); return; }
    startTransition(async () => {
      const res = await updateProjectHSDPrice({ projectId, hsdId, actual_price: price });
      if (res.ok) {
        toast.success(`Harga aktual disimpan — ${res.affected_tasks} task di-recompute`);
        setEditing(false);
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal simpan harga');
      }
    });
  };

  const cancel = () => {
    setValue(String(currentPrice || 0));
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1 justify-end">
        <input
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save(); }
            else if (e.key === 'Escape') cancel();
          }}
          className="w-28 h-6 rounded border border-blue-300 bg-white px-1 text-right text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
          autoFocus
          disabled={pending}
        />
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="text-green-600 hover:text-green-800"
          title="Simpan"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={pending}
          className="text-gray-500 hover:text-gray-700"
          title="Batal"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 justify-end group">
      <span className="font-mono text-xs">
        {currentPrice > 0 ? fmtRp(currentPrice) : <span className="text-gray-400">-</span>}
      </span>
      {hasOverride && currentPrice > 0 && (
        <span className="text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">OVR</span>
      )}
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="text-blue-500 hover:text-blue-700 ml-1 transition-opacity opacity-60 hover:opacity-100"
        title="Edit harga aktual (project override)"
      >
        <Pencil className="h-3 w-3" />
      </button>
    </div>
  );
}