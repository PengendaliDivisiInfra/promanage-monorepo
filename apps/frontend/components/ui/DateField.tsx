'use client';

import { useEffect, useRef, useState } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Calendar as CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
  value: string | null;
  onChange: (v: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
};

function toLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function parseLocalIso(s: string | null): Date | undefined {
  if (!s) return undefined;
  const parts = s.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function DateField({
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const selected = parseLocalIso(value);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        className={cn(
          'w-full flex items-center justify-between rounded border px-2 py-1 text-sm bg-white',
          'hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <span className={cn(!selected && 'text-gray-400')}>
          {selected ? toLocalIso(selected) : placeholder}
        </span>
        <CalendarIcon className="h-4 w-4 text-gray-500 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 rounded-lg border bg-white shadow-lg">
          <Calendar
            mode="single"
            selected={selected}
            onSelect={(d) => {
              onChange(d ? toLocalIso(d) : null);
              setOpen(false);
            }}
            captionLayout="dropdown"
            defaultMonth={selected || new Date()}
          />
          <div className="border-t p-2 flex justify-end gap-2">
            {selected && (
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                }}
                className="text-xs px-2 py-1 rounded hover:bg-red-50 text-red-600"
              >
                Hapus
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs px-2 py-1 rounded hover:bg-gray-100"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}