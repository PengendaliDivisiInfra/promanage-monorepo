'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { parseDependency } from '@/lib/gantt/dependency-utils';

export type AutoScheduleChange = {
  id: string;
  task_code: string;
  old_start: string;
  new_start: string;
  old_finish: string;
  new_finish: string;
};

export type AutoScheduleResult = {
  ok: boolean;
  changed: AutoScheduleChange[];
  errors: string[];
  cycleDetected: boolean;
};

function addDays(iso: string, n: number): string {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * PM_GANTT_AUTOSCHEDULE_V1
 * Propagate FS + SS dependencies untuk semua task di project.
 * - FS: successor.start = predecessor.finish + 1
 * - SS: successor.start = predecessor.start
 * - Skip summary & milestone
 * - Detect cyclic dependency
 * - Return diff (changes) untuk toast feedback
 */
export async function autoScheduleProject(projectId: string): Promise<AutoScheduleResult> {
  if (!projectId) {
    return { ok: false, changed: [], errors: ['Project ID kosong'], cycleDetected: false };
  }

  const supabase = createAdminClient();
  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('id, task_code, start_date, finish_date, duration_days, dependencies, is_summary, is_milestone')
    .eq('project_id', projectId)
    .order('task_code');

  if (error || !tasks) {
    return { ok: false, changed: [], errors: [error?.message || 'Fetch error'], cycleDetected: false };
  }

  // Map task_code -> task (mutable clone)
  const byCode = new Map<string, any>();
  tasks.forEach((t: any) => byCode.set(t.task_code, { ...t }));

  // Topological sort dengan cycle detection
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: any[] = [];
  const errors: string[] = [];
  let cycleDetected = false;

  function visit(code: string): boolean {
    if (visited.has(code)) return true;
    if (visiting.has(code)) {
      cycleDetected = true;
      errors.push(`Cyclic dependency terdeteksi di: ${code}`);
      return false;
    }
    const task = byCode.get(code);
    if (!task) return true;

    visiting.add(code);
    const deps: string[] = Array.isArray(task.dependencies) ? task.dependencies : [];
    for (const dep of deps) {
      const parsed = parseDependency(String(dep));
      if (parsed.type === 'FS' || parsed.type === 'SS') {
        if (!visit(parsed.taskCode)) return false;
      }
    }
    visiting.delete(code);
    visited.add(code);
    ordered.push(task);
    return true;
  }

  for (const t of tasks as any[]) {
    if (!visit(t.task_code)) break;
  }

  if (cycleDetected) {
    return { ok: false, changed: [], errors, cycleDetected: true };
  }

  // Propagate dates
  const changes: AutoScheduleChange[] = [];

  for (const task of ordered) {
    if (task.is_summary || task.is_milestone) continue;
    const deps: string[] = Array.isArray(task.dependencies) ? task.dependencies : [];
    if (deps.length === 0) continue;
    if (!task.start_date) continue;

    const duration = Number(task.duration_days) || 1;

    let candidateStart: string | null = null;

    for (const dep of deps) {
      const parsed = parseDependency(String(dep));
      const pred = byCode.get(parsed.taskCode);
      if (!pred) continue;

      if (parsed.type === 'FS') {
        if (!pred.finish_date) continue;
        const c = addDays(pred.finish_date, 1);
        if (!candidateStart || c > candidateStart) candidateStart = c;
      } else if (parsed.type === 'SS') {
        if (!pred.start_date) continue;
        const c = pred.start_date.slice(0, 10);
        if (!candidateStart || c > candidateStart) candidateStart = c;
      }
    }

    if (!candidateStart) continue;
    if (candidateStart === task.start_date.slice(0, 10)) continue;

    const newFinish = addDays(candidateStart, duration - 1);

    changes.push({
      id: task.id,
      task_code: task.task_code,
      old_start: task.start_date.slice(0, 10),
      new_start: candidateStart,
      old_finish: task.finish_date ? task.finish_date.slice(0, 10) : candidateStart,
      new_finish: newFinish,
    });

    // Mutate map agar downstream deps lihat tanggal baru
    task.start_date = candidateStart;
    task.finish_date = newFinish;
  }

  if (changes.length === 0) {
    return { ok: true, changed: [], errors, cycleDetected: false };
  }

  // Batch update
  const updateErrors: string[] = [];
  for (const ch of changes) {
    const { error: upErr } = await supabase
      .from('tasks')
      .update({ start_date: ch.new_start, finish_date: ch.new_finish })
      .eq('id', ch.id);
    if (upErr) updateErrors.push(`${ch.task_code}: ${upErr.message}`);
  }

  revalidatePath('/gantt');
  revalidatePath('/tasks');
  revalidatePath('/dashboard');

  return {
    ok: updateErrors.length === 0,
    changed: changes,
    errors: [...errors, ...updateErrors],
    cycleDetected: false,
  };
}