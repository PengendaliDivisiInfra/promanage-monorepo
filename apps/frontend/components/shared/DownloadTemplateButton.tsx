'use client';

import { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileSpreadsheet, FileText, Sparkles, Rows3, LayoutGrid } from 'lucide-react';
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

interface MenuItem {
  label: string;
  href: string;
  icon: any;
  badge: 'XLSX' | 'CSV';
  example?: boolean;
}

interface MenuSection {
  title: string;
  note?: string;
  icon?: any;
  items: MenuItem[];
}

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

  const sections: MenuSection[] =
    type === 'ahsp'
      ? [
          {
            title: 'Format Panjang (Kolom)',
            note: '1 baris = 1 komponen. Header: ahsp_code, component_type, hsd_code, coefficient',
            icon: Rows3,
            items: [
              { label: 'Excel — Kosong', href: '/templates/ahsp-template.xlsx', icon: FileSpreadsheet, badge: 'XLSX' },
              { label: 'CSV — Kosong',   href: '/templates/ahsp-template.csv',  icon: FileText,        badge: 'CSV' },
              { label: 'Excel — Contoh', href: '/templates/ahsp-example.xlsx',  icon: FileSpreadsheet, badge: 'XLSX', example: true },
              { label: 'CSV — Contoh',   href: '/templates/ahsp-example.csv',   icon: FileText,        badge: 'CSV',  example: true },
            ],
          },
          {
            title: 'Format PUPR (Blok Vertikal)',
            note: '1 sheet bisa multi AHSP. Auto-detect: "Kode Analisa". HSD match by name.',
            icon: LayoutGrid,
            items: [
              { label: 'Excel — Kosong', href: '/templates/ahsp-pupr-template.xlsx', icon: FileSpreadsheet, badge: 'XLSX' },
              { label: 'CSV — Kosong',   href: '/templates/ahsp-pupr-template.csv',  icon: FileText,        badge: 'CSV' },
              { label: 'Excel — Contoh', href: '/templates/ahsp-pupr-example.xlsx',  icon: FileSpreadsheet, badge: 'XLSX', example: true },
              { label: 'CSV — Contoh',   href: '/templates/ahsp-pupr-example.csv',   icon: FileText,        badge: 'CSV',  example: true },
            ],
          },
        ]
      : [
          {
            title: `Template ${LABELS[type]}`,
            items: [
              { label: 'Excel — Kosong', href: `/templates/${type}-template.xlsx`, icon: FileSpreadsheet, badge: 'XLSX' },
              { label: 'CSV — Kosong',   href: `/templates/${type}-template.csv`,  icon: FileText,        badge: 'CSV' },
              { label: 'Excel — Contoh', href: `/templates/${type}-example.xlsx`,  icon: FileSpreadsheet, badge: 'XLSX', example: true },
              { label: 'CSV — Contoh',   href: `/templates/${type}-example.csv`,   icon: FileText,        badge: 'CSV',  example: true },
            ],
          },
        ];

  const isAhsp = type === 'ahsp';

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
        title={`Download template import ${LABELS[type]}`}
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">Template</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </button>

      {open && (
        <div className={cn(
          'absolute right-0 top-full z-[70] mt-1 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150',
          isAhsp ? 'w-72' : 'w-56',
        )}>
          {sections.map((section, sIdx) => (
            <div key={section.title} className={cn(sIdx > 0 && 'border-t border-border')}>
              <div className="flex items-start gap-2 px-3 py-2 border-b border-border bg-muted/50">
                {section.icon && <section.icon className="h-3.5 w-3.5 mt-0.5 text-blue-600 dark:text-blue-400 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-foreground">
                    {section.title}
                  </div>
                  {section.note && (
                    <div className="text-[9px] text-muted-foreground mt-0.5 leading-tight">
                      {section.note}
                    </div>
                  )}
                </div>
              </div>
              <div className="p-1">
                {section.items.map((it) => {
                  const Icon = it.icon;
                  return (
                    <a
                      key={it.href}
                      href={it.href}
                      download
                      onClick={() => setOpen(false)}
                      className={cn(
                        'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted transition-colors',
                        it.example && 'bg-amber-500/10',
                      )}
                    >
                      {it.example ? (
                        <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      ) : (
                        <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span className="flex-1 truncate">{it.label}</span>
                      <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-muted text-muted-foreground shrink-0 border border-border/50">
                        {it.badge}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}