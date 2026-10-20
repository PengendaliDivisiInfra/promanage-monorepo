'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProject } from '@/lib/supabase/project';
import { assertProjectAccess } from '@/lib/auth/project-access';
import type { LookaheadTask, ReadinessState } from '@/lib/lookahead/types';
import { EMPTY_READINESS } from '@/lib/lookahead/types';

function normalizeReadiness(v: any): ReadinessState {
  if (!v || typeof v !== 'object') return { ...EMPTY_READINESS };
  return {
    material: !!v.material,
    alat: !!v.alat,
    tenaga: !!v.tenaga,
  };
}

export async function getLookaheadTasks(daysAhead = 7): Promise<LookaheadTask[]> {
  const project = await getCurrentProject();
  if (!project) return [];

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const access = await assertProjectAccess(user.id, project.id, 'member');
  if (!access.ok) return [];

  const admin = createAdminClient();

  const today = new Date();
  const horizon = new Date();
  horizon.setUTCDate(today.getUTCDate() + daysAhead);
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  const { data, error } = await admin
    .from('tasks')
    .select('id, wbs, name, start_date, finish_date, duration_days, progress_pct, assignee, is_critical, readiness')
    .eq('project_id', project.id)
    .gte('start_date', iso(today))
    .lte('start_date', iso(horizon))
    .order('start_date', { ascending: true });

  if (error || !data) return [];

  return (data as any[]).map(row => ({
    id: row.id as string,
    wbs: (row.wbs ?? '') as string,
    name: (row.name ?? '') as string,
    start_date: (row.start_date ?? '') as string,
    finish_date: (row.finish_date ?? '') as string,
    duration: (row.duration_days ?? 0) as number,
    progress_pct: (row.progress_pct ?? 0) as number,
    assignee: (row.assignee ?? null) as string | null,
    is_critical: !!row.is_critical,
    readiness: normalizeReadiness(row.readiness),
  }));
}

export async function updateTaskReadiness(
  taskId: string,
  readiness: ReadinessState
): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: task, error: fetchErr } = await admin
      .from('tasks')
      .select('project_id')
      .eq('id', taskId)
      .maybeSingle();

    if (fetchErr || !task) return { ok: false, error: 'Task tidak ditemukan' };

    const access = await assertProjectAccess(user.id, (task as any).project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const { error } = await admin
      .from('tasks')
      .update({ readiness } as any)
      .eq('id', taskId);

    if (error) return { ok: false, error: error.message };
    revalidatePath('/lookahead');
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'Unknown error' };
  }
}