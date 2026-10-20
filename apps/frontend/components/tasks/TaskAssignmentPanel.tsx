'use client';

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import {
  Loader2, Package, RefreshCw, Plus, Pencil, Trash2,
  Check, X, Users, Layers, TrendingUp, Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  listTaskAssignments,
  updateAssignment,
  deleteAssignment,
  resetTaskToAHSP,
} from '@/app/actions/assignments';
import { AddResourceDialog } from './AddResourceDialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string | null;
  taskName?: string;
  projectId: string;
}

interface Assignment {
  id: string;
  task_id: string;
  resource_id: string;
  units: number;
  work_hours: number;
  source: string;
  total_cost: number;
  resource: {
    id: string;
    code: string | null;
    name: string;
    category: string | null;
    unit: string | null;
    std_rate: number;
    source: string;
  };
}

interface Summary {
  total: number;
  by_category: Record<string, number>;
  count: number;
  auto_count: number;
  manual_count: number;
}

export function TaskAssignmentPanel({ open, onOpenChange, taskId, taskName, projectId }: Props) {
  const [loading, setLoading] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUnits, setEditUnits] = useState<number>(0);
  const [editHours, setEditHours] = useState<number>(0);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await listTaskAssignments(taskId);
      if (res.ok) {
        setAssignments(res.data as Assignment[]);
        setSummary(res.summary as Summary);
      } else {
        toast.error(res.error || 'Gagal load assignments');
      }
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (open && taskId) load();
    if (!open) {
      setEditingId(null);
      setAssignments([]);
      setSummary(null);
    }
  }, [open, taskId, load]);

  const handleStartEdit = (a: Assignment) => {
    setEditingId(a.id);
    setEditUnits(a.units);
    setEditHours(a.work_hours);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setSaving(true);
    try {
      const res = await updateAssignment(editingId, { units: editUnits, work_hours: editHours });
      if (res.ok) {
        toast.success('Assignment diupdate');
        setEditingId(null);
        await load();
      } else {
        toast.error(res.error || 'Gagal update');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a: Assignment) => {
    if (a.source === 'ahsp_auto') {
      toast.error('Assignment otomatis. Klik "Reset ke AHSP" untuk restore semua.');
      return;
    }
    if (!confirm(`Hapus resource "${a.resource.name}" dari task ini?`)) return;
    const res = await deleteAssignment(a.id);
    if (res.ok) {
      toast.success('Assignment dihapus');
      await load();
    } else {
      toast.error(res.error || 'Gagal hapus');
    }
  };

  const handleExportCsv = () => {
    if (assignments.length === 0) return;
    const headers = ['Kode', 'Nama', 'Kategori', 'Satuan', 'Rate', 'Units', 'Hours', 'Total Cost', 'Source'];
    const rows = assignments.map((a) => [
      a.resource.code || '',
      a.resource.name,
      a.resource.category || '',
      a.resource.unit || '',
      a.resource.std_rate.toFixed(0),
      a.units.toFixed(2),
      a.work_hours.toFixed(1),
      a.total_cost.toFixed(0),
      a.source,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\\n');
    const blob = new Blob(['\\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assignment-${taskName?.replace(/\\s+/g, '-') || 'task'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Export ${assignments.length} assignment`);
  };

  const handleReset = async () => {
    if (!taskId) return;
    if (!confirm('Reset semua assignment ke kondisi AHSP otomatis?\n\nSemua perubahan manual akan hilang.')) return;
    setResetting(true);
    try {
      const res = await resetTaskToAHSP(taskId);
      if (res.ok) {
        toast.success('Reset ke AHSP berhasil');
        await load();
      } else {
        toast.error(res.error || 'Gagal reset');
      }
    } finally {
      setResetting(false);
    }
  };

  if (!open) return null;

  // Group by category
  const grouped: Record<string, Assignment[]> = { Upah: [], Bahan: [], Alat: [] };
  assignments.forEach((a) => {
    const c = a.resource.category || 'Bahan';
    if (!grouped[c]) grouped[c] = [];
    grouped[c].push(a);
  });

  const fmtNum = (n: number, dec = 2) =>
    Number(n).toLocaleString('id-ID', { maximumFractionDigits: dec });
  const fmtRp = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/50" onClick={() => !saving && onOpenChange(false)} />
        <div className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-lg bg-white shadow-xl flex flex-col">
          {/* Header */}
          <div className="border-b p-4 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                Resource Assignment
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-2xl">
                {taskName || '—'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="text-gray-400 hover:text-gray-700 text-xl leading-none"
            >
              ×
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Cost summary */}
            {summary && summary.count > 0 && (
              <div className="border rounded-lg p-4 bg-gradient-to-r from-blue-50 to-indigo-50">
                <div className="text-xs text-blue-700 uppercase font-semibold mb-1">
                  Total Cost Task
                </div>
                <div className="text-3xl font-bold text-blue-900">{fmtRp(summary.total)}</div>
                <div className="grid grid-cols-3 gap-3 mt-3 text-xs">
                  <div>
                    <div className="text-blue-600 uppercase text-[10px]">Upah</div>
                    <div className="font-mono font-semibold">
                      {fmtRp(summary.by_category.Upah || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-blue-600 uppercase text-[10px]">Bahan</div>
                    <div className="font-mono font-semibold">
                      {fmtRp(summary.by_category.Bahan || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-blue-600 uppercase text-[10px]">Alat</div>
                    <div className="font-mono font-semibold">
                      {fmtRp(summary.by_category.Alat || 0)}
                    </div>
                  </div>
                </div>
                <div className="mt-2 text-[10px] text-blue-600">
                  {summary.auto_count} auto (AHSP) · {summary.manual_count} manual
                </div>
              </div>
            )}

            {/* Loading / Empty / Tables */}
            {loading ? (
              <div className="flex items-center justify-center py-12 text-gray-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading assignments...
              </div>
            ) : assignments.length === 0 ? (
              <div className="text-center py-12 text-sm text-gray-500 border-2 border-dashed rounded-md">
                <Package className="h-10 w-10 mx-auto text-gray-300 mb-3" />
                Belum ada assignment.<br />
                Assign AHSP + Volume ke task ini (via Edit Task) untuk auto-generate,
                atau tambah manual di bawah.
              </div>
            ) : (
              (['Upah', 'Bahan', 'Alat'] as const).map((cat) => {
                const items = grouped[cat] || [];
                if (items.length === 0) return null;

                return (
                  <div key={cat} className="border rounded-md overflow-hidden">
                    <div className="bg-gray-100 px-3 py-2 font-semibold text-sm flex justify-between items-center">
                      <span>{cat}</span>
                      <span className="text-xs text-gray-600 flex items-center gap-3">
                        <span>{items.length} resource</span>
                        <span className="font-mono">
                          {fmtNum(items.reduce((s, a) => s + a.work_hours, 0), 1)} jam
                        </span>
                        <span className="font-mono font-semibold text-blue-700">
                          {fmtRp(items.reduce((s, a) => s + a.total_cost, 0))}
                        </span>
                      </span>
                    </div>
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th className="text-left px-2 py-1.5 w-20">Kode</th>
                          <th className="text-left px-2 py-1.5">Nama</th>
                          <th className="text-right px-2 py-1.5 w-20">Rate</th>
                          <th className="text-right px-2 py-1.5 w-24">Units</th>
                          <th className="text-right px-2 py-1.5 w-20">Hours</th>
                          <th className="text-right px-2 py-1.5 w-28">Total Cost</th>
                          <th className="text-center px-2 py-1.5 w-16">Source</th>
                          <th className="text-right px-2 py-1.5 w-20">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((a) => {
                          const isEditing = editingId === a.id;
                          return (
                            <tr key={a.id} className="border-b last:border-0 hover:bg-blue-50/40">
                              <td className="px-2 py-1.5 font-mono text-[10px] text-gray-600">
                                {a.resource.code || '-'}
                              </td>
                              <td className="px-2 py-1.5 truncate max-w-xs" title={a.resource.name}>
                                {a.resource.name}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono text-[11px]">
                                {fmtRp(a.resource.std_rate)}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    value={editUnits}
                                    onChange={(e) => setEditUnits(Number(e.target.value) || 0)}
                                    className="w-20 px-1 py-0.5 text-xs border rounded text-right"
                                    step={0.01}
                                  />
                                ) : (
                                  <>
                                    {fmtNum(a.units)}{' '}
                                    <span className="text-gray-500">{a.resource.unit || ''}</span>
                                  </>
                                )}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    value={editHours}
                                    onChange={(e) => setEditHours(Number(e.target.value) || 0)}
                                    className="w-16 px-1 py-0.5 text-xs border rounded text-right"
                                    step={0.5}
                                  />
                                ) : (
                                  a.work_hours.toFixed(1)
                                )}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono font-semibold text-blue-700">
                                {fmtRp(a.total_cost)}
                              </td>
                              <td className="px-2 py-1.5 text-center">
                                <span
                                  className={cn(
                                    'text-[9px] px-1.5 py-0.5 rounded',
                                    a.source === 'ahsp_auto'
                                      ? 'bg-blue-100 text-blue-700'
                                      : 'bg-amber-100 text-amber-700',
                                  )}
                                >
                                  {a.source === 'ahsp_auto' ? 'Auto' : 'Manual'}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 text-right">
                                {isEditing ? (
                                  <div className="flex justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={handleSaveEdit}
                                      disabled={saving}
                                      className="p-0.5 rounded text-emerald-600 hover:bg-emerald-100"
                                      title="Save"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                      disabled={saving}
                                      className="p-0.5 rounded text-gray-500 hover:bg-gray-100"
                                      title="Cancel"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleStartEdit(a)}
                                      className="p-0.5 rounded text-blue-600 hover:bg-blue-100"
                                      title="Edit units/hours"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(a)}
                                      disabled={a.source === 'ahsp_auto'}
                                      className={cn(
                                        'p-0.5 rounded',
                                        a.source === 'ahsp_auto'
                                          ? 'text-gray-300 cursor-not-allowed'
                                          : 'text-red-600 hover:bg-red-100',
                                      )}
                                      title={a.source === 'ahsp_auto' ? 'Auto — pakai Reset' : 'Hapus'}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })
            )}

            {!loading && assignments.length > 0 && (
              <div className="text-[11px] text-gray-500 flex items-start gap-1.5">
                <RefreshCw className="h-3 w-3 shrink-0 mt-0.5" />
                <div>
                  Edit units/hours → otomatis ubah source ke <strong>Manual</strong> (tidak akan
                  di-override saat re-sync AHSP).
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t p-4 space-y-3">
            {/* Summary bar */}
            {summary && summary.count > 0 && (
              <div className="flex items-center gap-4 flex-wrap text-xs bg-gray-50 rounded-md px-3 py-2 border">
                <span className="text-gray-500">Total:</span>
                <span className="font-semibold">{summary.count} resource</span>
                <span className="text-gray-300">·</span>
                <span className="font-mono font-semibold text-blue-700">{fmtRp(summary.total)}</span>
                <span className="text-gray-300">·</span>
                <span className="font-mono">
                  {fmtNum(assignments.reduce((s, a) => s + a.work_hours, 0), 1)} jam kerja
                </span>
                <span className="text-gray-300">·</span>
                <span className="text-emerald-700">
                  {summary.auto_count} auto
                </span>
                {summary.manual_count > 0 && (
                  <>
                    <span className="text-gray-300">·</span>
                    <span className="text-amber-700">
                      {summary.manual_count} manual
                    </span>
                  </>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAddOpen(true)}
                disabled={loading || !taskId}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Tambah Resource
              </Button>
              {assignments.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCsv}
                  title="Export assignment ke CSV"
                >
                  <Download className="h-3.5 w-3.5 mr-1" /> Export
                </Button>
              )}
              {assignments.some((a) => a.source === 'manual') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  disabled={resetting}
                  className="text-amber-700 border-amber-300 hover:bg-amber-50"
                  title="Hapus semua manual, restore auto dari AHSP"
                >
                  {resetting ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
                  Reset ke AHSP
                </Button>
              )}
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Tutup
            </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Dialog (nested) */}
      {taskId && (
        <AddResourceDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          taskId={taskId}
          projectId={projectId}
          onSuccess={load}
        />
      )}
    </>
  );
}