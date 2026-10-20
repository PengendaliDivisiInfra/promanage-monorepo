'use client';

import { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Users, Package, Wrench, Search, RefreshCw, Download,
  Pencil, Trash2, Loader2, Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  listProjectResources,
  updateResource,
  deleteResource,
  syncProjectResources,
} from '@/app/actions/resources';

// ============================================================
// TYPES
// ============================================================
interface ProjectResource {
  id: string;
  project_id: string;
  hsd_id: string | null;
  code: string | null;
  name: string;
  category: string | null;
  type: string;
  unit: string | null;
  std_rate: number;
  source: string;
  is_active: boolean;
  assignment_count: number;
}

interface Props {
  projectId: string;
  projectName: string;
  initialData: ProjectResource[];
  costRollup?: { total: number; by_category: Record<string, number> };
}

// ============================================================
// COMPONENT
// ============================================================
export function ProjectResourcesClient({
  projectId,
  projectName,
  initialData,
  costRollup,
}: Props) {
  const [data, setData] = useState<ProjectResource[]>(initialData);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ProjectResource | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // ============================================================
  // Filtered data
  // ============================================================
  const filtered = useMemo(() => {
    let result = data;
    if (filter !== 'all') {
      result = result.filter((r) => r.category === filter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (r) =>
          (r.code || '').toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q),
      );
    }
    return result;
  }, [data, filter, search]);

  // ============================================================
  // Stats
  // ============================================================
  const stats = useMemo(() => {
    const byCat: Record<string, number> = { Upah: 0, Bahan: 0, Alat: 0 };
    data.forEach((r) => {
      const c = r.category || 'Bahan';
      byCat[c] = (byCat[c] || 0) + 1;
    });
    return {
      total: data.length,
      upah: byCat.Upah || 0,
      bahan: byCat.Bahan || 0,
      alat: byCat.Alat || 0,
    };
  }, [data]);

  const fmtNum = (n: number, dec = 2) =>
    Number(n).toLocaleString('id-ID', { maximumFractionDigits: dec });
  const fmtRp = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(n);

  // ============================================================
  // Actions
  // ============================================================
  const handleReload = () => {
    startTransition(async () => {
      const res = await listProjectResources(projectId);
      if (res.ok) {
        setData(res.data as ProjectResource[]);
        toast.success(`Reload: ${res.data.length} resource`);
      } else {
        toast.error(res.error || 'Gagal reload');
      }
    });
  };

  const handleSync = () => {
    startTransition(async () => {
      const res = await syncProjectResources(projectId);
      if (res.ok) {
        toast.success(`Sync: ${res.processed}/${res.total} task diproses`);
        const reload = await listProjectResources(projectId);
        if (reload.ok) setData(reload.data as ProjectResource[]);
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal sync');
      }
    });
  };

  const handleSave = async (patch: { name: string; std_rate: number; unit: string }) => {
    if (!editing) return;
    const res = await updateResource(projectId, editing.id, patch);
    if (res.ok) {
      toast.success('Resource diupdate');
      setData((prev) =>
        prev.map((r) => (r.id === editing.id ? { ...r, ...patch } : r)),
      );
      setEditing(null);
      router.refresh();
    } else {
      toast.error(res.error || 'Gagal update');
    }
  };

  const handleDelete = async (r: ProjectResource) => {
    if (!confirm(`Nonaktifkan resource "${r.name}"?\n\nResource dengan assignment aktif tidak bisa dihapus.`)) return;
    const res = await deleteResource(projectId, r.id);
    if (res.ok) {
      toast.success('Resource dinonaktifkan');
      setData((prev) => prev.filter((x) => x.id !== r.id));
      router.refresh();
    } else {
      toast.error(res.error || 'Gagal hapus');
    }
  };

  const handleExport = () => {
    const headers = ['Kode', 'Nama', 'Kategori', 'Tipe', 'Satuan', 'Std Rate', 'Source', 'Assignments'];
    const rows = filtered.map((r) => [
      r.code || '',
      r.name,
      r.category || '',
      r.type,
      r.unit || '',
      r.std_rate.toFixed(2),
      r.source,
      String(r.assignment_count),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resources-${projectName.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ============================================================
  // Empty state
  // ============================================================
  if (data.length === 0) {
    return (
      <div className="text-center py-16 border-2 border-dashed rounded-lg bg-white">
        <Layers className="h-12 w-12 mx-auto text-gray-400 mb-3" />
        <h3 className="font-semibold text-lg mb-1">Belum Ada Resource</h3>
        <p className="text-sm text-gray-500 mb-4 max-w-md mx-auto">
          Resource akan otomatis muncul saat Anda assign <strong>AHSP + Volume</strong> ke task,
          lalu klik tombol <strong>Sync Resources</strong>.
        </p>
        <Button onClick={handleSync} disabled={isPending} variant="outline">
          {isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1" />}
          Sync Resources Sekarang
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Resource" value={stats.total} icon={Layers} color="blue" />
        <StatCard label="Upah" value={stats.upah} icon={Users} color="emerald" />
        <StatCard label="Bahan" value={stats.bahan} icon={Package} color="amber" />
        <StatCard label="Alat" value={stats.alat} icon={Wrench} color="violet" />
      </div>

      {/* Cost rollup (kalau ada) */}
      {costRollup && costRollup.total > 0 && (
        <div className="border rounded-lg p-4 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="text-xs text-blue-700 uppercase font-semibold mb-1">
            Estimasi Biaya (Units x Std Rate)
          </div>
          <div className="text-2xl font-bold text-blue-900">{fmtRp(costRollup.total)}</div>
          <div className="flex gap-4 mt-2 text-xs text-blue-700">
            <span>Upah: {fmtRp(costRollup.by_category.Upah || 0)}</span>
            <span>Bahan: {fmtRp(costRollup.by_category.Bahan || 0)}</span>
            <span>Alat: {fmtRp(costRollup.by_category.Alat || 0)}</span>
          </div>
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

          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode / nama..."
              className="pl-8 pr-3 py-1.5 text-xs border rounded-md w-56 focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReload} disabled={isPending}>
            <RefreshCw className={cn('h-3.5 w-3.5 mr-1', isPending && 'animate-spin')} />
            Reload
          </Button>
          <Button variant="outline" size="sm" onClick={handleSync} disabled={isPending}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Sync
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5 mr-1" />
            Export
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="border rounded-md overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-3 py-2 font-semibold w-24">Kode</th>
                <th className="text-left px-3 py-2 font-semibold">Nama</th>
                <th className="text-left px-3 py-2 font-semibold w-20">Kategori</th>
                <th className="text-left px-3 py-2 font-semibold w-16">Satuan</th>
                <th className="text-right px-3 py-2 font-semibold w-32">Std Rate</th>
                <th className="text-left px-3 py-2 font-semibold w-20">Source</th>
                <th className="text-right px-3 py-2 font-semibold w-20">Assign</th>
                <th className="text-right px-3 py-2 font-semibold w-20">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-gray-400 text-xs">
                    Tidak ada resource cocok dengan filter
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-blue-50/40">
                    <td className="px-3 py-2 font-mono text-[11px] text-gray-700">{r.code || '-'}</td>
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded font-medium',
                          r.category === 'Upah' && 'bg-emerald-100 text-emerald-700',
                          r.category === 'Bahan' && 'bg-amber-100 text-amber-700',
                          r.category === 'Alat' && 'bg-violet-100 text-violet-700',
                        )}
                      >
                        {r.category || 'Bahan'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">{r.unit || '-'}</td>
                    <td className="px-3 py-2 text-right font-mono">
                      {r.std_rate > 0 ? fmtRp(r.std_rate) : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded',
                          r.source === 'ahsp_auto'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-700',
                        )}
                      >
                        {r.source === 'ahsp_auto' ? 'Auto' : 'Manual'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-gray-600">{r.assignment_count}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditing(r)}
                          className="p-1 hover:bg-blue-100 rounded text-blue-600"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="p-1 hover:bg-red-100 rounded text-red-600"
                          title="Nonaktifkan"
                          disabled={r.assignment_count > 0}
                        >
                          <Trash2 className={cn('h-3.5 w-3.5', r.assignment_count > 0 && 'opacity-30')} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-xs text-gray-500">
        Resource di-<strong>auto-sync</strong> dari AHSP components saat task di-explode.
        Edit manual akan di-preserve saat re-sync (hanya data <em>ahsp_auto</em> yang di-update).
      </div>

      {/* Edit dialog */}
      {editing && (
        <EditDialog
          resource={editing}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
          fmtRp={fmtRp}
        />
      )}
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

// ============================================================
// EDIT DIALOG
// ============================================================
function EditDialog({
  resource,
  onSave,
  onCancel,
  fmtRp,
}: {
  resource: ProjectResource;
  onSave: (patch: { name: string; std_rate: number; unit: string }) => Promise<void>;
  onCancel: () => void;
  fmtRp: (n: number) => string;
}) {
  const [name, setName] = useState(resource.name);
  const [rate, setRate] = useState(resource.std_rate);
  const [unit, setUnit] = useState(resource.unit || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), std_rate: Number(rate) || 0, unit: unit.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-5">
        <h3 className="font-semibold mb-1">Edit Resource</h3>
        <p className="text-xs text-gray-500 mb-4">
          Kode: <span className="font-mono">{resource.code}</span> | Source: {resource.source}
        </p>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-gray-700 block mb-1">Nama</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">
                Std Rate (Rp)
              </label>
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
              <div className="text-[10px] text-gray-500 mt-1">{fmtRp(rate)}</div>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 block mb-1">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>
            Batal
          </Button>
          <Button size="sm" onClick={handleSubmit} disabled={saving || !name.trim()}>
            {saving ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : null}
            Simpan
          </Button>
        </div>
      </div>
    </div>
  );
}