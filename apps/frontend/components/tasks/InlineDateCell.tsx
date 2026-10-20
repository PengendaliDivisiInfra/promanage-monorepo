'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { toast } from 'sonner';
import { updateTask } from '@/app/actions/tasks';
import { Loader2 } from 'lucide-react';

type Props = {
  value: string | null;
  taskId: string;
  fieldName: 'start_date' | 'finish_date';
  onSaved?: () => void;
};

function toIsoDate(v: string | null | undefined): string {
  if (!v) return '';
  // Handle ISO atau timestamp
  const s = String(v);
  return s.length >= 10 ? s.slice(0, 10) : '';
}

function fmtDisplay(iso: string): string {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function InlineDateCell({ value, taskId, fieldName, onSaved }: Props) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState<string>(toIsoDate(value));
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync kalau parent value berubah
  useEffect(() => {
    setLocal(toIsoDate(value));
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editing]);

  function save(newValue: string) {
    if (!newValue || newValue === toIsoDate(value)) {
      setEditing(false);
      return;
    }
    startTransition(async () => {
      const res = await updateTask(taskId, { [fieldName]: newValue });
      if (!res.ok) {
        toast.error(res.error || 'Gagal simpan tanggal');
        setLocal(toIsoDate(value)); // rollback
        setEditing(false);
        return;
      }
      toast.success('Tanggal disimpan - Gantt auto-update');
      onSaved?.();
      setEditing(false);
    });
  }

  function cancel() {
    setLocal(toIsoDate(value));
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          type="date"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={() => save(local)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.currentTarget.blur(); }
            else if (e.key === 'Escape') { cancel(); }
          }}
          disabled={pending}
          className="font-mono text-[11px] rounded border px-1 py-0.5 w-[110px] bg-white"
        />
        {pending && <Loader2 className="h-3 w-3 animate-spin text-gray-400" />}
      </div>
    );
  }

  return (
    <span
      onClick={() => setEditing(true)}
      className="font-mono text-[11px] cursor-pointer hover:bg-blue-50 rounded px-1 py-0.5 inline-block min-w-[70px]"
      title="Klik untuk edit"
    >
      {fmtDisplay(local) || '-'}
    </span>
  );
}