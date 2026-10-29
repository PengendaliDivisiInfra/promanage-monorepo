'use client';

import { Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface InfoTooltipProps {
  title: string;
  formula?: string;
  source?: string;
  reason?: string;
}

export function InfoTooltip({ title, formula, source, reason }: InfoTooltipProps) {
  return (
    // TooltipProvider sudah di-handle oleh app/layout.tsx, jadi tidak perlu dibungkus lagi di sini
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="ml-1 text-muted-foreground hover:text-foreground transition-colors">
          <Info className="h-3.5 w-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="w-80 p-3 text-left text-xs z-50" side="top">
        <p className="font-semibold mb-1.5 text-foreground">{title}</p>
        
        {reason && (
          <p className="text-muted-foreground mb-1.5 leading-relaxed">
            <span className="font-medium text-foreground">Kenapa:</span> {reason}
          </p>
        )}
        
        {formula && (
          <div className="font-mono text-[10px] bg-muted p-1.5 rounded-md mb-1.5 border">
            <span className="font-semibold">Rumus:</span> {formula}
          </div>
        )}
        
        {source && (
          <p className="text-muted-foreground italic leading-relaxed">
            <span className="font-medium not-italic text-foreground">Asal Data:</span> {source}
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}