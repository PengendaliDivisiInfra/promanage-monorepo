'use client';

import { Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'; // Asumsi pakai shadcn/ui

interface InfoTooltipProps {
  title: string;
  formula?: string;
  source?: string;
  reason?: string;
}

export function InfoTooltip({ title, formula, source, reason }: InfoTooltipProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="ml-1 text-muted-foreground hover:text-foreground">
            <Info className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs p-3 text-xs">
          <p className="font-semibold mb-1">{title}</p>
          
          {reason && (
            <p className="text-slate-600 mb-1">
              <span className="font-medium">Kenapa:</span> {reason}
            </p>
          )}
          
          {formula && (
            <p className="font-mono text-[10px] bg-slate-100 p-1 rounded mb-1">
              Rumus: {formula}
            </p>
          )}
          
          {source && (
            <p className="text-slate-500 italic">
              <span className="font-medium">Asal Data:</span> {source}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}