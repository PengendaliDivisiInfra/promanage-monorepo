'use client';

import { CheckCircle2, AlertTriangle, TrendingDown, Activity } from 'lucide-react';
import type { DecisionResult, DecisionQuadrant } from '@/lib/tracking/evm';

type Props = { decision: DecisionResult };

const QUADRANTS: Record<
  DecisionQuadrant,
  { Icon: typeof CheckCircle2; bgClass: string; borderClass: string; textClass: string }
> = {
  healthy: {
    Icon: CheckCircle2,
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    textClass: 'text-emerald-800',
  },
  critical: {
    Icon: AlertTriangle,
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    textClass: 'text-red-800',
  },
  inefficient: {
    Icon: TrendingDown,
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    textClass: 'text-amber-800',
  },
  caution: {
    Icon: Activity,
    bgClass: 'bg-yellow-50',
    borderClass: 'border-yellow-200',
    textClass: 'text-yellow-800',
  },
};

export function DecisionMatrix({ decision }: Props) {
  const style = QUADRANTS[decision.quadrant];
  const Icon = style.Icon;

  return (
    <div className={'border rounded-lg p-4 ' + style.bgClass + ' ' + style.borderClass}>
      <div className="flex items-start gap-3">
        <Icon className={'h-6 w-6 shrink-0 ' + style.textClass} />
        <div className="flex-1">
          <div className={'text-sm font-bold ' + style.textClass}>
            Analisis Proyek: {decision.label}
          </div>
          <div className={'text-xs mt-1 ' + style.textClass}>
            {decision.description}
          </div>
          <div className={'text-xs mt-2 font-medium ' + style.textClass}>
            Rekomendasi: {decision.action}
          </div>
        </div>
      </div>
    </div>
  );
}