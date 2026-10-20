'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { ShieldCheck, Sparkles, ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { updateAHSPEstimated } from '@/app/actions/ahsp';
import { cn } from '@/lib/utils';

interface Props {
  ahspId: string;
  estimated: boolean;
  estimatedFrom: string | null;
  disabled?: boolean;
  onUpdated?: () => void;
}

export function EstimatedBadge({ ahspId, estimated, estimatedFrom, disabled, onUpdated }: Props) {
  const [open, setOpen] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customSource, setCustomSource] = useState('');
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setCustomMode(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const update = (nextEstimated: boolean, nextSource: string | null) => {
    startTransition(async () => {
      const res = await updateAHSPEstimated(ahspId, {
        estimated: nextEstimated,
        estimated_from: nextSource,
      });
      if (res.ok) {
        toast.success(nextEstimated ? 'Ditandai Estimated' : 'Ditandai Verified');
        setOpen(false);
        setCustomMode(false);
        onUpdated?.();
      } else {
        toast.error(res.error || 'Gagal update status');
      }
    });
  };

  // Read-only mode
  if (disabled) {
    return estimated ? (
      <span
        className="text-[9px] px-1.5 py-0.5 rounded font-semibold bg-amber-100 text-amber-700 inline-flex items-center gap-1"
        title={`Sumber: ${estimatedFrom || 'tidak disebutkan'}`}
      >
        <Sparkles className="h-2.5 w-2.5" /> Estimated
      </span>
    ) : (
      <span
        className="text-[9px] px-1.5 py-0.5 rounded font-semibold bg-emerald-100 text-emerald-700 inline-flex items-center gap-1"
        title="Sumber resmi (SE DJBK / PUPR)"
      >
        <ShieldCheck className="h-2.5 w-2.5" /> Verified
      </span>
    );
  }

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={pending}
        className={cn(
          'text-[9px] px-1.5 py-0.5 rounded font-semibold inline-flex items-center gap-1 hover:opacity-80 transition-opacity',
          estimated ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700',
        )}
        title={estimated ? `Sumber: ${estimatedFrom || 'tidak disebutkan'}` : 'Verified'}
      >
        {pending ? (
          <Loader2 className="h-2.5 w-2.5 animate-spin" />
        ) : estimated ? (
          <Sparkles className="h-2.5 w-2.5" />
        ) : (
          <ShieldCheck className="h-2.5 w-2.5" />
        )}
        {estimated ? 'Estimated' : 'Verified'}
        <ChevronDown className="h-2.5 w-2.5 opacity-60" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-md border bg-white shadow-lg overflow-hidden">
          <div className="px-3 py-2 border-b bg-gray-50 text-[10px] uppercase tracking-wider text-muted-foreground">
            Status Sumber AHSP
          </div>

          {!customMode ? (
            <>
              <button
                type="button"
                onClick={() => update(false, null)}
                disabled={pending}
                className={cn(
                  'w-full text-left flex items-center gap-2 px-3 py-2 text-xs hover:bg-emerald-50 transition-colors',
                  !estimated && 'bg-emerald-50',
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <div className="flex-1">
                  <div className="font-medium">Verified</div>
                  <div className="text-[9px] text-muted-foreground">Sumber resmi (SE DJBK / PUPR)</div>
                </div>
                {!estimated && <span className="text-[9px] text-emerald-600">✓</span>}
              </button>

              <button
                type="button"
                onClick={() => update(true, 'Import file')}
                disabled={pending}
                className={cn(
                  'w-full text-left flex items-center gap-2 px-3 py-2 text-xs hover:bg-amber-50 border-t transition-colors',
                  estimated && estimatedFrom === 'Import file' && 'bg-amber-50',
                )}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <div className="flex-1">
                  <div className="font-medium">Estimated — Import file</div>
                  <div className="text-[9px] text-muted-foreground">Default dari import</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCustomMode(true);
                  setCustomSource(estimated && estimatedFrom && estimatedFrom !== 'Import file' ? estimatedFrom : '');
                }}
                disabled={pending}
                className="w-full text-left flex items-center gap-2 px-3 py-2 text-xs hover:bg-amber-50 border-t transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <div className="flex-1">
                  <div className="font-medium">Estimated — sumber kustom...</div>
                  <div className="text-[9px] text-muted-foreground">
                    {estimated && estimatedFrom && estimatedFrom !== 'Import file'
                      ? `Sekarang: ${estimatedFrom}`
                      : 'Tulis sumber estimasi manual'}
                  </div>
                </div>
              </button>
            </>
          ) : (
            <div className="p-3 space-y-2">
              <label className="text-[10px] font-medium text-gray-700 block">
                Sumber estimasi
              </label>
              <input
                type="text"
                value={customSource}
                onChange={(e) => setCustomSource(e.target.value)}
                placeholder="mis. Survei lapangan Okt 2026"
                className="w-full text-xs rounded border px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/30"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') update(true, customSource.trim() || 'Manual entry');
                  else if (e.key === 'Escape') setCustomMode(false);
                }}
                disabled={pending}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCustomMode(false)}
                  disabled={pending}
                  className="text-[11px] text-muted-foreground hover:text-gray-700 px-2 py-1"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => update(true, customSource.trim() || 'Manual entry')}
                  disabled={pending}
                  className="text-[11px] px-2 py-1 rounded bg-amber-500 text-white hover:bg-amber-600 inline-flex items-center gap-1"
                >
                  {pending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Simpan
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}