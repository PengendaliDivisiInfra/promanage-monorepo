'use client';

import { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loader2, Save, RotateCcw, Search, Download, Package, Users, Wrench, Zap } from 'lucide-react';
import { upsertHSDOverride } from '@/app/actions/project-hsd';
import { recalculateAllHsdAlat } from '@/app/actions/hsd-alat';
import { cn } from '@/lib/utils';

interface HSDRow {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  base_price: number;
  actual_price: number;
  has_override: boolean;
  master_base_price: number;
  master_actual_price: number;
}

interface Props {
  projectId: string;
  projectCode: string;
  initialData: HSDRow[];
}

export function ProjectHSDBook({ projectId, projectCode, initialData }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<'Upah' | 'Bahan' | 'Alat'>('Upah');
  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<string, { base: string; actual: string }>>({});
  const [isPending, startTransition] = useTransition();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const grouped = useMemo(() => {
    const g: Record<string, HSDRow[]> = { Upah: [], Bahan: [], Alat: [] };
    initialData.forEach(h => {
      const c = h.category || 'Bahan';
      if (!g[c]) g[c] = [];
      if (search && !h.code.toLowerCase().includes(search.toLowerCase()) && !h.name.toLowerCase().includes(search.toLowerCase())) return;
      g[c].push(h);
    });
    return g;
  }, [initialData, search]);

  const stats = useMemo(() => ({
    Upah: initialData.filter(h => h.category === 'Upah').length,
    Bahan: initialData.filter(h => h.category === 'Bahan').length,
    Alat: initialData.filter(h => h.category === 'Alat').length,
  }), [initialData]);

  const fmtRp = (n: number) => n ? 'Rp ' + Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 }) : '—';

  const getEditValue = (row: HSDRow) => {
    if (edits[row.id]) return edits[row.id];
    return { base: String(row.base_price || 0), actual: String(row.actual_price || 0) };
  };

  const handleChange = (rowId: string, field: 'base' | 'actual', value: string) => {
    const row = initialData.find(r => r.id === rowId);
    if (!row) return;
    const current = getEditValue(row);
    setEdits(prev => ({
      ...prev,
      [rowId]: { ...current, [field]: value },
    }));
  };

  const handleSave = (row: HSDRow) => {
    const edit = getEditValue(row);
    const base = Number(edit.base) || 0;
    const actual = Number(edit.actual) || 0;

    if (base === row.base_price && actual === row.actual_price && !edits[row.id]) {
      toast.info('Tidak ada perubahan');
      return;
    }

    setSavingId(row.id);
    startTransition(async () => {
      const result = await upsertHSDOverride(projectId, row.id, base, actual);
      setSavingId(null);
      if (result.ok) {
        toast.success(`Harga ${row.code} disimpan`);
        setEdits(prev => {
          const next = { ...prev };
          delete next[row.id];
          return next;
        });
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal simpan');
      }
    });
  };

  const handleReset = (row: HSDRow) => {
    if (!row.has_override) return;
    setSavingId(row.id);
    startTransition(async () => {
      const result = await upsertHSDOverride(projectId, row.id, row.master_base_price, row.master_actual_price);
      setSavingId(null);
      if (result.ok) {
        toast.success(`${row.code} direset ke master`);
        setEdits(prev => {
          const next = { ...prev };
          delete next[row.id];
          return next;
        });
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal reset');
      }
    });
  };

  const handleExport = () => {
    const headers = ['Kode', 'Nama', 'Kategori', 'Satuan', 'Harga Base', 'Harga Aktual', 'Override?'];
    const rows = initialData.map(h => [
      h.code, h.name, h.category, h.unit,
      h.base_price, h.actual_price,
      h.has_override ? 'Ya' : 'Tidak',
    ]);
    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hsd-book-${projectCode}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRecalculateAlat = async () => {
    if (tab !== 'Alat') return;
    if (!confirm('Hitung ulang HSD untuk SEMUA alat?\n\nIni akan meng-overwrite actual_price master HSD Alat berdasarkan parameter Tabel II.1. Harga override per-project tidak terpengaruh.')) return;
    setIsRecalculating(true);
    try {
      const result = await recalculateAllHsdAlat();
      if (result.ok) {
        toast.success(`Batch selesai: ${result.processed ?? 0} diproses, ${result.skipped ?? 0} di-skip`);
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal batch calculate');
      }
    } finally {
      setIsRecalculating(false);
    }
  };

  const tabs: Array<{ key: 'Upah' | 'Bahan' | 'Alat'; icon: any; count: number }> = [
    { key: 'Upah', icon: Users, count: stats.Upah },
    { key: 'Bahan', icon: Package, count: stats.Bahan },
    { key: 'Alat', icon: Wrench, count: stats.Alat },
  ];

  const currentRows = grouped[tab] || [];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode atau nama HSD..."
            className="w-full pl-8 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div className="flex items-center gap-2">
          {tab === 'Alat' && (
            <Button
              variant="default"
              size="sm"
              onClick={handleRecalculateAlat}
              disabled={isRecalculating || isPending}
              title="Hitung ulang HSD Alat dari parameter Tabel II.1"
            >
              {isRecalculating
                ? <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                : <Zap className="h-4 w-4 mr-1" />
              }
              {isRecalculating ? 'Menghitung...' : 'Hitung HSD Otomatis'}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2',
                active ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-700'
              )}
            >
              <Icon className="h-4 w-4" />
              {t.key}
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Info banner */}
      <div className="text-xs text-gray-600 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
        💡 <strong>Override harga per project.</strong> Harga di sini hanya berlaku untuk <code className="font-mono">{projectCode}</code>. Tidak mengubah master. Kosongkan input + klik Reset untuk kembali ke master.
      </div>

      {/* Table */}
      <div className="border rounded-md overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-3 py-2 font-semibold w-20">Kode</th>
                <th className="text-left px-3 py-2 font-semibold">Nama</th>
                <th className="text-center px-2 py-2 font-semibold w-16">Unit</th>
                <th className="text-right px-3 py-2 font-semibold w-32">Harga Master</th>
                <th className="text-right px-3 py-2 font-semibold w-44">Override (Base)</th>
                <th className="text-right px-3 py-2 font-semibold w-44">Override (Aktual)</th>
                <th className="text-center px-2 py-2 font-semibold w-24">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {currentRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-500 text-sm">
                    Tidak ada HSD di kategori ini.
                  </td>
                </tr>
              )}
              {currentRows.map(row => {
                const edit = getEditValue(row);
                const isDirty = !!edits[row.id];
                const isSaving = savingId === row.id;
                return (
                  <tr key={row.id} className={cn('border-b last:border-0 hover:bg-blue-50/40', row.has_override && 'bg-yellow-50/50')}>
                    <td className="px-3 py-2 font-mono text-[11px] text-gray-700">
                      {row.code}
                      {row.has_override && (
                        <span className="ml-1 text-[9px] bg-yellow-200 text-yellow-800 px-1 rounded">OVR</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-2 py-2 text-center text-gray-500">{row.unit}</td>
                    <td className="px-3 py-2 text-right font-mono text-gray-500 text-[10px]">
                      {fmtRp(row.master_base_price)}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        value={edit.base}
                        onChange={(e) => handleChange(row.id, 'base', e.target.value)}
                        disabled={isSaving || isPending}
                        className={cn(
                          'w-full text-right font-mono text-[11px] rounded border px-2 py-1',
                          isDirty && 'border-yellow-400 bg-yellow-50'
                        )}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        value={edit.actual}
                        onChange={(e) => handleChange(row.id, 'actual', e.target.value)}
                        disabled={isSaving || isPending}
                        className={cn(
                          'w-full text-right font-mono text-[11px] rounded border px-2 py-1',
                          isDirty && 'border-yellow-400 bg-yellow-50'
                        )}
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleSave(row)}
                          disabled={isSaving || !isDirty}
                          className="h-6 w-6 p-0"
                          title="Simpan"
                        >
                          {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3 text-blue-600" />}
                        </Button>
                        {row.has_override && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleReset(row)}
                            disabled={isSaving}
                            className="h-6 w-6 p-0"
                            title="Reset ke master"
                          >
                            <RotateCcw className="h-3 w-3 text-orange-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-xs text-gray-500">
        Total {initialData.length} HSD · {initialData.filter(h => h.has_override).length} sudah di-override
      </div>
    </div>
  );
}