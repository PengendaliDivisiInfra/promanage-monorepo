'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { updateTask } from '@/app/actions/tasks';
import { cn } from '@/lib/utils';

interface Props {
  taskId: string;
  field: string;
  value: number | null;
  min?: number;
  max?: number;
  step?: number;
  isInteger?: boolean;
  className?: string;
  disabled?: boolean;
  formatDisplay?: (v: number | null) => string;
  suffix?: string;
  onSaved?: () => void;
}

export function EditableNumberCell({
  taskId, field, value, min, max, step = 1, isInteger, className, disabled, formatDisplay, suffix, onSaved,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState<string>(value == null ? '' : String(value));
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);

  useEffect(() => { setLocal(value == null ? '' : String(value)); }, [value]);
  useEffect(() => {
    if (editing && ref.current) { ref.current.focus(); ref.current.select(); }
  }, [editing]);

  function save() {
    if (savingRef.current) return;
    const num = isInteger ? parseInt(local, 10) : parseFloat(local);
    if (!isFinite(num)) { setLocal(value == null ? '' : String(value)); setEditing(false); return; }
    let clamped = num;
    if (min != null && clamped < min) clamped = min;
    if (max != null && clamped > max) clamped = max;
    if (clamped === Number(value)) { setEditing(false); return; }
    savingRef.current = true;
    startTransition(async () => {
      const res = await updateTask(taskId, { [field]: clamped } as any);
      if (!res.ok) { toast.error(res.error || 'Gagal simpan'); setLocal(value == null ? '' : String(value)); }
      else { onSaved?.(); }
      setEditing(false);
      savingRef.current = false;
    });
  }

  function cancel() { setLocal(value == null ? '' : String(value)); setEditing(false); }

  const display = formatDisplay ? formatDisplay(value) : (value == null ? '-' : String(value));

  if (disabled) {
    return <span className={cn('px-1 py-0.5 inline-block', className)}>{display}{suffix || ''}</span>;
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1 justify-end w-full">
        <input
          ref={ref}
          type="number"
          value={local}
          min={min}
          max={max}
          step={step}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); save(); }
            else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
          }}
          className="w-full bg-white rounded border border-blue-300 px-1 py-0.5 text-[12px] text-right outline-none focus:ring-1 focus:ring-blue-400"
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
        'cursor-text hover:bg-blue-50 rounded px-1 py-0.5 inline-block min-h-[20px] min-w-[30px] text-right focus:outline-none focus:ring-1 focus:ring-blue-400',
        value == null && 'text-gray-300 italic text-left',
        className,
      )}
      title="Klik 2x / Enter / F2 untuk edit"
    >
      {display}{suffix || ''}
    </span>
  );
}