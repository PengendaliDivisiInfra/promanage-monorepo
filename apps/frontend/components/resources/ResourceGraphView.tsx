'use client';

import { useState, useMemo, useEffect } from 'react';
import {
  Users, Package, Wrench, AlertTriangle, TrendingUp, Layers,
  X, Pencil, Download, Loader2, Save,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { updateResourceCapacity } from '@/app/actions/resources';

interface WeekCol {
  week_start: string;
  week_label: string;
}

interface ResourceRow {
  id: string;
  code: string | null;
  name: string;
  category: string | null;
  unit: string | null;
  weekly: number[];
  total_cost: number;
  overallocated_count: number;
  source?: 'ahsp' | 'manual';
}

interface WorkloadSummary {
  weeks: WeekCol[];
  resources: ResourceRow[];
  overallocated_total: number;
}

interface Props {
  data: WorkloadSummary;
  projectId: string;
  projectName: string;
}

const DEFAULT_CAPACITY = 100;

export function ResourceGraphView({ data, projectId, projectName }: Props) {
  const [filter, setFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'manual' | 'ahsp'>('all');
  const [editing, setEditing] = useState<ResourceRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Load dismiss state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setBannerDismissed(localStorage.getItem(`pm_workload_banner_${projectId}`) === '1');
  }, [projectId]);

  const handleDismissBanner = () => {
    localStorage.setItem(`pm_workload_banner_${projectId}`, '1');
    setBannerDismissed(true);
  };

  const handleSaveCapacity = async (resourceId: string, maxUnits: number) => {
    // Strip prefix dari union key (res: / hsd:)
    const cleanId = resourceId.replace(/^res:/, '').replace(/^hsd:/, '');
    if (!cleanId) { toast.error('ID resource tidak valid'); return; }
    setSaving(true);
    try {
      const res = await updateResourceCapacity(projectId, cleanId, maxUnits);
      if (res.ok) {
        toast.success('Capacity diupdate');
        setEditing(null);
        // Refresh page data
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal update');
      }
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    let list = data.resources;
    if (filter !== 'all') list = list.filter((r) => r.category === filter);
    if (sourceFilter !== 'all') {
      list = list.filter((r) => (r.source || 'ahsp') === sourceFilter);
    }
    return list;
  }, [data.resources, filter, sourceFilter]);

  const stats = useMemo(() => {
    const cats = { Upah: 0, Bahan: 0, Alat: 0 } as Record<string, number>;
    data.resources.forEach((r) => {
      const c = r.category || 'Bahan';
      cats[c] = (cats[c] || 0) + 1;
    });
    let manual = 0, ahsp = 0;
    data.resources.forEach((r) => {
      if ((r.source || 'ahsp') === 'manual') manual++;
      else ahsp++;
    });
    return {
      total: data.resources.length,
      upah: cats.Upah || 0,
      bahan: cats.Bahan || 0,
      alat: cats.Alat || 0,
      manual,
      ahsp,
    };
  }, [data.resources]);

  const maxPerResource = useMemo(() => {
    const map = new Map<string, number>();
    data.resources.forEach((r) => {
      map.set(r.id, Math.max(1, ...r.weekly));
    });
    return map;
  }, [data.resources]);

  const fmtNum = (n: number) =>
    Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });

  const cellColor = (value: number, max: number, source?: 'ahsp' | 'manual') => {
    if (value === 0) return 'bg-gray-50 text-gray-300';
    const ratio = value / max;
    // AHSP-driven material: skala biru (tanpa konsep overallocated)
    if (source === 'ahsp') {
      if (ratio > 0.75) return 'bg-blue-200 text-blue-900 font-semibold';
      if (ratio > 0.5) return 'bg-blue-100 text-blue-900';
      if (ratio > 0.25) return 'bg-sky-50 text-sky-800';
      return 'bg-slate-50 text-slate-700';
    }
    // Manual resource: heatmap intensitas + overallocated
    if (ratio > 1.0) return 'bg-red-200 text-red-900 font-bold';
    if (ratio > 0.75) return 'bg-orange-200 text-orange-900 font-semibold';
    if (ratio > 0.5) return 'bg-amber-100 text-amber-900';
    if (ratio > 0.25) return 'bg-emerald-100 text-emerald-900';
    return 'bg-emerald-50 text-emerald-800';
  };

  // ============================================================
  // EXPORT CSV
  // ============================================================
  const handleExport = () => {
    const headers = ['Kode', 'Nama', 'Kategori', ...data.weeks.map((w) => w.week_label)];
    const rows = filtered.map((r) => [
      r.code || '',
      r.name,
      r.category || '',
      ...r.weekly.map((v) => v.toFixed(2)),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resource-workload-${projectName.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Export ${filtered.length} resource`);
  };

  if (data.weeks.length === 0 || data.resources.length === 0) {
    return (
      <div className="text-center py-16 border-2 border-dashed rounded-lg bg-white">
        <Layers className="h-12 w-12 mx-auto text-gray-400 mb-3" />
        <h3 className="font-semibold text-lg mb-1">Belum Ada Data Workload</h3>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          Workload <strong>AHSP</strong> muncul setelah Anda assign
          <strong> AHSP + Volume</strong> ke task. Workload <strong>Manual</strong> muncul
          setelah Anda assign <strong>resource</strong> di Task Sheet. Keduanya butuh
          <strong> start date</strong> & <strong>finish date</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Resource" value={stats.total} icon={Layers} color="blue" />
        <StatCard label="Upah" value={stats.upah} icon={Users} color="emerald" />
        <StatCard label="Bahan" value={stats.bahan} icon={Package} color="amber" />
        <StatCard label="Alat" value={stats.alat} icon={Wrench} color="violet" />
      </div>

      {/* Overallocation warning (dismissable) */}
      {data.overallocated_total > 0 && !bannerDismissed && (
        <div className="border border-red-200 bg-red-50 rounded-lg p-3 flex items-center justify-between gap-2 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <div>
              <strong>{data.overallocated_total} minggu overallocated</strong> di{' '}
              {data.resources.filter((r) => r.overallocated_count > 0).length} resource.
              Cek sel berwarna merah untuk lihat detail.
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismissBanner}
            className="text-red-700 hover:text-red-900 shrink-0"
            title="Sembunyikan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 rounded-md border p-0.5">
            {(['all', 'Upah', 'Bahan', 'Alat'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded transition-colors',
                filter === f
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-gray-100 text-gray-600',
              )}
            >
                {f === 'all' ? `Semua (${stats.total})` : f}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-md border p-0.5">
            {([
              { v: 'all' as const, label: `Semua (${stats.total})` },
              { v: 'manual' as const, label: `Manual (${stats.manual})` },
              { v: 'ahsp' as const, label: `AHSP (${stats.ahsp})` },
            ]).map(({ v, label }) => (
              <button
                key={v}
                type="button"
                onClick={() => setSourceFilter(v)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded transition-colors',
                  sourceFilter === v
                    ? 'bg-purple-600 text-white'
                    : 'hover:bg-gray-100 text-gray-600',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center gap-2 text-[10px] text-gray-500">
            <span className="font-semibold">Intensitas:</span>
            <span className="w-3 h-3 rounded bg-emerald-50 border border-emerald-200"></span>
            <span>Rendah</span>
            <span className="w-3 h-3 rounded bg-amber-100 border border-amber-200"></span>
            <span>Sedang</span>
            <span className="w-3 h-3 rounded bg-orange-200 border border-orange-300"></span>
            <span>Tinggi</span>
            <span className="w-3 h-3 rounded bg-red-200 border border-red-300"></span>
            <span>Overallocated</span>
          </div>

          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5 mr-1" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Heatmap */}
      <div className="border rounded-lg overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="text-xs" style={{ minWidth: '100%' }}>
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="sticky left-0 bg-gray-50 z-10 text-left px-3 py-2 font-semibold w-64 min-w-[256px] border-r">
                  Resource
                </th>
                <th className="text-right px-2 py-2 font-semibold w-20 border-r">
                  Total Cost
                </th>
                {data.weeks.map((w) => (
                  <th
                    key={w.week_start}
                    className="text-center px-1.5 py-2 font-semibold text-[10px] text-gray-600 w-16"
                    title={`Minggu mulai ${w.week_start}`}
                  >
                    {w.week_label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={data.weeks.length + 2} className="text-center py-8 text-gray-400">
                    Tidak ada resource cocok
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const max = maxPerResource.get(r.id) || 1;
                  return (
                    <tr key={r.id} className="border-b last:border-0 hover:bg-blue-50/30">
                      <td className="sticky left-0 bg-white z-10 px-3 py-2 border-r">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'text-[9px] px-1 py-0.5 rounded font-medium shrink-0',
                              r.category === 'Upah' && 'bg-emerald-100 text-emerald-700',
                              r.category === 'Bahan' && 'bg-amber-100 text-amber-700',
                              r.category === 'Alat' && 'bg-violet-100 text-violet-700',
                            )}
                          >
                            {r.category || 'Bahan'}
                          </span>
                          <span
                            className={cn(
                              'text-[8px] px-1 py-0.5 rounded font-bold shrink-0 uppercase',
                              (r.source || 'ahsp') === 'manual'
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-sky-100 text-sky-700',
                            )}
                            title={(r.source || 'ahsp') === 'manual' ? 'Manual resource' : 'AHSP-driven material'}
                          >
                            {(r.source || 'ahsp') === 'manual' ? 'MNL' : 'AHS'}
                          </span>
                          <span className="font-mono text-[10px] text-blue-600 shrink-0">
                            {r.code}
                          </span>
                          <span className="truncate" title={r.name}>
                            {r.name}
                          </span>
                          {(r.source || 'ahsp') === 'manual' && (
                            <button
                              type="button"
                              onClick={() => setEditing(r)}
                              className="ml-auto shrink-0 p-0.5 rounded text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                              title="Edit capacity"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        {r.overallocated_count > 0 && (
                          <div className="text-[9px] text-red-600 mt-0.5 flex items-center gap-1">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {r.overallocated_count} minggu overallocated
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-[10px] border-r text-gray-700">
                        {r.total_cost > 0
                          ? 'Rp ' + (r.total_cost / 1000).toFixed(0) + 'k'
                          : '-'}
                      </td>
                      {r.weekly.map((v, wIdx) => (
                        <td
                          key={wIdx}
                          className={cn(
                            'text-center py-1.5 text-[10px] transition-colors',
                            cellColor(v, max, r.source),
                          )}
                          title={`${fmtNum(v)} ${r.unit || ''} - minggu ${data.weeks[wIdx].week_label}`}
                        >
                          {v > 0 ? fmtNum(v) : '·'}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-[11px] text-gray-500 flex items-start gap-1.5">
        <TrendingUp className="h-3 w-3 shrink-0 mt-0.5" />
        <div>
          Klik <Pencil className="h-2.5 w-2.5 inline" /> untuk edit kapasitas mingguan
          resource <strong>Manual</strong> (default {DEFAULT_CAPACITY} unit).
          Overallocated = total units/minggu &gt; kapasitas.
          Baris <strong>AHSP</strong> (biru) bersifat material kebutuhan, tidak overallocated.
        </div>
      </div>

      {/* Edit Capacity Dialog */}
      {editing && (
        <EditCapacityDialog
          resource={editing}
          saving={saving}
          onSave={handleSaveCapacity}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

// ============================================================
// EDIT CAPACITY DIALOG
// ============================================================
function EditCapacityDialog({
  resource,
  saving,
  onSave,
  onClose,
}: {
  resource: ResourceRow;
  saving: boolean;
  onSave: (id: string, maxUnits: number) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState<number>(DEFAULT_CAPACITY);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => !saving && onClose()} />
      <div className="relative z-10 w-full max-w-sm rounded-lg bg-white shadow-xl">
        <div className="border-b p-4">
          <h3 className="text-lg font-bold">Edit Kapasitas</h3>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {resource.code} · {resource.name}
          </p>
        </div>
        <div className="p-4 space-y-3">
          <div>
            <label className="text-xs font-medium text-gray-700 block mb-1">
              Kapasitas mingguan maks ({resource.unit || 'unit'})
            </label>
            <input
              type="number"
              value={value}
              onChange={(e) => setValue(Number(e.target.value) || 0)}
              min={1}
              step={1}
              className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              disabled={saving}
              autoFocus
            />
            <div className="text-[10px] text-gray-500 mt-1">
              Default: {DEFAULT_CAPACITY} unit/minggu. Overallocated kalau workload &gt; nilai ini.
            </div>
          </div>
        </div>
        <div className="border-t p-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={() => onSave(resource.id, value)} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Simpan
          </Button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// STAT CARD
// ============================================================
function StatCard({ label, value, icon: Icon, color }: any) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    violet: 'bg-violet-50 text-violet-700 border-violet-200',
  };
  return (
    <div className={cn('border rounded-lg p-3 flex items-center gap-3', colors[color])}>
      <Icon className="h-6 w-6 shrink-0" />
      <div>
        <div className="text-[10px] uppercase tracking-wider opacity-80">{label}</div>
        <div className="text-xl font-bold">{value}</div>
      </div>
    </div>
  );
}