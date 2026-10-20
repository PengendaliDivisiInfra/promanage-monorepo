'use client';

import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Download, Package, Users, Wrench, Layers, Plus, Trash2, Database,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { bulkDeleteResources } from '@/app/actions/resources';
import { AddResourceDialog } from './AddResourceDialog';
import { ResourceDetailDrawer } from './ResourceDetailDrawer';

interface ResourceRow {
  hsd_id: string;
  code: string;
  name: string;
  category: string;
  native_unit: string;
  normalized_unit: string | null;
  total_native: number;
  total_normalized: number;
  rows_count: number;
}

interface ManualResource {
  id: string;
  hsd_id?: string | null;
  name: string;
  category: string;
  unit: string;
  std_rate: number;
  source: string;
  is_active: boolean;
}

interface Props {
  data: ResourceRow[];
  manualResources: ManualResource[];
  projectId: string;
  projectName: string;
}

export function ResourceSheetClient({ data, manualResources, projectId, projectName }: Props) {
  const [filter, setFilter] = useState<string>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<{ id?: string; hsdId?: string; name: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const grouped = useMemo(() => {
    const g: Record<string, ResourceRow[]> = { Upah: [], Bahan: [], Alat: [] };
    data.forEach((r) => {
      const c = r.category || 'Bahan';
      if (!g[c]) g[c] = [];
      g[c].push(r);
    });
    return g;
  }, [data]);

  const manualFiltered = useMemo(
    () => manualResources.filter((r) => filter === 'all' || r.category === filter),
    [manualResources, filter],
  );

  const stats = useMemo(
    () => ({
      Upah: grouped.Upah.length,
      Bahan: grouped.Bahan.length,
      Alat: grouped.Alat.length,
      total: data.length,
      manual: manualResources.length,
    }),
    [grouped, data, manualResources],
  );

  const fmtNum = (n: number, dec = 2) =>
    Number(n).toLocaleString('id-ID', { maximumFractionDigits: dec });
  const fmtRp = (n: number) => 'Rp ' + Number(n).toLocaleString('id-ID');

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  const toggleAll = () => {
    if (selected.size === manualFiltered.length && manualFiltered.length > 0) {
      setSelected(new Set());
    } else {
      setSelected(new Set(manualFiltered.map((r) => r.id)));
    }
  };

  const handleBulkDelete = () => {
    if (!selected.size) return;
    if (!confirm('Hapus ' + selected.size + ' resource terpilih?')) return;
    startTransition(async () => {
      const res = await bulkDeleteResources(Array.from(selected));
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal hapus');
        return;
      }
      toast.success((res.deleted ?? 0) + ' resource dihapus');
      setSelected(new Set());
    });
  };

  const handleExport = () => {
    const headers = ['Kategori', 'Kode', 'Nama', 'Total Native', 'Satuan Native', 'Total Normalized', 'Satuan Normalized'];
    const rows = data.map((r) => [
      r.category, r.code, r.name,
      r.total_native.toFixed(4), r.native_unit,
      r.total_normalized ? r.total_normalized.toFixed(4) : '',
      r.normalized_unit || '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resource-sheet-' + projectName.replace(/\s+/g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const StatCard = ({ label, value, icon: Icon, color }: any) => {
    const colors: Record<string, string> = {
      blue: 'bg-blue-50 text-blue-700 border-blue-200',
      emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      amber: 'bg-amber-50 text-amber-700 border-amber-200',
      violet: 'bg-violet-50 text-violet-700 border-violet-200',
      slate: 'bg-slate-50 text-slate-700 border-slate-200',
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
  };

  const isEmpty = data.length === 0 && manualResources.length === 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total Resource" value={stats.total} icon={Layers} color="blue" />
        <StatCard label="Upah" value={stats.Upah} icon={Users} color="emerald" />
        <StatCard label="Bahan" value={stats.Bahan} icon={Package} color="amber" />
        <StatCard label="Alat" value={stats.Alat} icon={Wrench} color="violet" />
        <StatCard label="Manual" value={stats.manual} icon={Database} color="slate" />
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 rounded-md border p-0.5">
          {(['all', 'Upah', 'Bahan', 'Alat'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium rounded transition-colors',
                filter === f ? 'bg-primary text-primary-foreground' : 'hover:bg-gray-100 text-gray-600',
              )}
            >
              {f === 'all' ? 'Semua (' + stats.total + ')' : f + ' (' + stats[f as 'Upah' | 'Bahan' | 'Alat'] + ')'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBulkDelete}
              disabled={pending}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Hapus ({selected.size})
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Tambah Manual
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" />
            Export CSV
          </Button>
        </div>
      </div>

      {manualResources.length > 0 && (
        <div className="border rounded-md overflow-hidden bg-white">
          <div className="bg-slate-100 px-3 py-2 flex items-center justify-between border-b">
            <span className="font-semibold text-sm flex items-center gap-2">
              <Database className="h-4 w-4" />
              Resource Manual / Sewa / Jasa
            </span>
            <span className="text-xs text-gray-500">{manualFiltered.length} item</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-3 py-2 w-8">
                    <input
                      type="checkbox"
                      checked={selected.size === manualFiltered.length && manualFiltered.length > 0}
                      onChange={toggleAll}
                    />
                  </th>
                  <th className="text-left px-3 py-2 font-semibold w-24">Kategori</th>
                  <th className="text-left px-3 py-2 font-semibold">Nama</th>
                  <th className="text-left px-3 py-2 font-semibold w-20">Satuan</th>
                  <th className="text-right px-3 py-2 font-semibold w-32">Harga Satuan</th>
                  <th className="text-left px-3 py-2 font-semibold w-20">Sumber</th>
                  <th className="text-right px-3 py-2 font-semibold w-20">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {manualFiltered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-6 text-gray-400">
                      Tidak ada item pada filter ini
                    </td>
                  </tr>
                ) : (
                  manualFiltered.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b last:border-0 hover:bg-slate-50 cursor-pointer"
                      onClick={() => setDetail({ id: r.id, name: r.name })}
                    >
                      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected.has(r.id)}
                          onChange={() => toggleOne(r.id)}
                        />
                      </td>
                      <td className="px-3 py-2 capitalize">{r.category}</td>
                      <td className="px-3 py-2">{r.name}</td>
                      <td className="px-3 py-2 text-gray-600">{r.unit}</td>
                      <td className="px-3 py-2 text-right font-mono">{fmtRp(r.std_rate)}</td>
                      <td className="px-3 py-2">
                        <span className="text-[10px] uppercase bg-slate-200 px-1.5 py-0.5 rounded">
                          {r.source}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right text-blue-600 text-[11px]">
                        Detail
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isEmpty ? (
        <div className="text-center py-16 border-2 border-dashed rounded-lg bg-white">
          <Users className="h-10 w-10 mx-auto text-gray-400 mb-3" />
          <h3 className="font-semibold text-lg mb-1">Belum Ada Resource</h3>
          <p className="text-sm text-gray-500 mb-2 max-w-md mx-auto">
            Tambah resource manual (sewa/jasa), atau assign <strong>AHSP + Volume</strong> ke task
            di halaman <strong>Task Sheet</strong>, lalu klik <strong>Recalc Resource</strong>.
          </p>
        </div>
      ) : (
        (['Upah', 'Bahan', 'Alat'] as const).map((cat) => {
          if (filter !== 'all' && filter !== cat) return null;
          const items = grouped[cat] || [];
          if (items.length === 0) return null;

          const iconMap = { Upah: Users, Bahan: Package, Alat: Wrench };
          const Icon = iconMap[cat];

          return (
            <div key={cat} className="border rounded-md overflow-hidden bg-white">
              <div className="bg-gray-100 px-3 py-2 flex items-center justify-between border-b">
                <span className="font-semibold text-sm flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {cat} (dari AHSP)
                </span>
                <span className="text-xs text-gray-500">{items.length} jenis resource</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold w-20">Kode</th>
                      <th className="text-left px-3 py-2 font-semibold">Nama</th>
                      <th className="text-right px-3 py-2 font-semibold w-28">Total Native</th>
                      <th className="text-right px-3 py-2 font-semibold w-32">Setelah Konversi</th>
                      <th className="text-right px-3 py-2 font-semibold w-20">Dipakai</th>
                      <th className="text-center px-3 py-2 font-semibold w-16">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((r) => (
                      <tr key={r.hsd_id} className="border-b last:border-0 hover:bg-blue-50/40">
                        <td className="px-3 py-1.5 font-mono text-[11px] text-gray-700">{r.code}</td>
                        <td className="px-3 py-1.5">{r.name}</td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          {fmtNum(r.total_native)} <span className="text-gray-500">{r.native_unit}</span>
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-blue-700 font-semibold">
                          {r.total_normalized ? (
                            <>
                              {fmtNum(r.total_normalized)}{' '}
                              <span className="text-gray-500">{r.normalized_unit}</span>
                            </>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right text-gray-500 text-[10px]">
                          {r.rows_count} task
                        </td>
                        <td className="px-3 py-1.5 text-center">
                          <button
                            onClick={() => setDetail({ hsdId: r.hsd_id, name: r.name })}
                            className="text-blue-600 hover:underline text-[11px]"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}

      <div className="text-xs text-gray-500">
        Data AHSP di-refresh setiap task di-update. Klik <strong>Recalc Resource</strong> di Task Sheet untuk hitung ulang.
        Resource manual tidak terpengaruh recalc.
      </div>

      {showAdd && (
        <AddResourceDialog
          projectId={projectId}
          onClose={() => setShowAdd(false)}
        />
      )}

      {detail && (
        <ResourceDetailDrawer
          resourceId={detail.id}
          hsdId={detail.hsdId}
          projectId={projectId}
          resourceName={detail.name}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}