'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { Building2, Layers, Loader2, ChevronDown, Lock } from 'lucide-react';

interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

interface Props {
  projects: ProjectOption[];
  currentProjectId: string | null;
  isSuperAdmin: boolean;
}

export function LiquidityProjectFilter({ projects, currentProjectId, isSuperAdmin }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const handleChange = (value: string) => {
    const params = new URLSearchParams(searchParams?.toString() || '');
    if (value === '__all__') {
      params.delete('project');
    } else {
      params.set('project', value);
    }
    const qs = params.toString();
    const url = qs ? pathname + '?' + qs : pathname;
    startTransition(() => {
      router.push(url);
    });
  };

  const currentValue = currentProjectId || (isSuperAdmin ? '__all__' : (projects[0]?.id || '__all__'));
  const currentProject = projects.find((p) => p.id === currentProjectId);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <label
          htmlFor="liquidity-project-filter"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        >
          <Layers className="h-3.5 w-3.5" />
          Tampilkan:
        </label>
        <div className="relative">
          <select
            id="liquidity-project-filter"
            value={currentValue}
            onChange={(e) => handleChange(e.target.value)}
            disabled={isPending}
            className="min-w-[260px] appearance-none rounded-md border border-slate-300 bg-white py-1.5 pl-3 pr-9 text-xs font-medium text-foreground shadow-sm transition hover:border-blue-400 focus:border-blue-500 focus:outline-none disabled:opacity-60"
          >
            {/* Opsi "Semua Proyek" hanya untuk super admin */}
            {isSuperAdmin && (
              <option value="__all__">📊 Semua Proyek (Konsolidasi)</option>
            )}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} [{p.code}]
              </option>
            ))}
          </select>
          {isPending ? (
            <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : (
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          )}
        </div>
      </div>

      {isSuperAdmin && !currentProjectId && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700">
          Mode Konsolidasi Portofolio (semua proyek)
        </span>
      )}

      {isSuperAdmin && currentProjectId && currentProject && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-[11px] font-medium text-blue-800">
          <Building2 className="h-3 w-3" />
          Isolasi Proyek: <strong>{currentProject.name}</strong>
        </span>
      )}

      {!isSuperAdmin && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-800">
          <Lock className="h-3 w-3" />
          Scope terbatas ke proyek Anda ({projects.length})
        </span>
      )}
    </div>
  );
}