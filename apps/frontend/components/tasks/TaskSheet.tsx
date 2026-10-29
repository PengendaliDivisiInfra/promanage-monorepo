'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Calculator, Package, RefreshCw, Copy, Trash2, Plus, ArrowUp, ArrowDown, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { recalculateSchedule } from '@/app/actions/cpm';
import { recalculateProjectResources, recalculateTaskBatch } from '@/app/actions/task-resources';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel,
  flexRender, type ColumnDef, type SortingState,
} from '@tanstack/react-table';
import {
  ArrowUpDown, ChevronRight, ChevronDown, ChevronsDownUp, ChevronsUpDown, Radio, Upload,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { TaskFormDialog } from './TaskFormDialog';
import { SpreadsheetContext } from './SpreadsheetCell';
import { SpreadsheetCell } from './SpreadsheetCell';
import { TaskAssignmentPanel } from './TaskAssignmentPanel';
import { TaskCostDetailDialog } from './TaskCostDetailDialog';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import { ExportMenu } from './ExportMenu';
import { ImportDialog } from './ImportDialog';
import { RABImportDialog } from '@/components/import/RABImportDialog';
import { getVisibleTasks, hasChildren } from '@/lib/tasks-hierarchy';
import { FormulaBar } from './FormulaBar';
import {
  SHEET_COLUMNS, getColumn, getColumnIndex,
  parseCellValue, parseTsv, EDITABLE_COLUMN_IDS,
} from '@/lib/task-sheet/columns';
import { updateTaskSheetCells, createTask } from '@/app/actions/tasks';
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
  const [activeCell, setActiveCell] = useState<{ rowId: string; colId: string } | null>(null);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; task: Task } | null>(null);

  const openCostDialog = (task: any, mode: 'plan' | 'actual') => {
    setCostMode(mode);
    setCostTask(task);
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
  const [recalcProgress, setRecalcProgress] = useState<{done:number; total:number; ok:number; fail:number} | null>(null);
  const handleRecalcResource = async () => {
    const eligible = tasks.filter((t: any) => t.ahsp_id && (t.volume || 0) > 0);
    if (eligible.length === 0) {
      toast.info('Tidak ada task dengan AHSP + Volume');
      return;
    }

    setIsRecalcResource(true);
    setRecalcProgress({ done: 0, total: eligible.length, ok: 0, fail: 0 });

    const BATCH_SIZE = 3;
    let ok = 0;
    let fail = 0;
    const allErrors: string[] = [];

    for (let i = 0; i < eligible.length; i += BATCH_SIZE) {
      const batch = eligible.slice(i, i + BATCH_SIZE).map((t: any) => t.id);
      try {
        const res: any = await recalculateTaskBatch(batch);
        if (res.ok) {
          ok += res.processed || 0;
          fail += res.failed || 0;
          if (res.errors && res.errors.length) allErrors.push(...res.errors);
        } else {
          fail += batch.length;
          if (res.error) allErrors.push(res.error);
        }
      } catch (err: any) {
        fail += batch.length;
        allErrors.push(err?.message || 'batch error');
      }
      const done = Math.min(i + BATCH_SIZE, eligible.length);
      setRecalcProgress({ done, total: eligible.length, ok, fail });
      toast.loading(`Recalc ${done}/${eligible.length}...`, { id: 'recalc-progress' });
    }

    setIsRecalcResource(false);
    setRecalcProgress(null);
    toast.dismiss('recalc-progress');

    if (fail === 0) {
      toast.success(`Resource recalculated: ${ok} task ok`);
    } else {
      const hint = allErrors.length ? ` — contoh: ${allErrors[0].slice(0, 100)}` : '';
      toast.warning(`Recalc: ${ok} ok, ${fail} gagal${hint}`, { duration: 8000 });
    }
    router.refresh();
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

  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setContextMenu(null); };
    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleEsc);
      if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    };
  }, []);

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

  const handleDuplicate = async (task: Task) => {
    const toastId = toast.loading('Menduplikasi task...');
    try {
      const uniqueSuffix = Math.floor(Math.random() * 900) + 100;
      const payload = {
        ...task,
        task_code: `${task.task_code}-${uniqueSuffix}`,
        name: `${task.name} (Copy)`,
        actual_cost: 0,
        actual_start_date: null,
        actual_finish_date: null,
        progress_pct: 0,
        id: undefined,
        created_at: undefined,
        updated_at: undefined
      } as any;

      const res = await createTask(projectId, payload);
      toast.dismiss(toastId);
      if (res.ok) {
        toast.success('Task berhasil diduplikasi');
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal duplikasi');
      }
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error(err.message || 'Error');
    }
  };

  const handleInsert = (aboveTask: Task | null) => {
    setEditingTask(null); 
    setFormOpen(true);
  };

  const navigateCell = useCallback((dr: number, dc: number) => {
    if (!activeCell) return;
    const _rows = visibleTasks; 
    const idx = _rows.findIndex((r: any) => r.id === activeCell.rowId);
    if (idx < 0) return;
    const curPos = getColumnIndex(activeCell.colId);

    const newRowIdx = Math.max(0, Math.min(_rows.length - 1, idx + dr));
    const newColPos = Math.max(0, Math.min(SHEET_COLUMNS.length - 1, curPos + dc));
    const newColId = SHEET_COLUMNS[newColPos].id;
    setActiveCell({ rowId: _rows[newRowIdx].id, colId: newColId });

    setTimeout(() => {
      const activeTd = document.querySelector('[data-cell-active="true"]');
      if (activeTd) {
        activeTd.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }, 10);
  }, [activeCell, visibleTasks]);

  useEffect(() => {
    const wrapper = tableWrapRef.current;
    if (!wrapper) return;
    const handleCustomNav = (e: any) => {
      navigateCell(e.detail.dr, e.detail.dc);
    };
    wrapper.addEventListener('navigate-cell', handleCustomNav);
    return () => wrapper.removeEventListener('navigate-cell', handleCustomNav);
  }, [navigateCell]);

  const columns = useMemo<ColumnDef<Task>[]>(() => [
    {
      accessorKey: 'task_code', header: 'ID', size: 80, minSize: 80,
      footer: () => <span className="text-[10px] font-bold uppercase text-muted-foreground">TOTAL</span>,
      cell: (info) => {
        const task = info.row.original;
        const hasKids = hasChildren(tasks, task);
        const isCollapsed = collapsedIds.has(task.id);
        return (
          <div className="flex items-center gap-1 overflow-hidden">
            {hasKids ? (
              <button type="button" onClick={(e) => { e.stopPropagation(); toggleCollapse(task.id); }} className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted" title={isCollapsed ? 'Expand' : 'Collapse'}>
                {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            ) : <span className="h-5 w-5 shrink-0"></span>}
            <span className="font-mono text-xs font-semibold text-primary truncate">{task.task_code}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'wbs', header: 'WBS', size: 90, minSize: 90,
      footer: () => <span className="text-[10px] text-muted-foreground text-center block w-full">-</span>,
      cell: (info) => <span className="font-mono text-xs text-cyan-600 dark:text-cyan-400 truncate block">{(info.getValue() as string) || '-'}</span>,
    },
    {
      accessorKey: 'name', header: 'TASK NAME', size: 280, minSize: 280,
      footer: () => null,
      cell: (info) => {
        const task = info.row.original;
        const indent = ((task.outline_level || 1) - 1) * 16;
        const isSum = task.is_summary;
        const isCrit = task.is_critical && !isSum;
        return (
          <div className={cn('flex items-center gap-1.5 overflow-hidden', isSum && 'font-semibold', isCrit && 'text-red-600 dark:text-red-400')} style={{ paddingLeft: `${indent}px` }} title={task.name}>
            <div className="flex-1 min-w-0">
              <SpreadsheetCell
                taskId={task.id}
                field="name"
                value={task.name}
                type="text"
                disabled={!!isSum}
                isActive={activeCell?.rowId === task.id && activeCell?.colId === 'name'}
                onActivate={() => setActiveCell({ rowId: task.id, colId: 'name' })}
                className="w-full truncate block"
              />
            </div>
            {isCrit && <span className="ml-1 badge-soft badge-soft-red shrink-0">KRITIS</span>}
          </div>
        );
      },
    },
    {
      accessorKey: 'ahsp_code', header: 'AHSP', size: 100, minSize: 100,
      footer: () => null,
      cell: (info) => {
        const code = info.getValue() as string | null;
        const desc = (info.row.original as any).ahsp_description;
        if (!code) return <span className="text-muted-foreground/50 text-[10px]">—</span>;
        return (
          <span className="font-mono text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded truncate inline-block max-w-full" title={desc}>
            {code}
          </span>
        );
      },
    },
    {
      accessorKey: 'volume', header: 'VOL', size: 90, minSize: 90,
      footer: () => null,
      cell: (info) => {
        const row = info.row.original as any;
        if (row.is_summary) {
          return <span className="text-muted-foreground/50 text-[10px]">-</span>;
        }
        const v = info.getValue() as number | null;
        const u = row.volume_unit;
        if (!v) return <span className="text-muted-foreground/50 text-[10px]">-</span>;
        return <span className="font-mono text-[10px] tabular-nums truncate block">{Number(v).toLocaleString('id-ID')} {u || ''}</span>;
      },
    },
    {
      accessorKey: 'duration_days', header: 'DUR', size: 65, minSize: 65,
      footer: ({ table }) => {
        const totalDur = table.getFilteredRowModel().rows.reduce((acc, row) => {
          if (row.original.is_summary) return acc;
          return acc + (Number(row.original.duration_days) || 0);
        }, 0);
        return <span className="text-center block font-mono text-[10px] font-bold tabular-nums">{totalDur}d</span>;
      },
      cell: (info) => {
        const task = info.row.original as any;
        const isSum = !!task.is_summary;
        if (isSum) {
          const dur = getSummaryDuration(task);
          return <span className="text-center block font-mono text-[11px] tabular-nums">{dur}d</span>;
        }
        return (
          <SpreadsheetCell
            taskId={task.id}
            field="duration_days"
            value={Number(task.duration_days) || 0}
            type="number"
            min={0}
            max={3650}
            step={1}
            isInteger
            suffix="d"
            isActive={activeCell?.rowId === task.id && activeCell?.colId === 'duration_days'}
            onActivate={() => setActiveCell({ rowId: task.id, colId: 'duration_days' })}
            className="font-mono text-[11px] text-center tabular-nums w-full"
          />
        );
      },
    },
    {
      accessorKey: 'start_date', header: 'START', size: 110, minSize: 110,
      footer: () => null,
      cell: (info) => {
        const task = info.row.original;
        const isSum = !!task.is_summary;
        return (
          <SpreadsheetCell
            taskId={task.id}
            field="start_date"
            value={task.start_date}
            type="date"
            disabled={!!isSum}
            isActive={activeCell?.rowId === task.id && activeCell?.colId === 'start_date'}
            onActivate={() => setActiveCell({ rowId: task.id, colId: 'start_date' })}
            className="font-mono text-[11px] w-full block truncate"
          />
        );
      },
    },
    {
      accessorKey: 'finish_date', header: 'FINISH', size: 110, minSize: 110,
      footer: () => null,
      cell: (info) => {
        const task = info.row.original;
        const isSum = !!task.is_summary;
        return (
          <SpreadsheetCell
            taskId={task.id}
            field="finish_date"
            value={task.finish_date}
            type="date"
            disabled={!!isSum}
            isActive={activeCell?.rowId === task.id && activeCell?.colId === 'finish_date'}
            onActivate={() => setActiveCell({ rowId: task.id, colId: 'finish_date' })}
            className="font-mono text-[11px] w-full block truncate"
          />
        );
      },
    },
    {
      accessorKey: 'actual_start_date', header: 'ACT START', size: 100, minSize: 100,
      footer: () => null,
      cell: (info) => (
        <span className="font-mono text-[10px] tabular-nums truncate block">{fmtDate(info.getValue() as string | null) || '-'}</span>
      ),
    },
    {
      accessorKey: 'actual_finish_date', header: 'ACT FINISH', size: 100, minSize: 100,
      footer: () => null,
      cell: (info) => (
        <span className="font-mono text-[10px] tabular-nums truncate block">{fmtDate(info.getValue() as string | null) || '-'}</span>
      ),
    },
    {
      accessorKey: 'actual_cost', header: 'COST LAP', size: 180, minSize: 180,
      footer: () => null,
      cell: (info) => {
        const v = Number(info.getValue() || 0);
        const cost = Number(info.row.original.cost || 0);
        const over = cost > 0 && v > cost;
        return (
          <span className={"block text-right font-mono text-[11px] tabular-nums truncate " + (v === 0 ? "text-muted-foreground/50" : (over ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"))}>
            {v === 0 ? '-' : "Rp " + v.toLocaleString("id-ID", { maximumFractionDigits: 0 })}
          </span>
        );
      },
    },
    {
      accessorKey: 'progress_pct', header: '%', size: 85, minSize: 85,
      footer: ({ table }) => {
        let totalCost = 0;
        let weightedProgress = 0;
        table.getFilteredRowModel().rows.forEach((row) => {
          if (row.original.is_summary) return;
          const cost = Number((row.original as any).total_cost) || Number(row.original.cost) || 0;
          const prog = Number(row.original.progress_pct) || 0;
          totalCost += cost;
          weightedProgress += (cost * prog);
        });
        const pct = totalCost > 0 ? (weightedProgress / totalCost) : 0;
        return <span className="text-center block font-mono text-[10px] font-bold text-primary tabular-nums">{pct.toFixed(1)}%</span>;
      },
      cell: (info) => {
        const pct = Math.min(100, Math.max(0, Number(info.getValue()) || 0));
        let barColor = 'bg-muted-foreground/30';
        if (pct >= 100) barColor = 'bg-emerald-500';
        else if (pct > 0) barColor = 'bg-primary';
        return (
          <div className="flex items-center gap-1.5 w-full">
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[10px] font-mono w-8 text-right tabular-nums text-muted-foreground">{pct.toFixed(0)}%</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'priority', header: 'PRI', size: 90, minSize: 90,
      footer: () => null,
      cell: (info) => {
        const task = info.row.original as any;
        const isSum = !!task.is_summary;
        const p = String(info.getValue() || 'medium');
        const colors: Record<string, string> = {
          urgent: 'badge-soft badge-soft-red', high: 'badge-soft badge-soft-amber',
          medium: 'badge-soft badge-soft-amber', low: 'badge-soft badge-soft-emerald',
          none: 'badge-soft badge-soft-gray',
        };
        return (
          <SpreadsheetCell
            taskId={task.id}
            field="priority"
            value={p}
            type="select"
            options={[
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
              { value: 'none', label: 'None' },
            ]}
            disabled={!!isSum}
            isActive={activeCell?.rowId === task.id && activeCell?.colId === 'priority'}
            onActivate={() => setActiveCell({ rowId: task.id, colId: 'priority' })}
            renderDisplay={(v) => (
              <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize truncate block', colors[v] || colors.medium)}>
                {v || 'medium'}
              </span>
            )}
            className="w-full truncate block"
          />
        );
      },
    },
    {
      accessorKey: 'assignee', header: 'ASSIGNEE', size: 120, minSize: 120,
      footer: () => null,
      cell: (info) => {
        const task = info.row.original as any;
        const isSum = !!task.is_summary;
        return (
          <SpreadsheetCell
            taskId={task.id}
            field="assignee"
            value={task.assignee}
            type="text"
            disabled={!!isSum}
            isActive={activeCell?.rowId === task.id && activeCell?.colId === 'assignee'}
            onActivate={() => setActiveCell({ rowId: task.id, colId: 'assignee' })}
            className="text-xs w-full truncate block"
          />
        );
      },
    },
    {
      accessorKey: 'total_cost', header: 'COST (RAB)', size: 180, minSize: 180,
      footer: ({ table }) => {
        const total = table.getFilteredRowModel().rows.reduce((acc, row) => {
          if (row.original.is_summary) return acc;
          const c = Number((row.original as any).total_cost) || 0;
          const manual = Number(row.original.cost) || 0;
          return acc + (c > 0 ? c : manual);
        }, 0);
        return <span className="text-right block font-mono text-[11px] font-bold text-primary tabular-nums">{fmtCurrency(total)}</span>;
      },
      cell: (info) => {
        const task = info.row.original;
        const total = Number((task as any).total_cost) || 0;
        const manual = !task.is_summary ? Number(task.cost) || 0 : 0;
        const value = total > 0 ? total : manual;
        const breakdown = (task as any).cost_breakdown;
        if (value === 0) {
          return <span className="block text-right font-mono text-[11px] tabular-nums text-muted-foreground/50">Rp 0</span>;
        }
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openCostDialog(task, 'plan'); }}
            className="block w-full text-right font-mono text-[11px] font-semibold text-primary hover:underline cursor-pointer tabular-nums truncate"
            title={breakdown ? `Upah: ${fmtCurrency(breakdown.upah)} | Bahan: ${fmtCurrency(breakdown.bahan)} | Alat: ${fmtCurrency(breakdown.alat)}` : undefined}
          >
            {fmtCurrency(value)}
          </button>
        );
      },
    },
    {
      accessorKey: 'total_actual_cost', header: 'ACTUAL (RAP)', size: 180, minSize: 180,
      footer: ({ table }) => {
        const total = table.getFilteredRowModel().rows.reduce((acc, row) => {
          if (row.original.is_summary) return acc;
          return acc + (Number((row.original as any).total_actual_cost) || 0);
        }, 0);
        return <span className="text-right block font-mono text-[11px] font-bold tabular-nums">{total > 0 ? fmtCurrency(total) : '-'}</span>;
      },
      cell: (info) => {
        const task = info.row.original;
        const actual = Number((task as any).total_actual_cost) || 0;
        const plan = Number((task as any).total_cost) || 0;
        if (actual === 0) {
          return <span className="block text-right font-mono text-[10px] tabular-nums text-muted-foreground/50">-</span>;
        }
        const isOver = actual > plan && plan > 0;
        const isUnder = actual < plan && plan > 0;
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openCostDialog(task, 'actual'); }}
            className={`block w-full text-right font-mono text-[11px] tabular-nums hover:underline cursor-pointer truncate ${
              isOver ? 'text-destructive' : isUnder ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
            }`}
            title="Cost actual dari harga AHSP (Working Copy)"
          >
            {fmtCurrency(actual)}
          </button>
        );
      },
    },
    {
      id: 'var_cost', header: 'Δ RAB', size: 90, minSize: 90,
      footer: ({ table }) => {
        let plan = 0;
        let actual = 0;
        table.getFilteredRowModel().rows.forEach(r => {
           if(r.original.is_summary) return;
           plan += Number((r.original as any).total_cost) || 0;
           actual += Number((r.original as any).total_actual_cost) || 0;
        });
        if(plan === 0) return null;
        const pct = ((plan - actual)/plan) * 100;
        const color = pct > 0.01 ? 'text-emerald-600' : pct < -0.01 ? 'text-red-600' : 'text-muted-foreground';
        return <span className={`text-center block font-mono text-[10px] font-bold tabular-nums ${color}`}>{pct > 0 ? '+' : ''}{pct.toFixed(1)}%</span>;
      },
      cell: (info) => {
        const task = info.row.original as any;
        const plan = Number(task.total_cost) || 0;
        const actual = Number(task.total_actual_cost) || 0;
        if (plan === 0) { return <span className="text-muted-foreground/50 text-[10px] text-center block">-</span>; }
        const variancePct = plan > 0 ? ((plan - actual) / plan) * 100 : 0;
        const isFavorable = variancePct > 0.01;
        const isUnfavorable = variancePct < -0.01;
        const color = isFavorable
          ? 'text-emerald-600 dark:text-emerald-400'
          : isUnfavorable
            ? 'text-red-600 dark:text-red-400'
            : 'text-muted-foreground';
        const sign = variancePct > 0.01 ? '+' : '';
        return (
          <span className={`text-center block font-mono text-[10px] font-semibold tabular-nums ${color}`} title={`Delta Rencana (pre-procurement)
RAB = harga katalog PUPR
RAP = harga supplier proyek

RAB: ${fmtCurrency(plan)}
RAP: ${fmtCurrency(actual)}
Delta: ${fmtCurrency(plan - actual)} (${variancePct.toFixed(1)}%)

Positif = HEMAT, Negatif = BOROS`}>
            {sign}{variancePct.toFixed(1)}%
          </span>
        );
      },
    },
    {
      id: 'actions', header: 'AKSI', size: 140, minSize: 140,
      footer: () => null,
      cell: (info) => {
        const task = info.row.original;
        const hasAHSP = !!(task as any).ahsp_id;
        return (
          <div className="flex items-center justify-center gap-1.5 w-full">
            {hasAHSP && (
              <button 
                type="button" 
                onClick={(e) => { e.stopPropagation(); setResourcesTask(task); }} 
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-purple-500/30 bg-purple-500/10 text-purple-700 hover:bg-purple-500/20 dark:text-purple-400 transition-colors shadow-sm" 
                title="Lihat Resource"
              >
                <Package className="h-3.5 w-3.5" />
              </button>
            )}
            <button 
              type="button" 
              onClick={(e) => { e.stopPropagation(); handleEdit(task); }} 
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-blue-500/30 bg-blue-500/10 text-blue-700 hover:bg-blue-500/20 dark:text-blue-400 transition-colors shadow-sm" 
              title="Edit"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button 
              type="button" 
              onClick={(e) => { e.stopPropagation(); handleDelete(task); }} 
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-400 transition-colors shadow-sm" 
              title="Hapus"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
    },    
  ], [tasks, collapsedIds, activeCell]);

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

  // DYNAMIC STICKY OFFSETS
  const getStickyLeft = (colId: string) => {
    if (colId === 'task_code') return 0;
    if (colId === 'wbs') return table.getColumn('task_code')?.getSize() ?? 80;
    if (colId === 'name') {
      const w1 = table.getColumn('task_code')?.getSize() ?? 80;
      const w2 = table.getColumn('wbs')?.getSize() ?? 90;
      return w1 + w2;
    }
    return undefined;
  };

  const _rows = table.getRowModel().rows;
  const _activeIdx = activeCell ? _rows.findIndex((r) => r.original.id === activeCell.rowId) : -1;
  const _activeTask: any = _activeIdx >= 0 ? _rows[_activeIdx].original : null;

  const getRawValue = (task: any, colId: string): string => {
    if (!task) return '';
    switch (colId) {
      case 'name': return String(task.name || '');
      case 'volume': return task.volume == null ? '' : String(task.volume);
      case 'duration_days': return task.duration_days == null ? '' : String(task.duration_days);
      case 'start_date': return task.start_date ? String(task.start_date).slice(0, 10) : '';
      case 'finish_date': return task.finish_date ? String(task.finish_date).slice(0, 10) : '';
      case 'actual_start_date': return task.actual_start_date ? String(task.actual_start_date).slice(0, 10) : '';
      case 'actual_finish_date': return task.actual_finish_date ? String(task.actual_finish_date).slice(0, 10) : '';
      case 'actual_cost': return task.actual_cost == null ? '' : String(task.actual_cost);
      case 'progress_pct': return task.progress_pct == null ? '' : String(task.progress_pct);
      case 'priority': return String(task.priority || '');
      case 'assignee': return String(task.assignee || '');
      default: return '';
    }
  };

  const [isPasting, setIsPasting] = useState(false);

  const handleFormulaCommit = async (value: string) => {
    if (!activeCell || !_activeTask) return;
    const colDef = getColumn(activeCell.colId);
    if (!colDef || colDef.readOnly) return;
    const current = getRawValue(_activeTask, activeCell.colId);
    if (current === value) return;
    const parsed = parseCellValue(colDef, value);
    if (!parsed.ok) { toast.error(parsed.reason); return; }
    try {
      const res = await updateTaskSheetCells([
        { taskId: _activeTask.id, field: activeCell.colId, value: parsed.value },
      ]);
      if (!res.ok) { toast.error(res.error || res.errors?.[0] || 'Gagal simpan'); return; }
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error');
    }
  };

  const handleCellKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    const tag = (target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (!activeCell) return;

    if (e.key === 'ArrowDown') { e.preventDefault(); navigateCell(1, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); navigateCell(-1, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); navigateCell(0, 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); navigateCell(0, -1); }
    else if (e.key === 'Tab') { e.preventDefault(); navigateCell(0, e.shiftKey ? -1 : 1); }
    else if (e.key === 'Enter') { e.preventDefault(); navigateCell(e.shiftKey ? -1 : 1, 0); }
  };

  const handleCopy = (e: React.ClipboardEvent) => {
    if (!activeCell) return;
    const cell = _rows.find(r => r.original.id === activeCell.rowId);
    if (!cell) return;
    
    const val = getRawValue(cell.original, activeCell.colId);
    e.clipboardData.setData('text/plain', val);
    e.preventDefault();
    toast.success('Copied to clipboard');
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    if (!activeCell) return;
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    e.preventDefault();

    const rows = parseTsv(text);
    if (!rows.length) return;

    const startRowIdx = _rows.findIndex((r) => r.original.id === activeCell.rowId);
    if (startRowIdx < 0) return;

    const startColPos = getColumnIndex(activeCell.colId);
    const editableCols = EDITABLE_COLUMN_IDS
      .map((id) => ({ id, pos: getColumnIndex(id) }))
      .filter((c) => c.pos >= startColPos);
    if (editableCols.length === 0) {
      toast.warning('Tidak ada kolom editable dari posisi ini ke kanan.');
      return;
    }
    const maxCols = editableCols.length;

    const updates: Array<{ taskId: string; field: string; value: any }> = [];
    const invalid: string[] = [];

    for (let r = 0; r < rows.length; r++) {
      const targetRowIdx = startRowIdx + r;
      if (targetRowIdx >= _rows.length) break;
      const t: any = _rows[targetRowIdx].original;
      if (t.is_summary) continue;
      const rowCells = rows[r];
      for (let c = 0; c < Math.min(rowCells.length, maxCols); c++) {
        const colDef = getColumn(editableCols[c].id);
        if (!colDef) continue;
        const parsed = parseCellValue(colDef, rowCells[c]);
        if (!parsed.ok) { invalid.push(`baris ${r + 1}/${editableCols[c].id}: ${parsed.reason}`); continue; }
        updates.push({ taskId: t.id, field: editableCols[c].id, value: parsed.value });
      }
    }

    if (updates.length === 0) {
      if (invalid.length) toast.error('Paste ditolak: ' + invalid[0], { duration: 6000 });
      else toast.info('Tidak ada cell yang bisa di-update dari paste ini.');
      return;
    }

    setIsPasting(true);
    toast.loading(`Paste ${updates.length} cell...`, { id: 'paste' });
    try {
      const res = await updateTaskSheetCells(updates);
      toast.dismiss('paste');
      if (res.ok) {
        toast.success(`Paste sukses: ${res.applied} task di-update`);
      } else {
        toast.warning(`Paste partial: ${res.applied} ok, ${res.failed} gagal${invalid.length ? ` Â· ${invalid.length} invalid` : ''}`, { duration: 8000 });
      }
      if (invalid.length) console.warn('[paste] invalid:', invalid);
      router.refresh();
    } catch (err: any) {
      toast.dismiss('paste');
      toast.error('Paste error: ' + (err?.message || 'unknown'));
    } finally {
      setIsPasting(false);
    }
  };

  const totalSummaries = summaryIds.size;
  const collapsedCount = collapsedIds.size;
  const hiddenCount = tasks.length - visibleTasks.length;

  return (
    <SpreadsheetContext.Provider value={{ navigate: navigateCell }}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-1 min-w-[300px]">
            <input type="text" value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} onFocus={() => setActiveCell(null)} placeholder="Cari ID, WBS, atau nama task..." className="flex-1 max-w-md px-3 py-2 text-sm border border-border bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-primary/30" />
            <div className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors', connected ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-muted text-muted-foreground border border-border')} title={connected ? 'Realtime sync aktif' : 'Reconnecting...'}>
              <Radio className={cn('h-3 w-3', connected && 'animate-pulse')} />
              {connected ? 'LIVE' : 'OFFLINE'}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground">
              {visibleTasks.length} / {tasks.length} task
              {hiddenCount > 0 && ` (${hiddenCount} tersembunyi)`}
            </span>

            <div className="flex items-center rounded-md border border-border">
              <button type="button" onClick={collapseAll} disabled={collapsedCount === totalSummaries && totalSummaries > 0} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-l-md hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed" title="Collapse semua summary">
                <ChevronsDownUp className="h-3.5 w-3.5" /> Collapse
              </button>
              <div className="w-px h-5 bg-border" />
              <button type="button" onClick={expandAll} disabled={collapsedCount === 0} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-r-md hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed" title="Expand semua">
                <ChevronsUpDown className="h-3.5 w-3.5" /> Expand
              </button>
            </div>

            <button type="button" onClick={() => setImportOpen(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted transition-colors">
              <Upload className="h-4 w-4" /> Import
            </button>
            <ExportMenu tasks={tasks} projectName="ProManage" />
            <RABImportDialog
              projectId={projectId}
              masterAHSP={masterAHSP}
              onSuccess={handleSuccess}
            />
            <Button variant="outline" size="sm" onClick={handleRecalculate} disabled={isCalculating} className="gap-2">
              {isCalculating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calculator className="h-4 w-4" />}
              Hitung CPM
            </Button>
            <Button variant="outline" size="sm" onClick={handleRecalcResource} disabled={isRecalcResource} title="Hitung ulang semua resource dari AHSP + Volume task" className="gap-2">
              {isRecalcResource ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {recalcProgress ? `Recalc ${recalcProgress.done}/${recalcProgress.total}` : 'Recalc Resource'}
            </Button>
            <button type="button" onClick={handleAdd} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm">
              <Plus className="h-4 w-4" /> Tambah Task
            </button>
          </div>
        </div>

        <div className="rounded-xl overflow-hidden pm-glass-card">
          <div className="border-b border-border/60 bg-muted/20 px-2 py-1.5 backdrop-blur-sm"> 
            <FormulaBar
              colId={activeCell?.colId ?? null}
              rowIndex={_activeIdx >= 0 ? _activeIdx + 1 : null}
              rowLabel={_activeTask?.task_code ?? null}
              rawValue={_activeTask && activeCell ? getRawValue(_activeTask, activeCell.colId) : ''}
              onCommit={handleFormulaCommit}
              readOnly={!!getColumn(activeCell?.colId ?? '')?.readOnly}
            />
          </div>

          <div
            id="spreadsheet-table-wrapper"
            ref={tableWrapRef}
            tabIndex={0}
            onPaste={handlePaste}
            onCopy={handleCopy}
            onKeyDown={handleCellKeyDown}
            className="overflow-auto outline-none max-h-[70vh]"
          >
          <table 
            className="w-max border-collapse text-[12px] relative" 
            style={{ width: table.getTotalSize(), tableLayout: 'fixed' }}
          >
              <thead className="bg-muted/20 border-b border-border/60 backdrop-blur-md sticky top-0 z-50">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      const canSort = header.column.getCanSort() && header.id !== 'actions';
                      const colId = header.column.id;
                      const isFrozen = ['task_code', 'wbs', 'name'].includes(colId);
                      const isStickyRight = colId === 'actions';
                      const isSticky = isFrozen || isStickyRight;
                      
                      const style = { 
                        width: header.getSize(), 
                        minWidth: header.getSize(),
                        maxWidth: header.getSize(),
                        position: isSticky ? ('sticky' as const) : ('static' as const), 
                        left: isFrozen ? getStickyLeft(colId) : undefined, 
                        right: isStickyRight ? 0 : undefined,
                        zIndex: isSticky ? 50 : 10,
                        boxShadow: isStickyRight ? '-4px 0 12px -4px rgba(0,0,0,0.1)' : undefined,
                      };
                      
                      return (
                        <th key={header.id} style={style} className={cn('px-2 py-2.5 text-left font-semibold text-[10px] uppercase tracking-wider text-muted-foreground group border-r border-border/30 last:border-r-0', canSort && 'cursor-pointer select-none hover:bg-muted', isSticky && 'bg-card border-r border-border/60')} onClick={canSort ? header.column.getToggleSortingHandler() : undefined}>
                          <div className="flex items-center gap-1 overflow-hidden">
                            <span className="truncate">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                            {canSort && (
                              <span className="text-muted-foreground/50 shrink-0">
                                {sorted === 'asc' ? <ArrowUp className="h-3 w-3" /> : sorted === 'desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                              </span>
                            )}
                          </div>
                          <div
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            onClick={(e) => e.stopPropagation()}
                            className={cn(
                              'absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none hover:bg-primary/50 transition-colors',
                              header.column.getIsResizing() && 'bg-primary w-1.5',
                            )}
                            title="Drag untuk resize kolom"
                          />
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-border/20 bg-transparent">
                {table.getRowModel().rows.map((row, idx) => {
                  const task = row.original;
                  const isSum = task.is_summary;
                  const isCrit = task.is_critical && !isSum;
                  const isCollapsed = collapsedIds.has(task.id);
                  
                  return (
                    <tr 
                      key={row.id} 
                      onContextMenu={(e) => {
                        e.preventDefault();
                        const menuWidth = 192;
                        const menuHeight = 120;
                        const x = Math.min(e.clientX, window.innerWidth - menuWidth - 10);
                        const y = Math.min(e.clientY, window.innerHeight - menuHeight - 10);
                        setContextMenu({ x, y, task });
                      }}
                      className={cn('border-b border-border/20 transition-colors hover:bg-muted/30 group', idx % 2 === 1 && 'bg-muted/10', isSum && 'bg-blue-500/10', isCrit && 'bg-red-500/10', isCollapsed && isSum && 'border-b-2 border-blue-500/30')}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const colId = cell.column.id;
                        const isFrozen = ['task_code', 'wbs', 'name'].includes(colId);
                        const isStickyRight = colId === 'actions';
                        const isSticky = isFrozen || isStickyRight;

                        let bgClass = 'bg-card';
                        if (isSum) bgClass = 'bg-blue-50 dark:bg-blue-950';
                        if (isCrit) bgClass = 'bg-red-50 dark:bg-red-950';
                        if (idx % 2 === 1 && !isSum && !isCrit) bgClass = 'bg-muted';

                        const style = { 
                          width: cell.column.getSize(), 
                          minWidth: cell.column.getSize(),
                          maxWidth: cell.column.getSize(),
                          position: isSticky ? ('sticky' as const) : ('static' as const), 
                          left: isFrozen ? getStickyLeft(colId) : undefined, 
                          right: isStickyRight ? 0 : undefined,
                          zIndex: isSticky ? 40 : 1,
                          boxShadow: isStickyRight ? '-4px 0 12px -4px rgba(0,0,0,0.1)' : undefined,
                        };
                        
                        return (
                          <td
                            key={cell.id}
                            data-cell-active={activeCell?.rowId === task.id && activeCell?.colId === colId ? "true" : "false"}
                            onClick={() => { setActiveCell({ rowId: task.id, colId }); tableWrapRef.current?.focus(); }}
                            style={style}
                            className={cn(
                              'px-3 py-2 align-middle cursor-cell border-r border-border/10 last:border-r-0 overflow-hidden',
                              activeCell?.rowId === task.id && activeCell?.colId === colId && 'ring-2 ring-primary ring-inset',
                              isSticky && cn(bgClass, 'border-r border-border/40'),
                              isStickyRight && cn(bgClass, 'border-l border-border/40'),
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
              {/* AGGREGATE FOOTER */}
              <tfoot className="bg-card sticky bottom-0 z-50 shadow-[0_-4px_12px_-4px_rgba(0,0,0,0.1)] border-t-2 border-border/60">
                {table.getFooterGroups().map(footerGroup => (
                  <tr key={footerGroup.id}>
                    {footerGroup.headers.map(header => {
                      const colId = header.column.id;
                      const isFrozen = ['task_code', 'wbs', 'name'].includes(colId);
                      const isStickyRight = colId === 'actions';
                      const isSticky = isFrozen || isStickyRight;
                      
                      const style = { 
                        width: header.getSize(), 
                        minWidth: header.getSize(),
                        maxWidth: header.getSize(),
                        position: isSticky ? ('sticky' as const) : ('static' as const), 
                        left: isFrozen ? getStickyLeft(colId) : undefined, 
                        right: isStickyRight ? 0 : undefined,
                        zIndex: isSticky ? 50 : 10,
                        backgroundColor: isSticky ? 'var(--card)' : 'var(--card)',
                        boxShadow: isStickyRight ? '-4px 0 12px -4px rgba(0,0,0,0.1)' : undefined,
                      };

                      return (
                        <td key={header.id} style={style} className={cn('px-3 py-2 align-middle bg-card border-r border-border/30 last:border-r-0 overflow-hidden', isSticky && 'border-r border-border/60')}>
                          {flexRender(header.column.columnDef.footer, header.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>

          {table.getRowModel().rows.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">Tidak ada task yang cocok.</div>
          )}
        </div>

        {collapsedCount > 0 && (
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            <span>{collapsedCount} section collapsed Â· {hiddenCount} task tersembunyi</span>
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

      {/* CONTEXT MENU */}
      {contextMenu && (
        <div 
          className="fixed z-[100] w-48 rounded-md border border-border bg-card shadow-xl py-1 text-sm animate-in fade-in zoom-in-95 duration-100"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="w-full text-left px-3 py-1.5 hover:bg-muted flex items-center gap-2"
            onClick={() => { setContextMenu(null); handleInsert(contextMenu.task); }}
          >
            <Plus className="h-3.5 w-3.5" /> Insert Task
          </button>
          <button
            className="w-full text-left px-3 py-1.5 hover:bg-muted flex items-center gap-2"
            onClick={() => { setContextMenu(null); handleDuplicate(contextMenu.task); }}
          >
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <div className="h-px bg-border my-1" />
          <button
            className="w-full text-left px-3 py-1.5 hover:bg-red-500/10 text-red-600 flex items-center gap-2"
            onClick={() => { setContextMenu(null); handleDelete(contextMenu.task); }}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      )}
    </SpreadsheetContext.Provider>
  );
}