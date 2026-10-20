'use client';

import { useMemo } from 'react';
import type { GanttTask } from '@/lib/gantt/types';
import { ROW_HEIGHT } from '@/lib/gantt/types';
import { parseDependency, computeArrowPath } from '@/lib/gantt/dependency-utils';
import { daysBetween } from '@/lib/gantt/date-utils';

type Props = {
  tasks: GanttTask[];
  minDate: Date;
  dayWidth: number;
  totalWidth: number;
  totalHeight: number;
};

export function GanttArrows({ tasks, minDate, dayWidth, totalWidth, totalHeight }: Props) {
  const taskMap = useMemo(() => {
    const m = new Map<string, { idx: number; task: GanttTask }>();
    tasks.forEach((t, idx) => m.set(t.task_code, { idx, task: t }));
    return m;
  }, [tasks]);

  const arrows = useMemo(() => {
    const list: Array<{ key: string; path: string; color: string; isCritical: boolean }> = [];

    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (!t.dependencies || t.dependencies.length === 0) continue;
      if (!t.start_date || !t.finish_date) continue;

      const tY = i * ROW_HEIGHT + ROW_HEIGHT / 2;
      const tStartX = daysBetween(minDate, new Date(t.start_date)) * dayWidth;
      const tEndX = daysBetween(minDate, new Date(t.finish_date)) * dayWidth + dayWidth;

      for (const dep of t.dependencies) {
        const parsed = parseDependency(String(dep));
        const ref = taskMap.get(parsed.taskCode);
        if (!ref) continue;
        if (!ref.task.start_date || !ref.task.finish_date) continue;

        const dY = ref.idx * ROW_HEIGHT + ROW_HEIGHT / 2;
        const dStartX = daysBetween(minDate, new Date(ref.task.start_date)) * dayWidth;
        const dEndX = daysBetween(minDate, new Date(ref.task.finish_date)) * dayWidth + dayWidth;

        const { path, color } = computeArrowPath(
          { startX: dStartX, endX: dEndX, y: dY },
          { startX: tStartX, endX: tEndX, y: tY },
          parsed.type,
          !!ref.task.is_critical,
          !!t.is_critical,
        );

        list.push({
          key: `${parsed.taskCode}-${t.id}-${parsed.type}`,
          path,
          color,
          isCritical: !!t.is_critical && !!ref.task.is_critical,
        });
      }
    }
    return list;
  }, [tasks, taskMap, minDate, dayWidth]);

  return (
    <svg
      className="absolute top-12 left-0 pointer-events-none z-15"
      width={totalWidth}
      height={totalHeight}
      style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible', pointerEvents: 'none' }}
    >
      <defs>
        {['#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#dc2626'].map((c) => (
          <marker
            key={c}
            id={`arrow-${c.replace('#', '')}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={c} />
          </marker>
        ))}
      </defs>
      {arrows.map((a) => (
        <path
          key={a.key}
          d={a.path}
          stroke={a.isCritical ? '#FF3B30' : a.color}
          strokeWidth={a.isCritical ? 2.5 : 1.2}
          strokeDasharray={a.color === '#dc2626' ? undefined : '3 2'}
          fill="none"
          markerEnd={`url(#arrow-${a.color.replace('#', '')})`}
          data-critical={a.isCritical ? 'true' : undefined}
        />
      ))}
    </svg>
  );
}