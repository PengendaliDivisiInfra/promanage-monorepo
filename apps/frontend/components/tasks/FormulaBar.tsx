'use client';

import { useState, useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { colLetter, getColumn, getColumnIndex } from '@/lib/task-sheet/columns';

interface Props {
  colId: string | null;
  rowIndex: number | null;
  rowLabel: string | null;
  rawValue: string;
  onCommit: (value: string) => void;
  onCancel?: () => void;
  readOnly?: boolean;
}

export function FormulaBar({
  colId, rowIndex, rowLabel, rawValue, onCommit, onCancel, readOnly,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState(rawValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocal(rawValue);
    setEditing(false);
  }, [colId, rowIndex, rawValue]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const col = getColumn(colId);
  const colIdx = getColumnIndex(colId);
  const cellRef = colId && rowIndex != null ? colLetter(colIdx) + String(rowIndex) : '-';

  const commit = () => {
    if (local === rawValue) { setEditing(false); return; }
    onCommit(local);
    setEditing(false);
  };
  const cancel = () => {
    setLocal(rawValue);
    setEditing(false);
    onCancel?.();
  };

  const isDisabled = !colId || !col || !!readOnly;

  return (
    <div className={cn(
      'flex items-center gap-2 border rounded-md bg-white px-2 py-1.5 text-xs',
      isDisabled && 'opacity-60',
    )}>
      <div className="font-mono font-semibold text-blue-700 min-w-[42px] text-center border-r pr-2">
        {cellRef}
      </div>
      {rowLabel && (
        <div className="font-mono text-[10px] text-gray-500 border-r pr-2 max-w-[90px] truncate" title={rowLabel}>
          {rowLabel}
        </div>
      )}
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground w-20 truncate" title={col?.label || ''}>
        {col?.label || '-'}
      </div>
      <div className="text-gray-300 px-1 italic">fx</div>
      <input
        ref={inputRef}
        type="text"
        value={local}
        onChange={(e) => { setLocal(e.target.value); setEditing(true); }}
        onFocus={() => setEditing(true)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        }}
        disabled={isDisabled}
        placeholder={isDisabled ? 'Pilih cell dulu...' : 'Nilai...'}
        className="flex-1 bg-transparent outline-none font-mono text-[11px] disabled:cursor-not-allowed"
      />
      {editing && !isDisabled && (
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); commit(); }}
            className="p-0.5 rounded text-emerald-600 hover:bg-emerald-50"
            title="Commit (Enter)"
          >
            <Check className="h-3 w-3" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); cancel(); }}
            className="p-0.5 rounded text-gray-500 hover:bg-gray-100"
            title="Cancel (Esc)"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}