'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { updateTask } from '@/app/actions/tasks';
import { cn } from '@/lib/utils';

interface Props {
  taskId: string;
  field: string;
  value: string | null;
  placeholder?: string;
  className?: string;
  align?: 'left' | 'right' | 'center';
  disabled?: boolean;
  onSaved?: () => void;
}

export function EditableTextCell({
  taskId, field, value, placeholder, className, align = 'left', disabled, onSaved,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState(value || '');
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  useEffect(() => { setLocal(value || ''); }, [value]);
  useEffect(() => {
    if (editing && ref.current) { ref.current.focus(); ref.current.select(); }
  }, [editing]);

  function save() {
    if (savingRef.current) return;
    const next = local.trim();
    if (next === (value || '').trim()) { setEditing(false); return; }
    savingRef.current = true;
    startTransition(async () => {
      const res = await updateTask(taskId, { [field]: next || null } as any);
      if (!res.ok) {
        toast.error(res.error || 'Gagal simpan');
        setLocal(value || '');
      } else {
        onSaved?.();
      }
      setEditing(false);
      savingRef.current = false;
    });
  }

  function cancel() { setLocal(value || ''); setEditing(false); }

  if (disabled) {
    return <span className={cn('px-1 py-0.5 inline-block', !value && 'text-gray-300 italic', className)}>{value || placeholder || '-'}</span>;
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1 w-full">
        <input
          ref={ref}
          type="text"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save(); }
            else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
          }}
          className={cn(
            'w-full bg-white rounded border border-blue-300 px-1 py-0.5 text-[12px] outline-none focus:ring-1 focus:ring-blue-400',
            align === 'right' && 'text-right',
            align === 'center' && 'text-center',
          )}
          disabled={pending}
        />
        {pending && <Loader2 className="h-3 w-3 animate-spin text-gray-400" />}
      </div>
    );
  }

  return (
    <span
      onClick={() => ref.current?.focus()}
      onDoubleClick={() => setEditing(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); setEditing(true); }
      }}
      tabIndex={0}
      className={cn(
        'cursor-text hover:bg-blue-50 rounded px-1 py-0.5 block w-full min-h-[20px] focus:outline-none focus:ring-1 focus:ring-blue-400',
        !value && 'text-gray-300 italic',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        className,
      )}
      title="Klik 2x / Enter / F2 untuk edit"
    >
      {value || placeholder || '-'}
    </span>
  );
}