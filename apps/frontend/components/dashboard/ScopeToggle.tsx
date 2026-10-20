'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Layers, FolderOpen, Loader2 } from 'lucide-react';
import { setDashboardScope } from '@/app/actions/dashboard-scope';
import type { DashboardScope } from '@/lib/dashboard/scope';
import { cn } from '@/lib/utils';

export function ScopeToggle({ initial }: { initial: DashboardScope }) {
  const [scope, setScope] = useState<DashboardScope>(initial);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const onChange = (next: DashboardScope) => {
    if (next === scope || isPending) return;
    setScope(next);
    startTransition(async () => {
      await setDashboardScope(next);
      router.refresh();
    });
  };

  const baseBtn =
    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition';
  const activeBtn = 'bg-background shadow-sm text-foreground';
  const inactiveBtn = 'text-muted-foreground hover:text-foreground';

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg border bg-muted/40 p-0.5',
        isPending && 'opacity-70'
      )}
    >
      <button
        type="button"
        onClick={() => onChange('all')}
        className={cn(baseBtn, scope === 'all' ? activeBtn : inactiveBtn)}
        title="Tampilkan agregat semua proyek yang Anda punya akses"
      >
        <Layers className="h-3.5 w-3.5" />
        Semua Proyek
      </button>
      <button
        type="button"
        onClick={() => onChange('current')}
        className={cn(baseBtn, scope === 'current' ? activeBtn : inactiveBtn)}
        title="Fokus ke proyek yang sedang dipilih di Project Switcher"
      >
        {isPending && scope === 'current' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <FolderOpen className="h-3.5 w-3.5" />
        )}
        Proyek Aktif
      </button>
    </div>
  );
}