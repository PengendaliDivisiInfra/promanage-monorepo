import type { Task } from '@/lib/supabase/tasks';

/**
 * Return only visible tasks berdasarkan collapsed state.
 * Algoritma:
 *   - Iterate tasks (sorted by WBS)
 *   - Kalau ada parent yang collapsed, skip semua children (outline_level > parent level)
 *   - Reset "hide below" saat ketemu task dengan level ≤ parent level
 */
export function getVisibleTasks(
  tasks: Task[],
  collapsedIds: Set<string>
): Task[] {
  const result: Task[] = [];
  let hideBelowLevel = -1;

  for (const task of tasks) {
    const lvl = Number(task.outline_level) || 1;

    // Kalau task di bawah level yang di-hide, skip
    if (hideBelowLevel >= 0 && lvl > hideBelowLevel) {
      continue;
    }

    // Reset hide
    hideBelowLevel = -1;

    // Add task ke result
    result.push(task);

    // Kalau summary dan collapsed → hide children
    if (task.is_summary && collapsedIds.has(task.id)) {
      hideBelowLevel = lvl;
    }
  }

  return result;
}

/**
 * Count descendants dari sebuah summary task.
 */
export function countDescendants(tasks: Task[], parent: Task): number {
  const parentIdx = tasks.indexOf(parent);
  if (parentIdx < 0) return 0;

  const parentLevel = Number(parent.outline_level) || 1;
  let count = 0;

  for (let i = parentIdx + 1; i < tasks.length; i++) {
    const lvl = Number(tasks[i].outline_level) || 1;
    if (lvl <= parentLevel) break;
    count++;
  }

  return count;
}

/**
 * Cek apakah task punya children (task berikutnya level lebih tinggi).
 */
export function hasChildren(tasks: Task[], task: Task): boolean {
  const idx = tasks.indexOf(task);
  if (idx < 0 || idx === tasks.length - 1) return false;

  const lvl = Number(task.outline_level) || 1;
  const nextLvl = Number(tasks[idx + 1].outline_level) || 1;
  return nextLvl > lvl;
}