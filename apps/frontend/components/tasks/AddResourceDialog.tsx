'use client';

import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { Loader2, Search, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { listProjectResourcesForPicker, addTaskAssignment } from '@/app/actions/assignments';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  projectId: string;
  onSuccess?: () => void;
}

interface ResourceOption {
  id: string;
  code: string | null;
  name: string;
  category: string | null;
  unit: string | null;
  std_rate: number;
  source: string;
}

export function AddResourceDialog({ open, onOpenChange, taskId, projectId, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resources, setResources] = useState<ResourceOption[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [units, setUnits] = useState<number>(1);
  const [workHours, setWorkHours] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    setSelectedId(null);
    setUnits(1);
    setWorkHours(0);
    setSearch('');
    setLoading(true);
    listProjectResourcesForPicker(projectId)
      .then((data) => setResources((data as any) || []))
      .catch((err) => toast.error('Gagal load resources: ' + err.message))
      .finally(() => setLoading(false));
  }, [open, projectId]);

  const filtered = useMemo(() => {
    if (!search.trim()) return resources;
    const q = search.toLowerCase();
    return resources.filter(
      (r) =>
        (r.code || '').toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q),
    );
  }, [resources, search]);

  const selected = resources.find((r) => r.id === selectedId);

  const handleSubmit = async () => {
    if (!selectedId) {
      toast.error('Pilih resource dulu');
      return;
    }
    setSaving(true);
    try {
      const res = await addTaskAssignment(taskId, selectedId, Number(units) || 0, Number(workHours) || 0);
      if (res.ok) {
        toast.success(`Resource ditambahkan: ${selected?.name}`);
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error(res.error || 'Gagal tambah resource');
      }
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const inputCls = 'w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';
  const fmtRp = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => !saving && onOpenChange(false)} />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-hidden rounded-lg bg-white shadow-xl flex flex-col">
        <div className="border-b p-4">
          <h3 className="text-lg font-bold">Tambah Resource</h3>
          <p className="text-xs text-muted-foreground">Pilih resource dari Master Resource project</p>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode / nama..."
              className={cn(inputCls, 'pl-8')}
              disabled={loading}
            />
          </div>

          <div className="border rounded-md max-h-64 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8 text-gray-500 text-sm">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading...
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-500">
                {resources.length === 0
                  ? 'Belum ada resource di project ini'
                  : 'Tidak ada resource cocok'}
              </div>
            ) : (
              filtered.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={cn(
                    'w-full text-left px-3 py-2 text-xs border-b last:border-0 hover:bg-blue-50 transition-colors',
                    selectedId === r.id && 'bg-blue-100 ring-1 ring-blue-400',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-blue-600">{r.code || '-'}</span>
                        <span
                          className={cn(
                            'text-[9px] px-1 py-0.5 rounded',
                            r.category === 'Upah' && 'bg-emerald-100 text-emerald-700',
                            r.category === 'Bahan' && 'bg-amber-100 text-amber-700',
                            r.category === 'Alat' && 'bg-violet-100 text-violet-700',
                          )}
                        >
                          {r.category || 'Bahan'}
                        </span>
                      </div>
                      <div className="font-medium truncate">{r.name}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-[10px]">{fmtRp(r.std_rate)}</div>
                      <div className="text-[9px] text-gray-500">{r.unit || '-'}</div>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {selected && (
            <div className="border rounded-md p-3 bg-blue-50/60 space-y-3">
              <div className="text-xs">
                <div className="font-semibold text-blue-900">{selected.name}</div>
                <div className="text-gray-600">
                  {selected.code} · {selected.category} · {selected.unit}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">
                    Units ({selected.unit || 'unit'})
                  </label>
                  <input
                    type="number"
                    value={units}
                    onChange={(e) => setUnits(Number(e.target.value) || 0)}
                    min={0}
                    step={0.01}
                    className={inputCls}
                    disabled={saving}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">
                    Work Hours
                  </label>
                  <input
                    type="number"
                    value={workHours}
                    onChange={(e) => setWorkHours(Number(e.target.value) || 0)}
                    min={0}
                    step={0.5}
                    className={inputCls}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="text-xs text-gray-600 bg-white rounded p-2 border">
                Estimasi biaya:{' '}
                <strong className="font-mono">
                  {fmtRp(Number(units) * selected.std_rate)}
                </strong>
              </div>
            </div>
          )}
        </div>

        <div className="border-t p-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={saving || !selectedId}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
            Tambah
          </Button>
        </div>
      </div>
    </div>
  );
}