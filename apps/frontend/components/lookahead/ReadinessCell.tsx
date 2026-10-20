'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { updateTaskReadiness } from '@/app/actions/lookahead';
import type { ReadinessState } from '@/lib/lookahead/types';

interface Props {
  taskId: string;
  value: ReadinessState;
}

const LABELS: Array<{ key: keyof ReadinessState; label: string }> = [
  { key: 'material', label: 'Material' },
  { key: 'alat', label: 'Alat' },
  { key: 'tenaga', label: 'Tenaga' },
];

function btnClass(on: boolean, pending: boolean): string {
  const base = 'rounded border px-2 py-0.5 text-xs transition ';
  const state = on
    ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
    : 'border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100';
  return base + state + (pending ? ' opacity-60' : '');
}

export default function ReadinessCell({ taskId, value }: Props) {
  const [state, setState] = useState<ReadinessState>(value);
  const [pending, startTransition] = useTransition();

  function toggle(key: keyof ReadinessState) {
    const prev = state;
    const next: ReadinessState = { ...state, [key]: !state[key] };
    setState(next);
    startTransition(async () => {
      const res = await updateTaskReadiness(taskId, next);
      if (!res.ok) {
        setState(prev);
        toast.error(res.error ?? 'Gagal update');
      }
    });
  }

  return (
    <div className="flex gap-1">
      {LABELS.map(({ key, label }) => {
        const on = state[key];
        return (
          <button
            key={key}
            type="button"
            disabled={pending}
            onClick={() => toggle(key)}
            className={btnClass(on, pending)}
            title={'Toggle ' + label}
          >
            {on ? 'OK' : '-'} {label}
          </button>
        );
      })}
    </div>
  );
}