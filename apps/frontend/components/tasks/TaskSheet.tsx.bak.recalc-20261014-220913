'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Calculator, Package, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { recalculateSchedule } from '@/app/actions/cpm';
import { recalculateProjectResources } from '@/app/actions/task-resources';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel,
  flexRender, type ColumnDef, type SortingState,
} from '@tanstack/react-table';
import {
  ArrowUpDown, ArrowUp, ArrowDown, Plus, Pencil, Trash2,
  ChevronRight, ChevronDown, ChevronsDownUp, ChevronsUpDown, Radio, Upload,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { TaskFormDialog } from './TaskFormDialog';
import { InlineDateCell } from './InlineDateCell';
import { EditableTextCell } from './editable-cells/EditableTextCell';
import { EditableNumberCell } from './editable-cells/EditableNumberCell';
import { EditableSelectCell } from './editable-cells/EditableSelectCell';
import { TaskAssignmentPanel } from './TaskAssignmentPanel';
import { TaskCostDetailDialog } from './TaskCostDetailDialog';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { ExportMenu } from './ExportMenu';
import { ImportDialog } from './ImportDialog';
import { RABImportDialog } from '@/components/import/RABImportDialog';
import { getVisibleTasks, hasChildren } from '@/lib/tasks-hierarchy';
import { useRealtimeTasks } from '@/hooks/useRealtimeTasks';
import type { Task } from '@/lib/supabase/tasks';

interface TaskSheetProps {
  tasks: Task[];
  projectId: string;
  masterAHSP?: { id: string; ahsp_code: string; description: string }[];
}

const LS_KEY = 'promanage.tasks.collapsed.v1';

function fmtDate(v: string | null) {
  if (!v) return '-';
  const d = new Date(v);
  if (isNaN(d.getTime())) return '-';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function fmtCurrency(n: number | null) {
  if (!n) return 'Rp 0';
  return 'Rp ' + Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

// Helper: summary duration dari range tanggal (per standar PM - kalender hari)
// Pakai UTC arithmetic untuk hindari timezone shift (WIB offset -1)
function getSummaryDuration(task: any): number {
  if (!task.is_summary) return Number(task.duration_days) || 0;
  if (!task.start_date || !task.finish_date) return Number(task.duration_days) || 0;
  const [sy, sm, sd] = String(task.start_date).slice(0, 10).split('-').map(Number);
  const [fy, fm, fd] = String(task.finish_date).slice(0, 10).split('-').map(Number);
  const startUTC = Date.UTC(sy, sm - 1, sd);
  const finishUTC = Date.UTC(fy, fm - 1, fd);
  const days = Math.round((finishUTC - startUTC) / 86400000) + 1;
  return Math.max(1, days);
}

export function TaskSheet({ tasks, projectId, masterAHSP = [] }: TaskSheetProps) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [resourcesTask, setResourcesTask] = useState<Task | null>(null);
  const [costTask, setCostTask] = useState<Task | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [columnSizing, setColumnSizing] = useState({});
  const [costMode, setCostMode] = useState<'plan' | 'actual'>('plan');
  const openCostDialog = (task: any, mode: 'plan' | 'actual') => {
    setCostMode(mode);
    setCostTask(task);
  };

  // Kolom yang di-freeze (sticky kiri): offset akumulatif dari kiri
  const FROZEN_OFFSETS: Record<string, number> = { task_code: 0, wbs: 80 };
  const frozenBg = (rowType: 'head' | 'body' | 'sum' | 'crit') => {
    if (rowType === 'head') return 'bg-gray-50';
    if (rowType === 'sum') return 'bg-blue-50';
    if (rowType === 'crit') return 'bg-red-50';
    return 'bg-white';
  };

  const handleRecalculate = async () => {
    setIsCalculating(true);
    const result = await recalculateSchedule(projectId);
    setIsCalculating(false);
    if (result.ok) {
      toast.success(`Jadwal berhasil dihitung! Durasi proyek: ${result.project_duration} hari.`);
    } else {
      toast.error(result.error || 'Gagal menghitung jadwal.');
    }
  };

  const [isRecalcResource, setIsRecalcResource] = useState(false);
  const handleRecalcResource = async () => {
    setIsRecalcResource(true);
    const result = await recalculateProjectResources(projectId);
    setIsRecalcResource(false);
    if (result.ok) {
      toast.success(`Resource recalculated: ${(result as any).processed} task ok, ${(result as any).failed} gagal`);
      router.refresh();
    } else {
      toast.error(result.error || 'Gagal recalculate resources');
    }
  };

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr)) setCollapsedIds(new Set(arr)); }
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(Array.from(collapsedIds))); } catch {}
  }, [collapsedIds]);

  const toggleCollapse = (taskId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId); else next.add(taskId);
      return next;
    });
  };

  const collapseAll = () => {
    const summaryIds = tasks.filter((t) => t.is_summary).map((t: any) => t.id);
    setCollapsedIds(new Set(summaryIds));
  };
  const expandAll = () => setCollapsedIds(new Set());

  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipToastRef = useRef(false);

  const debouncedRefresh = useCallback((message: string) => {
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    refreshTimeoutRef.current = setTimeout(() => {
      if (!skipToastRef.current) toast.info(message, { id: 'realtime-update', duration: 2000 });
      router.refresh();
    }, 300);
  }, [router]);

  const { connected } = useRealtimeTasks({
    projectId,
    onInsert: () => debouncedRefresh('Task baru ditambahkan'),
    onUpdate: () => debouncedRefresh('Task diperbarui'),
    onDelete: () => debouncedRefresh('Task dihapus'),
  });

  useEffect(() => () => { if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current); }, []);

  const visibleTasks = useMemo(() => getVisibleTasks(tasks, collapsedIds), [tasks, collapsedIds]);
  const summaryIds = useMemo(() => new Set(tasks.filter((t) => t.is_summary).map((t: any) => t.id)), [tasks]);

  const handleAdd = () => { setEditingTask(null); setFormOpen(true); };
  const handleEdit = (task: Task) => { setEditingTask(task); setFormOpen(true); };
  const handleDelete = (task: Task) => { setDeletingTask(task); setDeleteOpen(true); };
  const handleSuccess = () => {
    skipToastRef.current = true;
    router.refresh();
    setTimeout(() => { skipToastRef.current = false; }, 1500);
  };

  const columns = useMemo<ColumnDef<Task>[]>(() => [
    {
      accessorKey: 'task_code', header: 'ID', size: 80,
      cell: (info) => {
        const task = info.row.original;
        const hasKids = hasChildren(tasks, task);
        const isCollapsed = collapsedIds.has(task.id);
        return (
          <div className="flex items-center gap-1">
            {hasKids ? (
              <button type="button" onClick={(e) => { e.stopPropagation(); toggleCollapse(task.id); }} className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-200" title={isCollapsed ? 'Expand' : 'Collapse'}>
                {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            ) : <span className="h-5 w-5 shrink-0"></span>}
            <span className="font-mono text-xs font-semibold text-primary">{task.task_code}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'wbs', header: 'WBS', size: 90,
      cell: (info) => <span className="font-mono text-xs text-cyan-700">{(info.getValue() as string) || '-'}</span>,
    },
    {
      accessorKey: 'name', header: 'TASK NAME', size: 280,
      cell: (info) => {
        const task = info.row.original;
        const indent = ((task.outline_level || 1) - 1) * 16;
        const isSum = task.is_summary;
        const isMS = task.is_milestone;
        const isCrit = task.is_critical && !isSum;
        return (
          <div className={cn('flex items-center gap-1.5', isSum && 'font-semibold', isCrit && 'text-red-700')} style={{ paddingLeft: `${indent}px` }} title={task.name}>
            {isSum && <span>📁</span>}
            {isMS && <span>💎</span>}
            <div className="flex-1 min-w-0">
              <EditableTextCell
                taskId={task.id}
                field="name"
                value={task.name}
                disabled={!!isSum}
                className="whitespace-normal break-words w-full"
              />
            </div>
            {isCrit && <span className="ml-1 badge-soft badge-soft-red">KRITIS</span>}
          </div>
        );
      },
    },
    // === FASE 7: Kolom AHSP ===
    {
      accessorKey: 'ahsp_code', header: 'AHSP', size: 100,
      cell: (info) => {
        const code = info.getValue() as string | null;
        const desc = (info.row.original as any).ahsp_description;
        if (!code) return <span className="text-gray-300 text-[10px]">—</span>;
        return (
          <span className="font-mono text-[10px] text-primary bg-primary/8 px-1.5 py-0.5 rounded truncate inline-block max-w-full" title={desc}>
            {code}
          </span>
        );
      },
    },
    // === FASE 7: Kolom Volume ===
    {
      accessorKey: 'volume', header: 'VOL', size: 90,
      cell: (info) => {
        const row = info.row.original as any;
        // Summary: volume dikosongkan (unit beda per subtask)
        if (row.is_summary) {
          return <span className="text-gray-300 text-[10px]">-</span>;
        }
        const v = info.getValue() as number | null;
        const u = row.volume_unit;
        if (!v) return <span className="text-gray-300 text-[10px]">-</span>;
        return <span className="font-mono text-[10px]">{Number(v).toLocaleString('id-ID')} {u || ''}</span>;
      },
    },
    {
      accessorKey: 'duration_days', header: 'DUR', size: 60,
      cell: (info) => {
        const task = info.row.original as any;
        const isSum = !!task.is_summary;
        if (isSum) {
          const dur = getSummaryDuration(task);
          return <span className="text-center block font-mono text-[11px]">{dur}d</span>;
        }
        return (
          <EditableNumberCell
            taskId={task.id}
            field="duration_days"
            value={Number(task.duration_days) || 0}
            min={0}
            max={3650}
            step={1}
            isInteger
            suffix="d"
            className="font-mono text-[11px] text-center"
          />
        );
      },
    },
    {
      accessorKey: 'start_date', header: 'START', size: 110,
      cell: (info) => (
        <InlineDateCell
          value={info.getValue() as string}
          taskId={(info.row.original as any).id}
          fieldName="start_date"
        />
      ),
    },
    {
      accessorKey: 'finish_date', header: 'FINISH', size: 110,
      cell: (info) => (
        <InlineDateCell
          value={info.getValue() as string}
          taskId={(info.row.original as any).id}
          fieldName="finish_date"
        />
      ),
    },
      {
        accessorKey: 'actual_start_date', header: 'ACT START', size: 100,
        cell: (info) => (
          <span className="font-mono text-[10px]">{fmtDate(info.getValue() as string | null) || '-'}</span>
        ),
      },
      {
        accessorKey: 'actual_finish_date', header: 'ACT FINISH', size: 100,
        cell: (info) => (
          <span className="font-mono text-[10px]">{fmtDate(info.getValue() as string | null) || '-'}</span>
        ),
      },
      {
        accessorKey: 'actual_cost', header: 'COST LAP', size: 110,
        cell: (info) => {
          const v = Number(info.getValue() || 0);
          const cost = Number(info.row.original.cost || 0);
          const over = cost > 0 && v > cost;
          return (
            <span className={"block text-right font-mono text-[11px] " + (v === 0 ? "text-gray-300" : (over ? "text-destructive" : "text-emerald-700"))}>
              {v === 0 ? '-' : "Rp " + v.toLocaleString("id-ID", { maximumFractionDigits: 0 })}
            </span>
          );
        },
      },
    {
      accessorKey: 'progress_pct', header: '%', size: 70,
      cell: (info) => {
        const pct = Math.min(100, Math.max(0, Number(info.getValue()) || 0));
        // Warna bar: 0% abu, 1-99% biru, 100% hijau
        let barColor = 'bg-gray-300';
        if (pct >= 100) barColor = 'bg-emerald-500';
        else if (pct > 0) barColor = 'bg-blue-500';
        return (
          <div className="flex items-center gap-1.5">
            <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[10px] font-mono w-8 text-right">{pct.toFixed(0)}%</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'priority', header: 'PRI', size: 75,
      cell: (info) => {
        const task = info.row.original as any;
        const p = String(info.getValue() || 'medium');
        const colors: Record<string, string> = {
          urgent: 'badge-soft badge-soft-red', high: 'badge-soft badge-soft-amber',
          medium: 'badge-soft badge-soft-amber', low: 'badge-soft badge-soft-emerald',
          none: 'badge-soft badge-soft-gray',
        };
        return (
          <EditableSelectCell
            taskId={task.id}
            field="priority"
            value={p}
            options={[
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
              { value: 'none', label: 'None' },
            ]}
            renderDisplay={(v) => (
              <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize', colors[v] || colors.medium)}>
                {v || 'medium'}
              </span>
            )}
          />
        );
      },
    },
    {
      accessorKey: 'assignee', header: 'ASSIGNEE', size: 120,
      cell: (info) => {
        const task = info.row.original as any;
        return (
          <EditableTextCell
            taskId={task.id}
            field="assignee"
            value={info.getValue() as string | null}
            placeholder="-"
            className="text-xs"
          />
        );
      },
    },
    {
      accessorKey: 'total_cost', header: 'COST (RAB)', size: 110,
      cell: (info) => {
        const task = info.row.original;
        const total = Number((task as any).total_cost) || 0;
        const manual = !task.is_summary ? Number(task.cost) || 0 : 0;
        const value = total > 0 ? total : manual;
        const breakdown = (task as any).cost_breakdown;
        if (value === 0) {
          return <span className="block text-right font-mono text-[11px] text-gray-300">Rp 0</span>;
        }
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openCostDialog(task, 'plan'); }}
            className="block w-full text-right font-mono text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
            title={breakdown ? `Upah: ${fmtCurrency(breakdown.upah)} | Bahan: ${fmtCurrency(breakdown.bahan)} | Alat: ${fmtCurrency(breakdown.alat)}` : undefined}
          >
            {fmtCurrency(value)}
          </button>
        );
      },
    },
    {
      accessorKey: 'total_actual_cost', header: 'ACTUAL (RAP)', size: 110,
      cell: (info) => {
        const task = info.row.original;
        const actual = Number((task as any).total_actual_cost) || 0;
        const plan = Number((task as any).total_cost) || 0;
        if (actual === 0) {
          return <span className="block text-right font-mono text-[10px] text-gray-300">-</span>;
        }
        const isOver = actual > plan && plan > 0;
        const isUnder = actual < plan && plan > 0;
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openCostDialog(task, 'actual'); }}
            className={`block w-full text-right font-mono text-[11px] hover:underline cursor-pointer ${
              isOver ? 'text-red-700' : isUnder ? 'text-emerald-700' : 'text-slate-700'
            }`}
            title="Cost actual dari harga AHSP (Working Copy)"
          >
            {fmtCurrency(actual)}
          </button>
        );
      },
    },
    {
      id: 'var_cost', header: 'Δ RAB', size: 90,
      cell: (info) => {
        const task = info.row.original as any;
        const plan = Number(task.total_cost) || 0;
        const actual = Number(task.total_actual_cost) || 0;
        if (plan === 0) { return <span className="text-gray-300 text-[10px] text-center block">-</span>; }
        // VAR = (Cost - Actual) / Cost x 100
        // Positive = HEMAT (favorable/hijau), Negative = BOROS (unfavorable/merah)
        const variancePct = plan > 0 ? ((plan - actual) / plan) * 100 : 0;
        const isFavorable = variancePct > 0.01;
        const isUnfavorable = variancePct < -0.01;
        const color = isFavorable
          ? 'text-emerald-600'
          : isUnfavorable
            ? 'text-red-600'
            : 'text-gray-500';
        const sign = variancePct > 0.01 ? '+' : '';
        return (
          <span className={`text-center block font-mono text-[10px] font-semibold ${color}`} title={`Delta Rencana (pre-procurement)\nRAB = harga katalog PUPR\nRAP = harga supplier proyek\n\nRAB: ${fmtCurrency(plan)}\nRAP: ${fmtCurrency(actual)}\nDelta: ${fmtCurrency(plan - actual)} (${variancePct.toFixed(1)}%)\n\nPositif = HEMAT, Negatif = BOROS`}>
            {sign}{variancePct.toFixed(1)}%
          </span>
        );
      },
    },
    {
      id: 'actions', header: 'AKSI', size: 95,
      cell: (info) => {
        const task = info.row.original;
        const hasAHSP = !!(task as any).ahsp_id;
        return (
          <div className="flex items-center justify-center gap-1">
            {hasAHSP && (
              <button type="button" onClick={(e) => { e.stopPropagation(); setResourcesTask(task); }} className="inline-flex h-6 w-6 items-center justify-center rounded text-purple-600 hover:bg-purple-500/10" title="Lihat Resource">
                <Package className="h-3.5 w-3.5" />
              </button>
            )}
            <button type="button" onClick={(e) => { e.stopPropagation(); handleEdit(task); }} className="inline-flex h-6 w-6 items-center justify-center rounded text-blue-600 hover:bg-blue-500/10" title="Edit">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(task); }} className="inline-flex h-6 w-6 items-center justify-center rounded text-red-600 hover:bg-red-500/10" title="Hapus">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
    },
  ], [tasks, collapsedIds]);

  const table = useReactTable({
    data: visibleTasks, columns,
    state: { sorting, globalFilter, columnSizing },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnSizingChange: setColumnSizing,
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
    defaultColumn: { minSize: 55, maxSize: 600, size: 110 },
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getFilteredRowModel: getFilteredRowModel(),
  });

  const totalSummaries = summaryIds.size;
  const collapsedCount = collapsedIds.size;
  const hiddenCount = tasks.length - visibleTasks.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 flex-1 min-w-[300px]">
          <input type="text" value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder="Cari ID, WBS, atau nama task..." className="flex-1 max-w-md px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <div className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors', connected ? 'badge-soft badge-soft-emerald' : 'badge-soft badge-soft-gray')} title={connected ? 'Realtime sync aktif' : 'Reconnecting...'}>
            <Radio className={cn('h-3 w-3', connected && 'animate-pulse')} />
            {connected ? 'LIVE' : 'OFFLINE'}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">
            {visibleTasks.length} / {tasks.length} task
            {hiddenCount > 0 && ` (${hiddenCount} tersembunyi)`}
          </span>

          <div className="flex items-center rounded-md border">
            <button type="button" onClick={collapseAll} disabled={collapsedCount === totalSummaries && totalSummaries > 0} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-l-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed" title="Collapse semua summary">
              <ChevronsDownUp className="h-3.5 w-3.5" /> Collapse
            </button>
            <div className="w-px h-5 bg-border" />
            <button type="button" onClick={expandAll} disabled={collapsedCount === 0} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-r-md hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed" title="Expand semua">
              <ChevronsUpDown className="h-3.5 w-3.5" /> Expand
            </button>
          </div>

          <button type="button" onClick={() => setImportOpen(true)} className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50">
            <Upload className="h-4 w-4" /> Import
          </button>
          <ExportMenu tasks={tasks} projectName="ProManage" />
          <RABImportDialog
            projectId={projectId}
            masterAHSP={masterAHSP}
            onSuccess={handleSuccess}
          />
          <Button variant="outline" size="sm" onClick={handleRecalculate} disabled={isCalculating}>
            {isCalculating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Calculator className="mr-2 h-4 w-4" />}
            Hitung CPM
          </Button>
          <Button variant="outline" size="sm" onClick={handleRecalcResource} disabled={isRecalcResource} title="Hitung ulang semua resource dari AHSP + Volume task">
            {isRecalcResource ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Recalc Resource
          </Button>
          <button type="button" onClick={handleAdd} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" /> Tambah Task
          </button>
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead className="bg-gray-50 border-b">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    const canSort = header.column.getCanSort() && header.id !== 'actions';
                    const colId = header.column.id;
                    const isFrozen = colId in FROZEN_OFFSETS;
                    const style = { width: header.getSize(), position: isFrozen ? ('sticky' as const) : ('relative' as const), left: isFrozen ? FROZEN_OFFSETS[colId] : undefined, zIndex: isFrozen ? 20 : 1 };
                    return (
                      <th key={header.id} style={style} className={cn('px-2 py-2.5 text-left font-semibold text-[10px] uppercase tracking-wider text-muted-foreground group', canSort && 'cursor-pointer select-none hover:bg-gray-100', isFrozen && 'bg-gray-50 border-r')} onClick={canSort ? header.column.getToggleSortingHandler() : undefined}>
                        <div className="flex items-center gap-1">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {canSort && (
                            <span className="text-gray-400">
                              {sorted === 'asc' ? <ArrowUp className="h-3 w-3" /> : sorted === 'desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                            </span>
                          )}
                        </div>
                        <div
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          onClick={(e) => e.stopPropagation()}
                          className={cn(
                            'absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none hover:bg-blue-400 transition-colors',
                            header.column.getIsResizing() && 'bg-blue-500 w-1.5',
                          )}
                          title="Drag untuk resize kolom"
                        />
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, idx) => {
                const task = row.original;
                const isSum = task.is_summary;
                const isCrit = task.is_critical && !isSum;
                const isCollapsed = collapsedIds.has(task.id);
                const rowBg = isSum ? 'bg-blue-50/60' : isCrit ? 'bg-red-50/40' : (idx % 2 === 1 ? 'bg-gray-50/50' : 'bg-white');
                const rowBgHover = 'group-hover:bg-blue-50';
                return (
                  <tr key={row.id} className={cn('border-b transition-colors hover:bg-blue-50 group', idx % 2 === 1 && 'bg-gray-50/50', isSum && 'bg-blue-50/60', isCrit && 'bg-red-50/40', isCollapsed && isSum && 'border-b-2 border-blue-200')}>
                    {row.getVisibleCells().map((cell) => {
                      const colId = cell.column.id;
                      const isFrozen = colId in FROZEN_OFFSETS;
                      const style = { width: cell.column.getSize(), position: isFrozen ? ('sticky' as const) : ('relative' as const), left: isFrozen ? FROZEN_OFFSETS[colId] : undefined, zIndex: isFrozen ? 10 : 1 };
                      return (
                        <td
                          key={cell.id}
                          style={style}
                          className={cn(
                            'px-3 py-2.5 align-middle',
                            isFrozen && cn(rowBg, rowBgHover, 'border-r'),
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {table.getRowModel().rows.length === 0 && (
          <div className="py-12 text-center text-sm text-muted-foreground">Tidak ada task yang cocok.</div>
        )}
      </div>

      {collapsedCount > 0 && (
        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <span>{collapsedCount} section collapsed · {hiddenCount} task tersembunyi</span>
          <button type="button" onClick={expandAll} className="text-primary hover:underline">Tampilkan semua</button>
        </div>
      )}

      <TaskFormDialog open={formOpen} onOpenChange={setFormOpen} projectId={projectId} task={editingTask} onSuccess={handleSuccess} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} projectId={projectId} onSuccess={handleSuccess} />
      <DeleteConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} task={deletingTask} onSuccess={handleSuccess} />
      <TaskAssignmentPanel open={!!resourcesTask} onOpenChange={(o) => !o && setResourcesTask(null)} taskId={resourcesTask?.id || null} taskName={resourcesTask?.name} projectId={projectId} />
      <TaskCostDetailDialog
          open={!!costTask}
          onOpenChange={(o) => !o && setCostTask(null)}
          taskId={costTask?.id || null}
          taskCode={costTask?.task_code}
          taskName={costTask?.name}
          isSummary={costTask?.is_summary || false}
          manualCost={Number(costTask?.cost) || 0}
          totalCost={Number((costTask as any)?.total_cost) || 0}
          costMode={costMode}
        />
    </div>
  );
}
