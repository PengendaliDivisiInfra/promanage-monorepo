import type { GanttTask } from './types';

// Return tasks yang visible (respect collapsed state)
export function getVisibleTasks(
  tasks: GanttTask[],
  collapsedIds: Set<string>,
): GanttTask[] {
  const result: GanttTask[] = [];
  const hiddenPrefixes: string[] = [];

  for (const t of tasks) {
    const wbs = t.wbs || '';
    // Skip kalau ada prefix parent yang collapsed
    if (hiddenPrefixes.some((p) => wbs.startsWith(p + '.'))) continue;
    result.push(t);
    if (t.is_summary && collapsedIds.has(t.id)) {
      hiddenPrefixes.push(wbs);
    }
  }
  return result;
}

export function hasChildren(task: GanttTask, tasks: GanttTask[]): boolean {
  if (!task.is_summary) return false;
  const prefix = (task.wbs || '') + '.';
  return tasks.some((t) => (t.wbs || '').startsWith(prefix));
}