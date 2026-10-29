'use client';

import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { AHSPCard } from './AHSPCard';
import { FolderKanban, Layers } from 'lucide-react';
import { useRealtimeTable } from '@/hooks/use-realtime'; // <-- IMPORT REALTIME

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
}

export function AHSPTabsSwitcher({
  workingList,
  hsdList,
  projects,
  defaultProjectId,
}: Props) {
  // TAMBAHKAN BARIS INI UNTUK REALTIME
  useRealtimeTable('master_ahsp');
  useRealtimeTable('ahsp_components');

  const currentProject = useMemo(
    () => projects.find((p) => p.id === defaultProjectId) || null,
    [projects, defaultProjectId]
  );

  const filteredWorking = useMemo(() => {
    if (!defaultProjectId) return [];
    return workingList.filter((w) => w.project_id === defaultProjectId);
  }, [workingList, defaultProjectId]);

  return (
    <div className="space-y-4">
      {/* Info Master */}
      <div className="card-accent card-accent-blue p-3 flex items-start gap-2">
        <Layers className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs flex-1">
          <div className="font-medium text-blue-800">
            Working Copy Proyek ({filteredWorking.length})
          </div>
          <div className="text-muted-foreground mt-0.5">
            AHSP yang dapat dimodifikasi per-proyek. Untuk referensi Master SE 47/2026, buka menu <b>Master AHSP</b> di sidebar.
          </div>
        </div>
      </div>

      {/* Project Filter Badge (Info Only) */}
      {projects.length > 0 && (
        <div className="flex items-center gap-3 bg-muted/40 p-3 rounded-md border">
          <FolderKanban className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground">Working Copy Proyek:</span>
          <Badge className="text-xs gap-1.5 bg-primary/10 text-primary border-0 hover:bg-primary/15">
            {currentProject?.code ? '[' + currentProject.code + '] ' : ''}
            {currentProject?.name || 'Pilih Proyek Terlebih Dahulu'}
            <span className="text-[10px] opacity-70 tabular-nums">
              ({filteredWorking.length})
            </span>
          </Badge>
          <span className="text-[10px] text-muted-foreground italic ml-auto">
            *Data terisolasi per proyek
          </span>
        </div>
      )}

      {/* Working Copy List */}
      <div className="space-y-2">
        {!defaultProjectId ? (
          <div className="border-2 border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            Silakan pilih proyek terlebih dahulu di menu <b>Pilih Project</b> di bagian atas layar.
          </div>
        ) : filteredWorking.length === 0 ? (
          <div className="border-2 border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            Belum ada Working Copy untuk proyek ini. Klik <b>Tambah AHSP</b> untuk mengambil dari Master.
          </div>
        ) : (
          filteredWorking.map((a: any) => (
            <AHSPCard 
              key={a.id} 
              ahsp={a} 
              hsdList={hsdList} 
              mode="working" 
              projects={projects}
            />
          ))
        )}
      </div>
    </div>
  );
}