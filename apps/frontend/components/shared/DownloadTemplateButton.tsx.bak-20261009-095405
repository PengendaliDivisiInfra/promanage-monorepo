'use client';

import { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileSpreadsheet, FileText, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

type TemplateType = 'ahsp' | 'task' | 'rab';

interface Props {
  type: TemplateType;
  className?: string;
}

const LABELS: Record<TemplateType, string> = {
  ahsp: 'AHSP',
  task: 'Task',
  rab: 'RAB',
};

export function DownloadTemplateButton({ type, className }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const items = [
    { label: 'Excel — Kosong', href: `/templates/${type}-template.xlsx`, icon: FileSpreadsheet, badge: 'XLSX' },
    { label: 'CSV — Kosong',   href: `/templates/${type}-template.csv`,  icon: FileText,        badge: 'CSV' },
    { label: 'Excel — Contoh', href: `/templates/${type}-example.xlsx`,  icon: FileSpreadsheet, badge: 'XLSX', example: true },
    { label: 'CSV — Contoh',   href: `/templates/${type}-example.csv`,   icon: FileText,        badge: 'CSV',  example: true },
  ];

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50"
        title={`Download template import ${LABELS[type]}`}
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">Template</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-[70] mt-1 w-56 rounded-md border bg-white shadow-lg overflow-hidden">
          <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground border-b bg-gray-50">
            Template {LABELS[type]}
          </div>
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <a
                key={it.href}
                href={it.href}
                download
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 text-xs hover:bg-blue-50 transition-colors',
                  it.example && 'border-t border-dashed',
                )}
              >
                {it.example ? (
                  <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                ) : (
                  <Icon className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                )}
                <span className="flex-1">{it.label}</span>
                <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-gray-100 text-gray-600">
                  {it.badge}
                </span>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}