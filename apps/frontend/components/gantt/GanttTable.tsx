'use client';

import { ChevronRight, ChevronDown, Folder, Diamond, Flag } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GanttTask } from '@/lib/gantt/types';
import { ROW_HEIGHT, TABLE_WIDTH } from '@/lib/gantt/types';

type Props = {
  tasks: GanttTask[];
  allTasks: GanttTask[];
  collapsedIds: Set<string>;
  onToggleCollapse: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  scrollTop: number;
  showResources: boolean;
};

function fmtDate(d: string | null): string {
  if (!d) return '-';
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number);
  if (!y || !m || !day) return '-';
  const dt = new Date(y, m - 1, day);
  return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: '2-digit' });
}

function getDisplayDuration(task: GanttTask, allTasks: GanttTask[]): number {
  if (!task.is_summary) return task.duration_days || 0;
  if (task.start_date && task.finish_date) {
    const [sy, sm, sd] = String(task.start_date).slice(0, 10).split('-').map(Number);
    const [fy, fm, fd] = String(task.finish_date).slice(0, 10).split('-').map(Number);
    const s = Date.UTC(sy, sm - 1, sd);
    const f = Date.UTC(fy, fm - 1, fd);
    return Math.max(1, Math.round((f - s) / 86400000) + 1);
  }
  return task.duration_days || 0;
}

export function GanttTable({
  tasks, allTasks, collapsedIds, onToggleCollapse, selectedId, onSelect,
  scrollTop, showResources,
}: Props) {
  return (
    <div
      className="border-r bg-white relative"
      style={{ width: TABLE_WIDTH, minWidth: TABLE_WIDTH }}
    >
      {/* Header */}
      <div
        className="sticky top-0 z-30 bg-gray-100 border-b flex items-center text-[11px] font-semibold text-gray-700"
        style={{ height: 48 }}
      >
        <div className="px-1 border-r" style={{ width: 28 }} />
        <div className="px-2 border-r" style={{ width: 60 }}>WBS</div>
        <div className="px-2 border-r flex-1">Nama Task</div>
        <div className="px-2 border-r text-right" style={{ width: 40 }}>DUR</div>
        <div className="px-2 border-r" style={{ width: 76 }}>Start</div>
        <div className="px-2 border-r" style={{ width: 76 }}>Finish</div>
        <div className="px-2 border-r text-center" style={{ width: 40 }}>%</div>
        {showResources && <div className="px-2" style={{ width: 100 }}>Resource</div>}
      </div>

      {/* Rows container with sticky offset */}
      <div>
        {tasks.map((task) => {
          const isSel = selectedId === task.id;
          const isSum = task.is_summary;
          const isCrit = task.is_critical && !isSum;
          const indent = ((task.outline_level || 1) - 1) * 12;
          const hasKids = isSum && allTasks.some(
            (t) => (t.wbs || '').startsWith((task.wbs || '') + '.'),
          );
          const isCollapsed = collapsedIds.has(task.id);

          return (
            <div
              key={task.id}
              onClick={() => onSelect(task.id)}
              className={cn(
                'flex items-center text-[11px] border-b cursor-pointer transition-colors', 'hover:bg-accent/40',
                isSum && 'bg-muted/40 font-semibold', !isSum && 'even:bg-muted/20',
                isCrit && !isSum && 'text-red-700',
                isSel && 'bg-primary/10 border-l-2 border-l-primary',
              )}
              style={{ height: ROW_HEIGHT }}
            >
              {/* Chevron */}
              <div className="flex items-center justify-center" style={{ width: 28 }}>
                {hasKids ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onToggleCollapse(task.id); }}
                    className="p-0.5 rounded hover:bg-gray-200"
                  >
                    {isCollapsed
                      ? <ChevronRight className="h-3 w-3" />
                      : <ChevronDown className="h-3 w-3" />}
                  </button>
                ) : null}
              </div>

              {/* WBS */}
              <div className="px-2 font-mono text-[10px] text-gray-500 truncate" style={{ width: 60 }}>
                {task.wbs || task.task_code}
              </div>

              {/* Name */}
              <div
                className="px-2 flex items-center gap-1 truncate min-w-0"
                style={{ paddingLeft: indent + 8, flex: 1 }}
                title={task.name}
              >
                {isSum && <Folder className="h-3 w-3 text-blue-600 shrink-0" />}
                {task.is_milestone && <Diamond className="h-3 w-3 text-purple-600 shrink-0" />}
                {isCrit && !isSum && <Flag className="h-3 w-3 text-red-500 shrink-0" />}
                <span className="truncate">{task.name}</span>
              </div>

              {/* Duration */}
              <div className="px-2 text-right font-mono" style={{ width: 40 }}>
                {getDisplayDuration(task, allTasks)}d
              </div>

              {/* Start */}
              <div className="px-2 font-mono text-[10px]" style={{ width: 76 }}>
                {fmtDate(task.start_date)}
              </div>

              {/* Finish */}
              <div className="px-2 font-mono text-[10px]" style={{ width: 76 }}>
                {fmtDate(task.finish_date)}
              </div>

              {/* Progress */}
              <div className="px-2 text-center font-mono" style={{ width: 40 }}>
                {task.progress_pct || 0}%
              </div>

              {/* Resources */}
              {showResources && (
                <div className="px-2 truncate text-[10px] text-gray-600" style={{ width: 100 }}>
                  {task.resource_summary || '-'}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
