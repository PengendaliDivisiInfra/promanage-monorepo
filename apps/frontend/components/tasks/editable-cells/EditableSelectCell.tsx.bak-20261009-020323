'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { toast } from 'sonner';
import { updateTask } from '@/app/actions/tasks';
import { cn } from '@/lib/utils';

interface Props {
  taskId: string;
  field: string;
  value: string | null;
  options: { value: string; label: string }[];
  className?: string;
  disabled?: boolean;
  renderDisplay?: (v: string) => React.ReactNode;
  onSaved?: () => void;
}

export function EditableSelectCell({
  taskId, field, value, options, className, disabled, renderDisplay, onSaved,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLSelectElement>(null);
  const current = value || '';

  useEffect(() => {
    if (editing && ref.current) ref.current.focus();
  }, [editing]);

  function save(next: string) {
    if (next === current) { setEditing(false); return; }
    startTransition(async () => {
      const res = await updateTask(taskId, { [field]: next || null } as any);
      if (!res.ok) toast.error(res.error || 'Gagal simpan');
      else onSaved?.();
      setEditing(false);
    });
  }

  if (disabled) {
    return <span className={cn('px-1 py-0.5 inline-block', className)}>{current || '-'}</span>;
  }

  if (editing) {
    return (
      <select
        ref={ref}
        value={current}
        onChange={(e) => save(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setEditing(false); } }}
        className="w-full bg-white rounded border border-blue-300 px-1 py-0.5 text-[11px] outline-none focus:ring-1 focus:ring-blue-400"
        disabled={pending}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }

  return (
    <span
      onClick={() => setEditing(true)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); setEditing(true); }
      }}
      className={cn('cursor-pointer hover:bg-blue-50 rounded px-1 py-0.5 inline-block focus:outline-none focus:ring-1 focus:ring-blue-400', className)}
      title="Klik / Enter / F2 untuk pilih"
    >
      {renderDisplay ? renderDisplay(current) : (current || '-')}
    </span>
  );
}