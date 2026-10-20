'use client';

import { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { updateTask } from '@/app/actions/tasks';
import { autoScheduleProject } from '@/app/actions/gantt';
import { GanttToolbar } from './GanttToolbar';
import { GanttTable } from './GanttTable';
import { GanttTimeline } from './GanttTimeline';
import { GanttContextMenu } from './GanttContextMenu';
import ConstraintDialog from './ConstraintDialog';
import { exportGanttPng, exportGanttPdf } from '@/lib/gantt/export-utils';
import { TaskFormDialog } from '@/components/tasks/TaskFormDialog';
import { getVisibleTasks } from '@/lib/gantt/hierarchy';
import {
  getDatesInRange,
  daysBetween,
  formatTooltipDate,
} from '@/lib/gantt/date-utils';
import type { GanttTask, ZoomLevel } from '@/lib/gantt/types';
import { ROW_HEIGHT, TABLE_WIDTH, ZOOM_CONFIG } from '@/lib/gantt/types';

interface GanttChartProps {
  tasks: GanttTask[];
  projectId: string;
  projectStartDate: string;
}

interface DragState {
  taskId: string;
  startX: number;
  deltaDays: number;
  origStart: string;
  origFinish: string;
  isDragging: boolean;
}

const DRAG_THRESHOLD = 3;

export function GanttChart({ tasks, projectId, projectStartDate }: GanttChartProps) {
  const router = useRouter();
  const [zoom, setZoom] = useState<ZoomLevel>('week');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [scrollTop, setScrollTop] = useState(0);
  const [showCritical, setShowCritical] = useState(false);
  const [showBaseline, setShowBaseline] = useState(false);
  const [showResources, setShowResources] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [isExporting, setIsExporting] = useState(false);
  const [isAutoScheduling, setIsAutoScheduling] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [constraintTaskId, setConstraintTaskId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; task: GanttTask } | null>(null);
  const [resizeState, setResizeState] = useState<{
    taskId: string; side: 'left' | 'right'; startX: number;
    deltaDays: number; origStart: string; origFinish: string; isResizing: boolean;
  } | null>(null);

  const { dayWidth } = ZOOM_CONFIG[zoom];

  // Visible tasks (respect collapse)
  const priorityFilteredTasks = useMemo(() => {
    if (priorityFilter === 'all') return tasks;
    return tasks.filter((t) => (t as any).priority === priorityFilter);
  }, [tasks, priorityFilter]);

  const visibleTasks = useMemo(
    () => getVisibleTasks(priorityFilteredTasks, collapsedIds),
    [priorityFilteredTasks, collapsedIds],
  );

  // Date range + width
  const { minDate, totalWidth, todayX } = useMemo(() => {
    // Parse explicit local date (hindari timezone shift)
    function parseLocalDate(s: string | null | undefined): Date | null {
      if (!s) return null;
      const iso = String(s).slice(0, 10);
      const [y, m, d] = iso.split('-').map(Number);
      if (!y || !m || !d) return null;
      return new Date(y, m - 1, d);
    }

    let min = parseLocalDate(projectStartDate) || new Date();
    let max = parseLocalDate(projectStartDate) || new Date();

    tasks.forEach((t) => {
      const ts = parseLocalDate(t.start_date);
      const tf = parseLocalDate(t.finish_date);
      if (ts && ts < min) min = ts;
      if (tf && tf > max) max = tf;
    });
    min.setDate(min.getDate() - 3);
    max.setDate(max.getDate() + 7);
    const span = Math.round((max.getTime() - min.getTime()) / 86400000) + 1;
    const width = span * dayWidth;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayX = daysBetween(min, today) * dayWidth;
    return { minDate: min, totalWidth: width, todayX };
  }, [tasks, projectStartDate, dayWidth]);

  // Sync scroll to today on mount
  useEffect(() => {
    if (scrollRef.current && todayX > 0) {
      scrollRef.current.scrollLeft = Math.max(0, todayX - 300);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drag handler (bar drag; resize in Wave 2)
  const handleBarMouseDown = useCallback(
    (e: React.MouseEvent, task: GanttTask) => {
      if (task.is_summary) return;
      if (!task.start_date || !task.finish_date) return;
      e.preventDefault();
      e.stopPropagation();
      setDragState({
        taskId: task.id,
        startX: e.clientX,
        deltaDays: 0,
        origStart: task.start_date,
        origFinish: task.finish_date,
        isDragging: false,
      });
    },
    [],
  );

  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - dragState.startX;
      const days = Math.round(dx / dayWidth);
      const isDragging = Math.abs(dx) > DRAG_THRESHOLD;
      setDragState((prev) => prev ? { ...prev, deltaDays: days, isDragging } : null);
    };
    const onUp = async () => {
      const cur = dragState;
      setDragState(null);
      if (!cur.isDragging || cur.deltaDays === 0) return;

      // Parse explicit local date (hindari timezone shift WIB)
      function addDaysIso(iso: string, days: number): string {
        const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        dt.setUTCDate(dt.getUTCDate() + days);
        const yy = dt.getUTCFullYear();
        const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(dt.getUTCDate()).padStart(2, '0');
        return yy + '-' + mm + '-' + dd;
      }
      const nss = addDaysIso(cur.origStart, cur.deltaDays);
      const nfs = addDaysIso(cur.origFinish, cur.deltaDays);

      setSavingIds((p) => new Set(p).add(cur.taskId));
      try {
        const res = await updateTask(cur.taskId, {
          start_date: nss,
          finish_date: nfs,
          schedule_mode: 'manual',
        });
        if (res.ok) {
          const sign = cur.deltaDays > 0 ? '+' : '';
          toast.success('Task digeser ' + sign + cur.deltaDays + ' hari');
          router.refresh();
        } else {
          toast.error('Gagal: ' + res.error);
        }
      } finally {
        setSavingIds((p) => { const n = new Set(p); n.delete(cur.taskId); return n; });
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDragState(null); toast.info('Drag dibatalkan'); }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onKey);
    };
  }, [dragState, dayWidth, router]);

  const handleResizeStart = useCallback(
    (e: React.MouseEvent, task: GanttTask, side: 'left' | 'right') => {
      if (task.is_summary) return;
      if (!task.start_date || !task.finish_date) return;
      e.preventDefault();
      e.stopPropagation();
      setResizeState({
        taskId: task.id,
        side,
        startX: e.clientX,
        deltaDays: 0,
        origStart: task.start_date,
        origFinish: task.finish_date,
        isResizing: false,
      });
    },
    [],
  );

  useEffect(() => {
    if (!resizeState) return;
    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - resizeState.startX;
      const days = Math.round(dx / dayWidth);
      setResizeState((prev) =>
        prev ? { ...prev, deltaDays: days, isResizing: Math.abs(dx) > DRAG_THRESHOLD } : null,
      );
    };
    const onUp = async () => {
      const cur = resizeState;
      setResizeState(null);
      if (!cur.isResizing || cur.deltaDays === 0) return;

      let nss = cur.origStart;
      let nfs = cur.origFinish;
      function addDaysIso2(iso: string, days: number): string {
        const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        dt.setUTCDate(dt.getUTCDate() + days);
        const yy = dt.getUTCFullYear();
        const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(dt.getUTCDate()).padStart(2, '0');
        return yy + '-' + mm + '-' + dd;
      }
      if (cur.side === 'left') {
        nss = addDaysIso2(cur.origStart, cur.deltaDays);
      } else {
        nfs = addDaysIso2(cur.origFinish, cur.deltaDays);
      }

      setSavingIds((p) => new Set(p).add(cur.taskId));
      try {
        const res = await updateTask(cur.taskId, {
          start_date: nss,
          finish_date: nfs,
          schedule_mode: 'manual',
        });
        if (res.ok) {
          toast.success('Durasi diubah (' + (cur.side === 'left' ? 'start' : 'finish') + ')');
          router.refresh();
        } else {
          toast.error('Gagal: ' + res.error);
        }
      } finally {
        setSavingIds((p) => { const n = new Set(p); n.delete(cur.taskId); return n; });
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setResizeState(null); toast.info('Resize dibatalkan'); }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onEsc);
    };
  }, [resizeState, dayWidth, router]);

  const handleContextMenu = useCallback((e: React.MouseEvent, task: GanttTask) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, task });
  }, []);

  const handleExportPng = useCallback(async () => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) { toast.error('Container scroll tidak ditemukan'); return; }
    const el = scrollEl.querySelector('[data-gantt-export]') as HTMLElement | null;
    if (!el) { toast.error('Elemen Gantt tidak ditemukan'); return; }

    setIsExporting(true);
    const savedL = scrollEl.scrollLeft;
    const savedT = scrollEl.scrollTop;
    const contentW = TABLE_WIDTH + totalWidth;

    try {
      // Fix: set explicit width supaya tidak stretch ke min-width: 100%
      el.style.width = contentW + 'px';
      el.style.minWidth = contentW + 'px';
      el.style.background = '#ffffff';
      scrollEl.scrollTo(0, 0);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => setTimeout(r, 80));

      await exportGanttPng(el, {
        fileName: 'Gantt-' + (projectStartDate || 'export'),
        projectName: 'ProManage',
      });
      toast.success('PNG berhasil di-download');
    } catch (e: any) {
      console.error('[exportPng]', e);
      toast.error('Gagal export PNG: ' + (e?.message || e));
    } finally {
      el.style.width = '';
      el.style.minWidth = '';
      scrollEl.scrollLeft = savedL;
      scrollEl.scrollTop = savedT;
      setIsExporting(false);
    }
  }, [projectStartDate, totalWidth]);

  const handleExportPdf = useCallback(async () => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) { toast.error('Container scroll tidak ditemukan'); return; }
    const el = scrollEl.querySelector('[data-gantt-export]') as HTMLElement | null;
    if (!el) { toast.error('Elemen Gantt tidak ditemukan'); return; }

    setIsExporting(true);
    const savedL = scrollEl.scrollLeft;
    const savedT = scrollEl.scrollTop;
    const contentW = TABLE_WIDTH + totalWidth;

    try {
      el.style.width = contentW + 'px';
      el.style.minWidth = contentW + 'px';
      el.style.background = '#ffffff';
      scrollEl.scrollTo(0, 0);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => setTimeout(r, 80));

      await exportGanttPdf(el, {
        fileName: 'Gantt-' + (projectStartDate || 'export'),
        projectName: 'ProManage',
        orientation: 'landscape',
      });
      toast.success('PDF berhasil di-download');
    } catch (e: any) {
      console.error('[exportPdf]', e);
      toast.error('Gagal export PDF: ' + (e?.message || e));
    } finally {
      el.style.width = '';
      el.style.minWidth = '';
      scrollEl.scrollLeft = savedL;
      scrollEl.scrollTop = savedT;
      setIsExporting(false);
    }
  }, [projectStartDate, totalWidth]);

  const handleAutoSchedule = useCallback(async () => {
    setIsAutoScheduling(true);
    try {
      const res = await autoScheduleProject(projectId);
      if (res.cycleDetected) {
        toast.error('Cyclic dependency terdeteksi: ' + (res.errors[0] || 'unknown'));
      } else if (!res.ok) {
        toast.error('Auto-schedule gagal: ' + (res.errors[0] || 'unknown'));
      } else if (res.changed.length === 0) {
        toast.info('Tidak ada task yang perlu di-shift');
      } else {
        toast.success('Auto-schedule: ' + res.changed.length + ' task di-shift');
        router.refresh();
      }
      if (res.errors.length > 0 && !res.cycleDetected) {
        console.warn('[autoSchedule] warnings:', res.errors);
      }
    } catch (e: any) {
      toast.error('Auto-schedule error: ' + (e?.message || e));
    } finally {
      setIsAutoScheduling(false);
    }
  }, [projectId, router]);

  const handleBarDoubleClick = useCallback((task: GanttTask) => {
    setEditingTaskId(task.id);
  }, []);

  const toggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }, []);

  const scrollToToday = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ left: Math.max(0, todayX - 300), behavior: 'smooth' });
    }
  };

  const fitScreen = () => {
    if (!scrollRef.current) return;
    const avail = scrollRef.current.clientWidth;
    const ratio = avail / totalWidth;
    if (ratio < 1) {
      // Auto-adjust zoom
      if (zoom === 'day') setZoom('week');
      else if (zoom === 'week') setZoom('month');
      else if (zoom === 'month') setZoom('quarter');
    }
  };

  const handleScroll = () => {
    if (scrollRef.current) {
      setScrollTop(scrollRef.current.scrollTop);
    }
  };

  if (tasks.length === 0) {
    return (
      <div className="p-8 text-center text-gray-500 border rounded-lg bg-white">
        Belum ada task untuk ditampilkan di Gantt Chart.
      </div>
    );
  }

  const selectedTask = tasks.find((t) => t.id === selectedId);
  const hasBaseline = tasks.some((t) => t.baseline_start && t.baseline_finish);

  return (
    <div className="space-y-3">
      <GanttToolbar
        zoom={zoom}
        onZoomChange={setZoom}
        onScrollToday={scrollToToday}
        onFitScreen={fitScreen}
        showCritical={showCritical}
        onToggleCritical={() => setShowCritical((v) => !v)}
        showBaseline={showBaseline}
        onToggleBaseline={() => setShowBaseline((v) => !v)}
        showResources={showResources}
        onToggleResources={() => setShowResources((v) => !v)}
        hasBaseline={hasBaseline}
        priorityFilter={priorityFilter}
        onPriorityFilterChange={setPriorityFilter}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
        isExporting={isExporting}
        onAutoSchedule={handleAutoSchedule}
        isAutoScheduling={isAutoScheduling}
      />

      <div className="border rounded-lg overflow-hidden bg-white shadow-sm">
        <div
          ref={scrollRef}
          className="overflow-auto"
          style={{ maxHeight: 'calc(100vh - 240px)' }}
          onScroll={handleScroll}
        >
          <div data-gantt-export className="flex bg-white" style={{ minWidth: TABLE_WIDTH + totalWidth }}>
            <GanttTable
              tasks={visibleTasks}
              allTasks={tasks}
              collapsedIds={collapsedIds}
              onToggleCollapse={toggleCollapse}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
              scrollTop={scrollTop}
              showResources={showResources}
            />
            <GanttTimeline
              tasks={visibleTasks}
              minDate={minDate}
              totalWidth={totalWidth}
              todayX={todayX}
              dayWidth={dayWidth}
              zoom={zoom}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
              scrollTop={scrollTop}
              dragState={dragState}
              savingIds={savingIds}
              showCritical={showCritical}
              showBaseline={showBaseline}
              onBarMouseDown={handleBarMouseDown}
              onResizeStart={handleResizeStart}
              onContextMenu={handleContextMenu}
              onBarDoubleClick={handleBarDoubleClick}
            />
          </div>
        </div>
      </div>

      {/* Edit Task Dialog */}
      {editingTaskId && (() => {
        const editingTask = tasks.find((t) => t.id === editingTaskId);
        if (!editingTask) return null;
        return (
          <TaskFormDialog
            open={!!editingTaskId}
            onOpenChange={(o) => !o && setEditingTaskId(null)}
            projectId={projectId}
            task={editingTask as any}
            onSuccess={() => {
              setEditingTaskId(null);
              router.refresh();
            }}
          />
        );
      })()}

      {/* Context Menu */}
      {ctxMenu && (
        <GanttContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          taskName={ctxMenu.task.name}
          onEdit={() => toast.info('Buka edit: ' + ctxMenu.task.task_code)}
          onDelete={() => toast.info('Delete: ' + ctxMenu.task.task_code)}
          onAddPredecessor={() => toast.info('Add Predecessor: ' + ctxMenu.task.task_code)}
                onSetConstraint={() => { if (ctxMenu?.task) { setConstraintTaskId(ctxMenu.task.id); setCtxMenu(null); } }}
          onClose={() => setCtxMenu(null)}
        />
      )}

      {/* Selected detail */}
      {selectedTask && (
        <div className="border rounded-lg bg-blue-50 p-4 text-sm space-y-1">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-blue-900">
              {selectedTask.task_code} - {selectedTask.name}
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs text-gray-500 hover:text-gray-800"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div><span className="text-gray-500">WBS:</span> <span className="font-mono">{selectedTask.wbs || '-'}</span></div>
            <div><span className="text-gray-500">Durasi:</span> <span className="font-mono">{selectedTask.duration_days || 0}d</span></div>
            <div><span className="text-gray-500">Start:</span> <span className="font-mono">{selectedTask.start_date ? formatTooltipDate(new Date(selectedTask.start_date)) : '-'}</span></div>
            <div><span className="text-gray-500">Finish:</span> <span className="font-mono">{selectedTask.finish_date ? formatTooltipDate(new Date(selectedTask.finish_date)) : '-'}</span></div>
            <div><span className="text-gray-500">Progress:</span> <span className="font-mono">{selectedTask.progress_pct || 0}%</span></div>
            <div><span className="text-gray-500">Kritis:</span> <span className={selectedTask.is_critical ? 'font-semibold text-red-600' : ''}>{selectedTask.is_critical ? 'Ya' : 'Tidak'}</span></div>
            <div className="col-span-2"><span className="text-gray-500">Dependencies:</span> <span className="font-mono">{selectedTask.dependencies?.join(', ') || '-'}</span></div>
          </div>
        </div>
      )}
      {/* Constraint Dialog */}
      {constraintTaskId && (() => {
        const ct = tasks.find(t => t.id === constraintTaskId);
        if (!ct) return null;
        return (
          <ConstraintDialog
            task={ct}
            onClose={() => setConstraintTaskId(null)}
            onSaved={() => router.refresh()}
          />
        );
      })()}
    </div>
  );
}