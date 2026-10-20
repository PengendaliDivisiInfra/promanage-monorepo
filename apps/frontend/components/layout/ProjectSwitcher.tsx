'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Folder, ChevronDown, Plus, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { getProjectsForSwitcher, setCurrentProject } from '@/app/actions/project';

interface ProjectItem {
  id: string;
  name: string;
  code: string | null;
  status: string | null;
  start_date: string | null;
  project_finish: string | null;
}

export function ProjectSwitcher() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Load projects on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getProjectsForSwitcher();
        if (cancelled) return;
        if (res.ok) {
          setProjects((res.projects || []) as ProjectItem[]);
          setCurrentId(res.currentProjectId);
        }
      } catch (err) {
        console.error('[ProjectSwitcher]', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const current = projects.find((p) => p.id === currentId);
  const activeProjects = projects.filter((p) => p.status !== 'archived');
  const archivedProjects = projects.filter((p) => p.status === 'archived');

  const handleSelect = async (id: string) => {
    if (id === currentId) {
      setOpen(false);
      return;
    }
    setSaving(true);
    try {
      const res = await setCurrentProject(id);
      if (res.ok) {
        setCurrentId(id);
        setOpen(false);
        toast.success('Project diganti');
        router.refresh();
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

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span className="hidden sm:inline">Memuat...</span>
      </div>
    );
  }

  if (projects.length === 0) {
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
        className={cn(
          'flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm hover:bg-accent disabled:opacity-50 max-w-[200px] md:max-w-[280px]',
          open && 'bg-accent'
        )}
        title={current?.name || 'Pilih Project'}
      >
        <Folder className="h-4 w-4 text-blue-600 flex-shrink-0" />
        <span className="truncate font-medium">
          {current?.name || 'Pilih Project'}
        </span>
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin flex-shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        )}
      </button>

      {open ? (
        <div className="absolute left-0 top-full mt-1 z-50 w-80 rounded-md border bg-popover shadow-lg">
          <div className="max-h-[400px] overflow-y-auto p-1">
            {activeProjects.length > 0 ? (
              <>
                <div className="px-2 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
                  Project Aktif
                </div>
                {activeProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelect(p.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent',
                      p.id === currentId && 'bg-accent/60'
                    )}
                  >
                    <Folder className="h-4 w-4 text-blue-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium">{p.name}</div>
                      {p.code || p.project_finish ? (
                        <div className="truncate text-[10px] text-muted-foreground">
                          {p.code || ''}
                          {p.code && p.project_finish ? ' - ' : ''}
                          {p.project_finish ? `s/d ${p.project_finish}` : ''}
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
                    onClick={() => handleSelect(p.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent opacity-70',
                      p.id === currentId && 'bg-accent/60 opacity-100'
                    )}
                  >
                    <Folder className="h-4 w-4 text-gray-500 flex-shrink-0" />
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
          </div>
        </div>
      ) : null}
    </div>
  );
}