'use client';

import { useEffect, useState } from 'react';
import { getResourceAssignments, getAssignmentsByHsdId } from '@/app/actions/resources';

type Props = {
  resourceId?: string;
  hsdId?: string;
  projectId: string;
  resourceName: string;
  onClose: () => void;
};

type Assignment = {
  id: string;
  task_id: string;
  units: number;
  source: string | null;
  tasks:
    | { task_code: string; name: string }
    | { task_code: string; name: string }[]
    | null;
};

function pickTask(a: Assignment) {
  if (!a.tasks) return null;
  return Array.isArray(a.tasks) ? a.tasks[0] ?? null : a.tasks;
}

export function ResourceDetailDrawer({ resourceId, hsdId, projectId, resourceName, onClose }: Props) {
  const [rows, setRows] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const data = resourceId
        ? await getResourceAssignments(resourceId)
        : hsdId
          ? await getAssignmentsByHsdId(projectId, hsdId)
          : [];
      if (mounted) {
        setRows((data as unknown as Assignment[]) ?? []);
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [resourceId, hsdId, projectId]);

  const totalUnits = rows.reduce((s, r) => s + Number(r.units ?? 0), 0);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} />
      <aside className="fixed right-0 top-0 z-50 h-full w-full max-w-md overflow-y-auto bg-background shadow-2xl">
        <div className="border-b p-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold">{resourceName}</h2>
              <p className="text-xs text-muted-foreground">
                {rows.length} assignment - total {totalUnits.toFixed(2)} unit
              </p>
            </div>
            <button onClick={onClose} className="rounded border px-2 py-1 text-xs">
              Tutup
            </button>
          </div>
        </div>

        <div className="p-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Memuat...</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada assignment.</p>
          ) : (
            <div className="space-y-2">
              {rows.map((r) => {
                const t = pickTask(r);
                const dash = '-';
                return (
                  <div key={r.id} className="rounded border p-3 text-sm">
                    <div className="flex justify-between">
                      <span className="font-mono text-xs text-muted-foreground">
                        {t?.task_code ?? dash}
                      </span>
                      <span className="font-medium">{Number(r.units).toFixed(2)}</span>
                    </div>
                    <div className="mt-1">{t?.name ?? dash}</div>
                    {r.source && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        source: {r.source}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}