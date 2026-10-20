'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { Building2, Layers, Loader2, ChevronDown } from 'lucide-react';

interface ProjectOption {
  id: string;
  name: string;
  code: string;
}

interface Props {
  projects: ProjectOption[];
  currentProjectId: string | null; // null = cross-project (aggregate)
}

export function ResourceProjectFilter({ projects, currentProjectId }: Props) {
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

  const currentValue = currentProjectId || '__all__';
  const currentProject = projects.find((p) => p.id === currentProjectId);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <label
          htmlFor="resource-project-filter"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        >
          <Layers className="h-3.5 w-3.5" />
          Tampilkan:
        </label>
        <div className="relative">
          <select
            id="resource-project-filter"
            value={currentValue}
            onChange={(e) => handleChange(e.target.value)}
            disabled={isPending}
            className="min-w-[280px] appearance-none rounded-md border border-slate-300 bg-white py-1.5 pl-3 pr-9 text-xs font-medium text-foreground shadow-sm transition hover:border-blue-400 focus:border-blue-500 focus:outline-none disabled:opacity-60"
          >
            <option value="__all__">🌐 Semua Proyek (Cross-Project Aggregate)</option>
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

      {!currentProjectId && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700">
          <Building2 className="h-3 w-3" />
          Mode Lintas-Portofolio: deteksi tabrakan alokasi antar proyek
        </span>
      )}

      {currentProjectId && currentProject && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-[11px] font-medium text-blue-800">
          <Building2 className="h-3 w-3" />
          Isolasi Proyek: <strong>{currentProject.name}</strong> (Lokal)
        </span>
      )}
    </div>
  );
}