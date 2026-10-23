'use client';

import { useEffect, useState } from 'react';
import { getTasksByProjectAction } from '@/app/actions/tasks';
import dynamic from 'next/dynamic';

// DYNAMIC IMPORT untuk GanttChart
const GanttChart = dynamic(() => import('./GanttChart').then((mod) => mod.GanttChart), {
  ssr: false,
  loading: () => (
    <div className="h-96 flex items-center justify-center border rounded-lg bg-muted/20 text-sm animate-pulse">
      Menyiapkan visualisasi jadwal...
    </div>
  ),
});

interface Props {
  projectId: string;
  projectName: string;
  projectStartDate: string;
}

export default function GanttShell({ projectId, projectName, projectStartDate }: Props) {
  const [tasks, setTasks] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getTasksByProjectAction(projectId);
        if (!cancelled) {
          setTasks(result || []);
        }
      } catch (err) {
        console.error('[GanttShell] fetch error:', err);
        if (!cancelled) setTasks([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="rounded-lg border bg-white p-4">
          <div className="mb-3 h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="space-y-2">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-3 w-12 animate-pulse rounded bg-muted" />
                <div className="h-3 w-32 animate-pulse rounded bg-muted" />
                <div
                  className="h-3 animate-pulse rounded bg-muted"
                  style={{ width: 100 + (i % 4) * 40 }}
                />
              </div>
            ))}
          </div>
        </div>
        <p className="text-center text-xs text-muted-foreground">Memuat data jadwal...</p>
      </div>
    );
  }

  if (!tasks || tasks.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center text-sm text-muted-foreground">
        Belum ada task di project ini. Tambahkan task dulu di halaman <b>Task Sheet</b>.
      </div>
    );
  }

  return (
    <GanttChart
      tasks={tasks as any}
      projectId={projectId}
      projectStartDate={projectStartDate}
    />
  );
}