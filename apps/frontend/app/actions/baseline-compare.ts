'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProject } from '@/lib/supabase/project';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { compareTasks, summarize, extractTasks } from '@/lib/baseline/compare';
import type {
  BaselineSnapshot,
  BaselineSlot,
  BaselineVarianceRow,
  BaselineSummary,
} from '@/lib/baseline/types';

export async function listBaselineSlots(): Promise<BaselineSlot[]> {
  const project = await getCurrentProject();
  if (!project) return [];

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const access = await assertProjectAccess(user.id, project.id, 'member');
  if (!access.ok) return [];

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('baseline_slots')
    .select('id, project_id, slot, name, description, is_active, snapshot_data, created_at, created_by')
    .eq('project_id', project.id)
    .order('slot', { ascending: true });

  if (error || !data) return [];
  return data as BaselineSlot[];
}

export async function compareBaselineWithCurrent(
  slot: number
): Promise<{ rows: BaselineVarianceRow[]; summary: BaselineSummary } | null> {
  const project = await getCurrentProject();
  if (!project) return null;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const access = await assertProjectAccess(user.id, project.id, 'member');
  if (!access.ok) return null;

  const admin = createAdminClient();

  const { data: slotRow, error: slotErr } = await admin
    .from('baseline_slots')
    .select('snapshot_data')
    .eq('project_id', project.id)
    .eq('slot', slot)
    .maybeSingle();

  if (slotErr || !slotRow) return null;

  const snapshot = extractTasks((slotRow as any).snapshot_data);

  const { data: tasks, error: taskErr } = await admin
    .from('tasks')
    .select('id, wbs, name, start_date, finish_date, progress_pct')
    .eq('project_id', project.id);

  if (taskErr || !tasks) return null;

  const currentLite = (tasks as any[]).map(t => ({
    id: t.id as string,
    wbs: (t.wbs ?? '') as string,
    name: (t.name ?? '') as string,
    start_date: (t.start_date ?? null) as string | null,
    finish_date: (t.finish_date ?? null) as string | null,
    progress_pct: (t.progress_pct ?? 0) as number,
  }));

  const rows = compareTasks(snapshot, currentLite);
  const summary = summarize(rows);
  return { rows, summary };
}

export async function diffBaselineSlots(
  slotA: number,
  slotB: number
): Promise<BaselineVarianceRow[] | null> {
  const project = await getCurrentProject();
  if (!project) return null;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const access = await assertProjectAccess(user.id, project.id, 'member');
  if (!access.ok) return null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('baseline_slots')
    .select('slot, snapshot_data')
    .eq('project_id', project.id)
    .in('slot', [slotA, slotB]);

  if (error || !data || data.length < 2) return null;

  const a = (data as any[]).find(d => d.slot === slotA);
  const b = (data as any[]).find(d => d.slot === slotB);
  if (!a || !b) return null;

  const snapA = extractTasks(a.snapshot_data);
  const snapB = extractTasks(b.snapshot_data);

  const currentLite = snapB.map(s => ({
    id: s.id,
    wbs: s.wbs,
    name: s.name,
    start_date: s.start_date,
    finish_date: s.finish_date,
    progress_pct: s.progress_pct,
  }));

  return compareTasks(snapA, currentLite);
}