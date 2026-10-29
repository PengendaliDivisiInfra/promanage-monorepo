'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

function revalidateAllAffectedPaths() {
  revalidateAllAffectedPaths();
  revalidatePath('/dashboard');
  revalidatePath('/tasks');
  revalidatePath('/gantt');
  revalidatePath('/evm');
  revalidatePath('/reports/ipmr');
  revalidatePath('/scurve');
}

export async function recordProgress(input: {
  taskId: string;
  progressPct: number;
  volumeActual?: number;
  notes?: string;
}) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const { data: task, error: tErr } = await (supabase as any)
    .from('tasks')
    .select('id, project_id, progress_pct, volume')
    .eq('id', input.taskId)
    .single();
  if (tErr || !task) return { ok: false, error: 'Task not found' };

  const { error: hErr } = await (supabase as any)
    .from('progress_history')
    .insert({
      task_id: input.taskId,
      project_id: task.project_id,
      progress_pct: input.progressPct,
      volume_actual: input.volumeActual ?? null,
      volume_target: task.volume ?? null,
      recorded_by: user.id,
      notes: input.notes ?? null,
      source: 'manual',
    });
  if (hErr) return { ok: false, error: hErr.message };

  const { error: uErr } = await (supabase as any)
    .from('tasks')
    .update({ progress_pct: input.progressPct })
    .eq('id', input.taskId);
  if (uErr) return { ok: false, error: uErr.message };

  // ===== Sync ke daily_targets (kalau ada) =====
  // Logika: kalau volume_actual diisi, cari daily_targets untuk task ini
  // pada tanggal hari ini. Kalau ketemu, update actual_volume.
  if (input.volumeActual !== undefined && input.volumeActual !== null) {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const todayIso = y + '-' + m + '-' + d;

    const { data: match } = await (supabase as any)
      .from('daily_targets')
      .select('id')
      .eq('task_id', input.taskId)
      .eq('target_date', todayIso)
      .maybeSingle();

    if (match?.id) {
      await (supabase as any)
        .from('daily_targets')
        .update({ actual_volume: input.volumeActual })
        .eq('id', match.id);
    }
  }

  revalidateAllAffectedPaths();
  return { ok: true };
}

export async function getProgressHistory(taskId: string) {
  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('progress_history')
    .select('*')
    .eq('task_id', taskId)
    .order('recorded_at', { ascending: true });
  return data ?? [];
}

export async function getProjectProgressHistory(projectId: string) {
  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('progress_history')
    .select('*')
    .eq('project_id', projectId)
    .order('recorded_at', { ascending: true });
  return data ?? [];
}
