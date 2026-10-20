'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Layers, TrendingUp, AlertTriangle, History, Snowflake } from 'lucide-react';

interface Props {
  projectId: string;
}

export function IpmrTabs({ projectId }: Props) {
  const pathname = usePathname() || '';
  const base = '/reports/ipmr/' + projectId;

  const tabs = [
    { href: base, label: 'Format 1 - WBS', icon: FileText, match: (p: string) => p === base || p === base + '/' },
    { href: base + '/obs', label: 'Format 2 - OBS', icon: Layers, match: (p: string) => p.startsWith(base + '/obs') },
    { href: base + '/baseline-log', label: 'Format 3 - Baseline', icon: History, match: (p: string) => p.startsWith(base + '/baseline-log') },
    { href: base + '/narrative', label: 'Format 4 - Narrative', icon: AlertTriangle, match: (p: string) => p.startsWith(base + '/narrative') },
    { href: base + '/forecast', label: 'Format 5 - Executive', icon: TrendingUp, match: (p: string) => p.startsWith(base + '/forecast') },
    { href: base + '/snapshots', label: 'Snapshots', icon: Snowflake, match: (p: string) => p.startsWith(base + '/snapshots') },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 border-b">
      {tabs.map((t) => {
        const active = t.match(pathname);
        const Icon = t.icon;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={
              'inline-flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-xs font-medium transition ' +
              (active
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-muted-foreground hover:border-slate-300 hover:text-foreground')
            }
          >
            <Icon className="h-3.5 w-3.5" />
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}