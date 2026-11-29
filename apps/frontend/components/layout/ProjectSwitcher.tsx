'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Folder, ChevronDown, Plus, Check, Loader2, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { setCurrentProject } from '@/app/actions/project';
import type { UserRole } from '@/lib/config/navigation';

interface ProjectItem {
  id: string;
  name: string;
  code: string | null;
  status: string | null;
  start_date: string | null;
  project_finish: string | null;
}

interface ProjectSwitcherProps {
  projects?: ProjectItem[];
  currentProjectId?: string | null;
  role?: UserRole;
  isSuperAdmin?: boolean;
}

const PROJECT_ROUTE_PREFIXES = [
  '/reports/ipmr/',
  '/reports/rab/',
  '/reports/pompa/',
  '/settings/projects/',
];

function formatDateId(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function ProjectSwitcher({
  projects = [],
  currentProjectId = null,
  role = 'member',
  isSuperAdmin = false,
}: ProjectSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [currentId, setCurrentId] = useState<string | null>(currentProjectId);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  const canManageProjects = isSuperAdmin || role === 'owner' || role === 'admin';

  useEffect(() => {
    setCurrentId(currentProjectId);
  }, [currentProjectId]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const current = projects.find((p) => p.id === currentId);

  const { activeProjects, archivedProjects } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? projects.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.code && p.code.toLowerCase().includes(q)),
        )
      : projects;
    return {
      activeProjects: filtered.filter((p) => p.status !== 'archived'),
      archivedProjects: filtered.filter((p) => p.status === 'archived'),
    };
  }, [projects, query]);

  const handleSelect = async (id: string) => {
    if (id === currentId) {
      setOpen(false);
      return;
    }
    setSaving(true);
    try {
      const res = await setCurrentProject(id);
      if (res.ok) {
        const previousId = currentId;
        setCurrentId(id);
        setOpen(false);
        setQuery('');
        toast.success('Project diganti');

        // Sinkronkan URL jika sedang berada di halaman dinamis /[projectId]
        const matchedPrefix = PROJECT_ROUTE_PREFIXES.find((prefix) =>
          pathname.startsWith(prefix),
        );
        if (matchedPrefix && previousId && pathname.includes(previousId)) {
          router.push(pathname.replace(previousId, id));
        } else {
          router.refresh();
        }
      } else {
        toast.error(res.error || 'Gagal ganti project');
      }
    } catch (err) {
      console.error('[handleSelect]', err);
      toast.error('Gagal ganti project');
    } finally {
      setSaving(false);
    }
  };

  if (projects.length === 0) {
    if (!canManageProjects) {
      return (
        <span className="text-xs text-muted-foreground px-2">Belum ada proyek</span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => router.push('/settings/projects/new')}
        className="flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-accent"
      >
        <Plus className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Buat Project</span>
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={saving}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm hover:bg-accent disabled:opacity-50 max-w-[200px] md:max-w-[280px]',
          open && 'bg-accent',
        )}
        title={current?.name || 'Pilih Project'}
      >
        <Folder className="h-4 w-4 text-blue-600 flex-shrink-0" />
        <span className="truncate font-medium">{current?.name || 'Pilih Project'}</span>
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin flex-shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        )}
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute left-0 top-full mt-1 z-50 w-80 rounded-md border bg-popover shadow-lg"
        >
          {projects.length > 5 && (
            <div className="border-b p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama atau kode proyek..."
                  className="h-8 w-full rounded-sm border bg-background pl-7 pr-2 text-xs outline-none focus:ring-1 focus:ring-ring"
                  autoFocus
                />
              </div>
            </div>
          )}

          <div className="max-h-[360px] overflow-y-auto p-1">
            {activeProjects.length === 0 && archivedProjects.length === 0 ? (
              <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                Proyek tidak ditemukan
              </div>
            ) : null}

            {activeProjects.length > 0 ? (
              <>
                <div className="px-2 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
                  Project Aktif
                </div>
                {activeProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={p.id === currentId}
                    onClick={() => handleSelect(p.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent',
                      p.id === currentId && 'bg-accent/60',
                    )}
                  >
                    <Folder className="h-4 w-4 text-blue-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium">{p.name}</div>
                      {p.code || p.project_finish ? (
                        <div className="truncate text-[10px] text-muted-foreground">
                          {p.code || ''}
                          {p.code && p.project_finish ? ' · ' : ''}
                          {p.project_finish ? `s/d ${formatDateId(p.project_finish)}` : ''}
                        </div>
                      ) : null}
                    </div>
                    {p.id === currentId ? (
                      <Check className="h-4 w-4 text-blue-600 flex-shrink-0" />
                    ) : null}
                  </button>
                ))}
              </>
            ) : null}

            {archivedProjects.length > 0 ? (
              <>
                <div className="my-1 h-px bg-border" />
                <div className="px-2 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
                  Selesai (Archived)
                </div>
                {archivedProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={p.id === currentId}
                    onClick={() => handleSelect(p.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent opacity-70',
                      p.id === currentId && 'bg-accent/60 opacity-100',
                    )}
                  >
                    <Folder className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="truncate">{p.name}</div>
                    </div>
                    {p.id === currentId ? (
                      <Check className="h-4 w-4 text-blue-600 flex-shrink-0" />
                    ) : null}
                  </button>
                ))}
              </>
            ) : null}
          </div>

          <div className="border-t p-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push('/settings/projects');
              }}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent"
            >
              <Folder className="h-3.5 w-3.5" />
              Kelola Semua Project
            </button>
            {canManageProjects && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push('/settings/projects/new');
                }}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-blue-600 hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Project Baru
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}