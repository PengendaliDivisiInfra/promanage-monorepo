'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { calculateCPM } from '@/lib/cpm/scheduler';
import type { CPMInputTask } from '@/lib/cpm/types';

export async function recalculateSchedule(projectId: string) {
  const supabase = createAdminClient();
  
  // 1. Fetch tasks
  const { data: tasks, error: fetchError } = await supabase
    .from('tasks')
    .select('id, task_code, duration_days, dependencies, constraint_type, constraint_date')
    .eq('project_id', projectId);

  if (fetchError || !tasks) {
    return { ok: false, error: fetchError?.message || 'Failed to fetch tasks' };
  }

  // 2. Fetch project start date
  const { data: project } = await supabase
    .from('projects')
    .select('start_date')
    .eq('id', projectId)
    .single();

  const projectStart = project?.start_date || new Date().toISOString().split('T')[0];

  // 3. Run CPM (Konversi null ke undefined agar sesuai dengan TypeScript)
  const inputTasks: CPMInputTask[] = tasks.map(t => ({
    id: t.id,
    task_code: t.task_code,
    duration_days: t.duration_days || 0,
    dependencies: t.dependencies || [],
    constraint_type: t.constraint_type || undefined,
    constraint_date: t.constraint_date || undefined,
  }));

  const result = calculateCPM(inputTasks, projectStart);
  
  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  // 4. Update tasks with CPM results
  const BATCH_SIZE = 100;
  for (let i = 0; i < result.tasks.length; i += BATCH_SIZE) {
    const batch = result.tasks.slice(i, i + BATCH_SIZE);
    
    for (const task of batch) {
      await supabase
        .from('tasks')
        .update({
          early_start: task.early_start,
          early_finish: task.early_finish,
          late_start: task.late_start,
          late_finish: task.late_finish,
          total_slack: task.total_slack,
          free_slack: task.free_slack,
          is_critical: task.is_critical,
        })
        .eq('id', task.id);
    }
  }

  revalidatePath('/tasks');
  revalidatePath('/gantt');
  
  return { 
    ok: true, 
    project_duration: result.project_duration,
    critical_path_count: result.critical_path.length 
  };
}