'use client';

import { useMemo, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { AHSPCard } from './AHSPCard';
import { FolderKanban, X, Layers } from 'lucide-react';

interface ProjectOpt {
  id: string;
  code: string;
  name: string;
}

interface Props {
  masterList: any[];
  workingList: any[];
  hsdList: any[];
  projects: ProjectOpt[];
  defaultProjectId?: string | null;
  isAdmin?: boolean;
}

function extractCount(data: any): number {
  if (!data) return 0;
  if (Array.isArray(data)) return data.length;
  return Array.isArray(data.tasks) ? data.tasks.length : 0;
}

export function AHSPTabsSwitcher({
  workingList,
  hsdList,
  projects,
  defaultProjectId,
}: Props) {
  const [projectFilter, setProjectFilter] = useState<string>(defaultProjectId || '');
  const [showAllProjects, setShowAllProjects] = useState(false);

  useEffect(() => {
    setProjectFilter(defaultProjectId || '');
    setShowAllProjects(false);
  }, [defaultProjectId]);

  const currentProject = useMemo(
    () => projects.find((p) => p.id === defaultProjectId) || null,
    [projects, defaultProjectId]
  );

  const filteredWorking = useMemo(() => {
    if (!projectFilter) return workingList;
    return workingList.filter((w) => w.project_id === projectFilter);
  }, [workingList, projectFilter]);

  return (
    <div className="space-y-4">
      {/* Info Master */}
      <div className="card-accent card-accent-blue p-3 flex items-start gap-2">
        <Layers className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs flex-1">
          <div className="font-medium text-blue-800">
            Working Copy Proyek ({workingList.length})
          </div>
          <div className="text-muted-foreground mt-0.5">
            AHSP yang dapat dimodifikasi per-proyek. Untuk referensi Master SE 47/2026, buka menu <b>Master AHSP</b> di sidebar.
          </div>
        </div>
      </div>

      {/* Project Filter Badge */}
      {projects.length > 0 && (
        <div className="flex items-center gap-3 bg-muted/40 p-3 rounded-md border">
          <FolderKanban className="h-4 w-4 text-muted-foreground shrink-0" />

          {!showAllProjects ? (
            <>
              <span className="text-xs text-muted-foreground">Working Copy Proyek:</span>
              <Badge className="text-xs gap-1.5 bg-primary/10 text-primary border-0 hover:bg-primary/15">
                {currentProject?.code ? '[' + currentProject.code + '] ' : ''}
                {currentProject?.name || 'Semua Proyek'}
                <span className="text-[10px] opacity-70 tabular-nums">
                  ({filteredWorking.length})
                </span>
              </Badge>
              <span className="text-[10px] text-muted-foreground italic">
                auto dari Project Switcher
              </span>
              <button
                type="button"
                onClick={() => setShowAllProjects(true)}
                className="ml-auto text-[10px] text-primary hover:underline"
              >
                Lihat semua proyek
              </button>
            </>
          ) : (
            <>
              <span className="text-xs text-muted-foreground">Filter Proyek:</span>
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="text-sm border rounded px-2 py-1 bg-background"
              >
                <option value="">Semua Proyek ({workingList.length})</option>
                {projects.map((p) => {
                  const count = workingList.filter((w) => w.project_id === p.id).length;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.code ? '[' + p.code + '] ' : ''}{p.name} ({count})
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={() => {
                  setShowAllProjects(false);
                  setProjectFilter(defaultProjectId || '');
                }}
                className="ml-auto text-[10px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                <X className="h-3 w-3" />
                Tutup
              </button>
            </>
          )}
        </div>
      )}

      {/* Working Copy List */}
      <div className="space-y-2">
        {filteredWorking.length === 0 ? (
          <div className="border-2 border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            Belum ada Working Copy. Klik <b>Tambah AHSP</b> untuk mengambil dari Master atau buat manual.
          </div>
        ) : (
          filteredWorking.map((a: any) => (
            <AHSPCard key={a.id} ahsp={a} hsdList={hsdList} mode="working" />
          ))
        )}
      </div>
    </div>
  );
}