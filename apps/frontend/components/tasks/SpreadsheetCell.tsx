'use client';

import { useState, useRef, useEffect, useTransition, createContext } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { updateTask } from '@/app/actions/tasks';
import { cn } from '@/lib/utils';

export const SpreadsheetContext = createContext<{
  navigate: (dr: number, dc: number) => void;
} | null>(null);

type CellType = 'text' | 'number' | 'date' | 'select';

interface SpreadsheetCellProps {
  taskId: string;
  field: string;
  value: any;
  type: CellType;
  options?: { value: string; label: string }[];
  isActive: boolean;
  onActivate: () => void;
  onSaved?: () => void;
  className?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  isInteger?: boolean;
  renderDisplay?: (val: any) => React.ReactNode;
}

export function SpreadsheetCell({
  taskId, field, value, type, options, isActive, onActivate, onSaved, className, disabled, min, max, step = 1, suffix, isInteger, renderDisplay
}: SpreadsheetCellProps) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState<string>(value == null ? '' : String(value));
  const [pending, startTransition] = useTransition();
  const ref = useRef<any>(null);
  const savingRef = useRef(false);

  // Sync dari parent saat tidak dalam mode edit
  useEffect(() => {
    if (!editing) setLocal(value == null ? '' : String(value));
  }, [value, editing]);

  // Direct Typing: Mulai edit saat cell aktif dan user mengetik
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isActive || editing || disabled) return;
      
      const target = e.target as HTMLElement;
      const tag = (target?.tagName || '').toLowerCase();
      
      // JANGAN BAJAK INPUT LAIN
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (document.activeElement?.tagName.toLowerCase() === 'input' || document.activeElement?.tagName.toLowerCase() === 'textarea') return;

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setLocal(e.key);
        setEditing(true);
        e.preventDefault();
      } else if (e.key === 'F2' || e.key === 'Enter') {
        setLocal(value == null ? '' : String(value));
        setEditing(true);
        e.preventDefault();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        save(null);
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isActive, editing, disabled, value, field, taskId]);

  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      if (type === 'text' || type === 'number') ref.current.select();
    }
  }, [editing, type]);

  function save(newValue?: any) {
    if (savingRef.current) return;
    let valToSave = newValue !== undefined ? newValue : local;
    
    if (type === 'number') {
      const num = isInteger ? parseInt(valToSave, 10) : parseFloat(valToSave);
      if (!isFinite(num)) { setEditing(false); setLocal(value == null ? '' : String(value)); return; }
      if (min !== undefined && num < min) valToSave = min;
      if (max !== undefined && num > max) valToSave = max;
      valToSave = Number(valToSave);
    }

    const original = value == null ? '' : String(value);
    if (String(valToSave) === original) { setEditing(false); return; }

    savingRef.current = true;
    startTransition(async () => {
      const res = await updateTask(taskId, { [field]: valToSave === '' ? null : valToSave });
      if (!res.ok) {
        toast.error(res.error || 'Gagal simpan');
        setLocal(original);
      } else {
        onSaved?.();
      }
      setEditing(false);
      savingRef.current = false;
    });
  }

  function cancel() {
    setLocal(value == null ? '' : String(value));
    setEditing(false);
  }

  if (disabled) {
    const disp = renderDisplay ? renderDisplay(value) : (value == null ? '-' : String(value));
    return <span className={cn('px-1 py-0.5 inline-block', className)}>{disp}{suffix}</span>;
  }

  if (editing) {
    const handleNav = (e: React.KeyboardEvent) => {
       if (e.key === 'Enter') {
          e.preventDefault(); save();
          document.getElementById('spreadsheet-table-wrapper')?.dispatchEvent(new CustomEvent('navigate-cell', { detail: { dr: e.shiftKey ? -1 : 1, dc: 0 } }));
       } else if (e.key === 'Tab') {
          e.preventDefault(); save();
          document.getElementById('spreadsheet-table-wrapper')?.dispatchEvent(new CustomEvent('navigate-cell', { detail: { dr: 0, dc: e.shiftKey ? -1 : 1 } }));
       } else if (e.key === 'Escape') {
          e.preventDefault(); cancel();
       }
    };

    if (type === 'select') {
      return (
        <select
          ref={ref}
          value={local}
          onChange={(e) => { setLocal(e.target.value); save(e.target.value); }}
          onBlur={() => setEditing(false)}
          onKeyDown={handleNav}
          className={cn("w-full bg-background text-foreground rounded border border-primary/50 px-1 py-0.5 text-[11px] outline-none", className)}
          disabled={pending}
        >
          {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    }
    
    return (
      <div className="flex items-center gap-1 w-full justify-end">
        <input
          ref={ref}
          type={type === 'date' ? 'date' : type === 'number' ? 'number' : 'text'}
          value={local}
          min={min}
          max={max}
          step={step}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={() => save()}
          onKeyDown={handleNav}
          className={cn(
            "w-full bg-background text-foreground rounded border border-primary/50 px-1 py-0.5 text-[12px] outline-none focus:ring-2 focus:ring-primary/30",
            type === 'number' && "text-right",
            className
          )}
          disabled={pending}
        />
        {pending && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
      </div>
    );
  }

  let disp: React.ReactNode;
  if (renderDisplay) {
    disp = renderDisplay(value);
  } else if (type === 'date') {
    if (!value) disp = '-';
    else {
      const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      disp = dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }
  } else {
    disp = value == null || value === '' ? '-' : String(value);
  }

  return (
    <span
      onClick={(e) => { e.stopPropagation(); onActivate(); }}
      className={cn(
        "cursor-text hover:bg-muted/50 rounded px-1 py-0.5 inline-block min-h-[20px] min-w-[30px]",
        (value == null || value === '') && "text-gray-300 italic",
        className
      )}
    >
      {disp} {suffix}
    </span>
  );
}