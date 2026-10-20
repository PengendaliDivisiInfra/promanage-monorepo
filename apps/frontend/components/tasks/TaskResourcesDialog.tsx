'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Loader2, Package, RefreshCw } from 'lucide-react';
import { getTaskResources } from '@/app/actions/task-resources';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string | null;
  taskName?: string;
}

interface TaskResource {
  id: string;
  component_type: string;
  coefficient: number;
  volume: number;
  total_native: number;
  native_unit: string;
  total_normalized: number | null;
  normalized_unit: string | null;
  conversion_factor: number | null;
  hsd: { code: string; name: string; category: string };
}

export function TaskResourcesDialog({ open, onOpenChange, taskId, taskName }: Props) {
  const [loading, setLoading] = useState(false);
  const [resources, setResources] = useState<TaskResource[]>([]);

  useEffect(() => {
    if (!open || !taskId) return;
    setLoading(true);
    getTaskResources(taskId)
      .then((data) => setResources((data as any) || []))
      .catch((err) => toast.error('Gagal load resource: ' + err.message))
      .finally(() => setLoading(false));
  }, [open, taskId]);

  if (!open) return null;

  const grouped: Record<string, TaskResource[]> = { Upah: [], Bahan: [], Alat: [] };
  resources.forEach(r => {
    const t = r.component_type || 'Bahan';
    if (!grouped[t]) grouped[t] = [];
    grouped[t].push(r);
  });

  const fmtNum = (n: number | null, dec = 2) => {
    if (n === null || n === undefined) return '-';
    return Number(n).toLocaleString('id-ID', { maximumFractionDigits: dec });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" />
              Resource Task
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">{taskName || '—'}</p>
          </div>
          <button type="button" onClick={() => onOpenChange(false)} className="text-gray-400 hover:text-gray-700 text-xl leading-none">×</button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-gray-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading resources...
          </div>
        ) : resources.length === 0 ? (
          <div className="text-center py-12 text-sm text-gray-500 border-2 border-dashed rounded-md">
            Belum ada resource. Assign AHSP + Volume ke task ini, lalu simpan.
          </div>
        ) : (
          <div className="space-y-4">
            {(['Upah', 'Bahan', 'Alat'] as const).map(cat => {
              const items = grouped[cat] || [];
              if (items.length === 0) return null;

              return (
                <div key={cat} className="border rounded-md overflow-hidden">
                  <div className="bg-gray-100 px-3 py-2 font-semibold text-sm flex justify-between">
                    <span>{cat}</span>
                    <span className="text-xs text-gray-500">{items.length} resource</span>
                  </div>
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-2 py-1.5 w-16">Kode</th>
                        <th className="text-left px-2 py-1.5">Nama</th>
                        <th className="text-right px-2 py-1.5 w-20">Koef</th>
                        <th className="text-right px-2 py-1.5 w-24">Total Native</th>
                        <th className="text-right px-2 py-1.5 w-28">Setelah Konversi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(r => (
                        <tr key={r.id} className="border-b last:border-0">
                          <td className="px-2 py-1.5 font-mono text-[10px] text-gray-600">{r.hsd?.code}</td>
                          <td className="px-2 py-1.5">{r.hsd?.name}</td>
                          <td className="px-2 py-1.5 text-right font-mono">{Number(r.coefficient).toFixed(4)}</td>
                          <td className="px-2 py-1.5 text-right font-mono">
                            {fmtNum(r.total_native)} <span className="text-gray-500">{r.native_unit}</span>
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-blue-700 font-semibold">
                            {r.total_normalized !== null ? (
                              <>
                                {fmtNum(r.total_normalized)} <span className="text-gray-500">{r.normalized_unit}</span>
                              </>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}

            <div className="text-xs text-gray-500 flex items-center gap-1.5">
              <RefreshCw className="h-3 w-3" />
              Auto-refresh setiap task di-update. Conversion: Jam→OH (×0.125), kg→m³ (density per project).
            </div>
          </div>
        )}
      </div>
    </div>
  );
}