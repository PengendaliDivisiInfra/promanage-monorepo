'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { GanttBar } from './GanttBar';
import { GanttArrows } from './GanttArrows';
import type { GanttTask, ZoomLevel } from '@/lib/gantt/types';
import { ROW_HEIGHT, ZOOM_CONFIG, BAR_COLORS } from '@/lib/gantt/types';
import { getDatesInRange, daysBetween, formatDateLabel } from '@/lib/gantt/date-utils';

type Props = {
  tasks: GanttTask[];
  minDate: Date;
  totalWidth: number;
  todayX: number;
  dayWidth: number;
  zoom: ZoomLevel;
  selectedId: string | null;
  onSelect: (id: string) => void;
  scrollTop: number;
  dragState: any;
  savingIds: Set<string>;
  showCritical: boolean;
  showBaseline: boolean;
  onBarMouseDown: (e: React.MouseEvent, task: GanttTask) => void;
  onResizeStart?: (e: React.MouseEvent, task: GanttTask, side: 'left' | 'right') => void;
  onContextMenu?: (e: React.MouseEvent, task: GanttTask) => void;
  onBarDoubleClick?: (task: GanttTask) => void;
};

function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}

function isMonthFirst(d: Date): boolean {
  return d.getDate() === 1;
}

export function GanttTimeline({
  tasks, minDate, totalWidth, todayX, dayWidth, zoom,
  selectedId, onSelect, scrollTop, dragState, savingIds,
  showCritical, showBaseline, onBarMouseDown, onResizeStart, onContextMenu, onBarDoubleClick,
}: Props) {
  const dates = useMemo(() => {
    const end = new Date(minDate);
    end.setDate(end.getDate() + Math.ceil(totalWidth / dayWidth) - 1);
    return getDatesInRange(minDate.toISOString().split('T')[0], end.toISOString().split('T')[0]);
  }, [minDate, totalWidth, dayWidth]);

  const hasBaseline = tasks.some((t) => t.baseline_start && t.baseline_finish);

  return (
    <div style={{ width: totalWidth, minWidth: totalWidth, position: 'relative' }}>
      {/* Header 2-tier: month band + day band */}
      <div
        className="sticky top-0 z-20 bg-muted/50 border-b border-border backdrop-blur-sm"
        style={{ height: 48 }}
      >
        {/* Month band */}
        <div className="flex border-b" style={{ height: 22 }}>
          {dates.map((d, i) => {
            const showMonth = i === 0 || d.getDate() === 1;
            if (!showMonth) return null;
            // Hitung span bulan (jumlah hari sisa dalam bulan ini yang ada di dates)
            let span = 0;
            const curMonth = d.getMonth();
            const curYear = d.getFullYear();
            for (let j = i; j < dates.length; j++) {
              if (dates[j].getMonth() === curMonth && dates[j].getFullYear() === curYear) span++;
              else break;
            }
            return (
              <div
                key={'m-' + i}
                className="border-r border-border text-[10px] font-semibold text-foreground/70 px-1 flex items-center"
                style={{ width: span * dayWidth, minWidth: span * dayWidth }}
              >
                {d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}
              </div>
            );
          })}
        </div>

        {/* Day band */}
        <div className="flex" style={{ height: 26 }}>
          {dates.map((d, i) => {
            const isToday = new Date().toDateString() === d.toDateString();
            return (
              <div
                key={'d-' + i}
                className={cn(
                  'border-r flex items-center justify-center text-[9px] flex-shrink-0',
                  isToday ? 'bg-warning/15 text-warning-foreground font-bold' :
                  isWeekend(d) ? 'bg-muted/40 text-muted-foreground/70' :
                  'text-muted-foreground',
                  isMonthFirst(d) && 'border-l border-l-gray-400',
                )}
                style={{ width: dayWidth, minWidth: dayWidth }}
              >
                {zoom === 'day' ? d.getDate() : zoom === 'week' && d.getDay() === 1 ? 'W' : ''}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rows container with sticky offset */}
      <div style={{ position: 'relative' }}>
        {/* Weekend shading (background) */}
        <div className="absolute top-12 left-0 right-0 bottom-0 pointer-events-none flex">
          {dates.map((d, i) => (
            isWeekend(d) ? (
              <div
                key={'we-' + i}
                className="bg-muted/40 flex-shrink-0"
                style={{ width: dayWidth, minWidth: dayWidth, position: 'absolute', top: 0, bottom: 0, left: i * dayWidth }}
              />
            ) : null
          ))}
        </div>

        {/* Grid lines */}
        <div className="absolute top-12 left-0 right-0 bottom-0 pointer-events-none flex">
          {dates.map((d, i) => (
            <div
              key={'g-' + i}
              className={cn(
                'border-r flex-shrink-0',
                isMonthFirst(d) ? 'border-border' : 'border-border/40',
              )}
              style={{ width: dayWidth, minWidth: dayWidth }}
            />
          ))}
        </div>

        {/* Task rows + bars */}
        {tasks.map((task) => {
          const isDragging = dragState?.taskId === task.id && dragState.isDragging;
          const dragOffsetPx = isDragging ? dragState.deltaDays * dayWidth : 0;
          const isSaving = savingIds.has(task.id);

          let leftPx = 0;
          let widthPx = 0;
          let baselineLeftPx: number | null = null;
          let baselineWidthPx: number | null = null;
          let actualLeftPx: number | null = null;
          let actualWidthPx: number | null = null;

          if (task.start_date && task.finish_date) {
            const s = new Date(task.start_date);
            const f = new Date(task.finish_date);
            const sOff = daysBetween(minDate, s);
            const dur = Math.max(1, daysBetween(s, f) + 1);
            leftPx = sOff * dayWidth + dragOffsetPx;
            widthPx = dur * dayWidth;
          }

          if (task.baseline_start && task.baseline_finish) {
            const s = new Date(task.baseline_start);
            const f = new Date(task.baseline_finish);
            const sOff = daysBetween(minDate, s);
            const dur = Math.max(1, daysBetween(s, f) + 1);
            baselineLeftPx = sOff * dayWidth;
            baselineWidthPx = dur * dayWidth;
          }

    // Session 31: actual bar calc
    if (task.actual_start_date && task.actual_finish_date) {
      const s = new Date(task.actual_start_date);
      const f = new Date(task.actual_finish_date);
      const sOff = daysBetween(minDate, s);
      const dur = Math.max(1, daysBetween(s, f) + 1);
      actualLeftPx = sOff * dayWidth;
      actualWidthPx = dur * dayWidth;
    }

          const isCrit = !!task.is_critical && !task.is_summary;
          const show = !isCrit || showCritical || !showCritical; // no filter, always show, but color depends

          return (
            <div
              key={task.id}
              className={cn(
                'border-b relative',
                selectedId === task.id && 'bg-blue-50/30',
              )}
              style={{ height: ROW_HEIGHT }}
            >
              {(task.start_date && task.finish_date) && (
                <GanttBar
                  leftPx={leftPx}
                  widthPx={widthPx}
                  progress={task.progress_pct || 0}
                  isSummary={!!task.is_summary}
                  isCritical={isCrit}
                  isMilestone={!!task.is_milestone}
                  isSelected={selectedId === task.id}
                  isDragging={isDragging}
                  isSaving={isSaving}
                  baselineLeftPx={showBaseline ? baselineLeftPx : null}
          actualLeftPx={actualLeftPx}
          actualWidthPx={actualWidthPx}
                  baselineWidthPx={showBaseline ? baselineWidthPx : null}
                  label={task.name}
                  showLabel={zoom === 'day' || zoom === 'week'}
                  resourceSummary={task.resource_summary || null}
                  onMouseDown={(e) => onBarMouseDown(e, task)}
                  onResizeStart={onResizeStart ? (e, side) => onResizeStart(e, task, side) : undefined}
                  onContextMenu={onContextMenu ? (e) => onContextMenu(e, task) : undefined}
                  onClick={() => onSelect(task.id)}
                  onDoubleClick={onBarDoubleClick ? () => onBarDoubleClick(task) : undefined}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Dependency Arrows */}
      <GanttArrows
        tasks={tasks}
        minDate={minDate}
        dayWidth={dayWidth}
        totalWidth={totalWidth}
        totalHeight={tasks.length * ROW_HEIGHT}
      />

      {/* Today line */}
      {todayX >= 0 && todayX <= totalWidth && (
        <div
          className="absolute top-12 bottom-0 w-0.5 bg-warning z-30 pointer-events-none"
          style={{ left: todayX }}
        >
          <div className="absolute top-1 -left-7 bg-warning text-warning-foreground text-[9px] px-1 py-0.5 rounded shadow whitespace-nowrap">
            Hari Ini
          </div>
        </div>
      )}
    </div>
  );
}
