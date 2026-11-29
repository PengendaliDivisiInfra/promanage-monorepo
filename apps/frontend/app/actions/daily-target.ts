'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { revalidatePath } from 'next/cache';
import {
  generateCalendar,
  buildTaskDailyTargets,
} from '@/lib/tracking/daily-target';
import type {
  CalendarDay,
  DailyTargetMode,
  ProjectDailyConfig,
  TaskDailyInput,
  WorkDaysPattern,
} from '@/lib/tracking/daily-target-types';

const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE || 'Asia/Jakarta';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toLocalIsoDate(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

async function getAuthenticatedUserId(): Promise<string | null> {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  return user?.id ?? null;
}

export async function computeProjectDailyTargets(
  projectId: string,
  mode: DailyTargetMode = 'baseline',
) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(userId, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const supabase = createAdminClient();

    const { data: project } = await (supabase as any)
      .from('projects')
      .select('id, work_hours_per_day, efficiency_factor, work_days_pattern')
      .eq('id', projectId)
      .single();
    if (!project) return { ok: false, error: 'Project not found' };

    const config: ProjectDailyConfig = {
      projectId,
      workHoursPerDay: Number(project.work_hours_per_day) || 8,
      efficiencyFactor: Number(project.efficiency_factor) || 0.85,
      workDaysPattern: (project.work_days_pattern || 'mon-sat') as WorkDaysPattern,
    };

    const { data: tasks } = await (supabase as any)
      .from('tasks')
      .select('id, task_code, name, volume, volume_unit, start_date, finish_date, is_summary')
      .eq('project_id', projectId)
      .eq('is_summary', false)
      .not('volume', 'is', null)
      .gt('volume', 0);

    if (!tasks || tasks.length === 0) {
      revalidatePath('/tracking/daily');
      return { ok: true, tasks_processed: 0, rows_created: 0 };
    }

    const { data: calRows } = await (supabase as any)
      .from('project_calendar')
      .select('calendar_date, is_work_day, day_weight, is_holiday, is_weather_downtime, notes')
      .eq('project_id', projectId);

    const calendarOverride = new Map<string, CalendarDay>();
    for (const r of (calRows ?? []) as any[]) {
      calendarOverride.set(String(r.calendar_date), {
        date: String(r.calendar_date),
        isWorkDay: Boolean(r.is_work_day),
        dayWeight: Number(r.day_weight),
        isHoliday: Boolean(r.is_holiday),
        isWeatherDowntime: Boolean(r.is_weather_downtime),
        notes: r.notes ?? null,
      });
    }

    const { data: phRows } = await (supabase as any)
      .from('progress_history')
      .select('task_id, recorded_at, volume_actual')
      .eq('project_id', projectId)
      .not('volume_actual', 'is', null)
      .order('recorded_at', { ascending: true });

    const actualByTaskDate = new Map<string, Map<string, number>>();
    for (const p of (phRows ?? []) as any[]) {
      const iso = toLocalIsoDate(new Date(p.recorded_at));
      const m = actualByTaskDate.get(p.task_id) ?? new Map<string, number>();
      m.set(iso, Number(p.volume_actual));
      actualByTaskDate.set(p.task_id, m);
    }

    const allRows: any[] = [];
    for (const t of tasks as any[]) {
      if (!t.start_date || !t.finish_date) continue;

      let cal = generateCalendar(
        new Date(`${t.start_date}T00:00:00Z`),
        new Date(`${t.finish_date}T00:00:00Z`),
        config.workDaysPattern,
      );
      cal = cal.map((d) => calendarOverride.get(d.date) ?? d);

      const taskInput: TaskDailyInput = {
        taskId: t.id,
        taskCode: t.task_code,
        name: t.name,
        volume: Number(t.volume),
        volumeUnit: t.volume_unit,
        startDate: t.start_date,
        finishDate: t.finish_date,
        workDays: cal,
        assignments: [],
      };

      const actuals = actualByTaskDate.get(t.id) ?? new Map<string, number>();
      const rows = buildTaskDailyTargets(taskInput, config, mode, actuals);

      for (const r of rows) {
        allRows.push({
          project_id: projectId,
          task_id: r.taskId,
          target_date: r.targetDate,
          baseline_volume: r.baselineVolume,
          capacity_volume: r.capacityVolume,
          recovery_volume: r.recoveryVolume,
          target_volume: r.targetVolume,
          actual_volume: r.actualVolume,
          volume_unit: r.volumeUnit,
          source: r.source,
        });
      }
    }

    const BATCH = 500;
    for (let i = 0; i < allRows.length; i += BATCH) {
      const chunk = allRows.slice(i, i + BATCH);
      const { error } = await (supabase as any)
        .from('daily_targets')
        .upsert(chunk, { onConflict: 'task_id,target_date' });
      if (error) {
        console.error('[computeProjectDailyTargets]', error);
        return { ok: false, error: 'Gagal menyimpan target harian.' };
      }
    }

    revalidatePath('/tracking/daily');
    return {
      ok: true,
      tasks_processed: tasks.length,
      rows_created: allRows.length,
    };
  } catch (err) {
    console.error('[computeProjectDailyTargets]', err);
    return { ok: false, error: 'Terjadi kesalahan saat menghitung target harian.' };
  }
}

export async function getDailyTargetsRange(
  projectId: string,
  fromDate: string,
  toDate: string,
) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return [];

  const access = await assertProjectAccess(userId, projectId, 'viewer');
  if (!access.ok) return [];

  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('daily_targets')
    .select('id, task_id, target_date, target_volume, actual_volume, volume_unit, source, tasks(task_code, name, wbs, outline_level, is_summary)')
    .eq('project_id', projectId)
    .gte('target_date', fromDate)
    .lte('target_date', toDate)
    .order('target_date');
  return data ?? [];
}

export async function getProjectDailyConfig(projectId: string) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return null;

  const access = await assertProjectAccess(userId, projectId, 'viewer');
  if (!access.ok) return null;

  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('projects')
    .select('work_hours_per_day, efficiency_factor, work_days_pattern')
    .eq('id', projectId)
    .single();
  if (!data) return null;
  return {
    workHoursPerDay: Number(data.work_hours_per_day) || 8,
    efficiencyFactor: Number(data.efficiency_factor) || 0.85,
    workDaysPattern: (data.work_days_pattern || 'mon-sat') as WorkDaysPattern,
  };
}

export async function updateProjectDailyConfig(input: {
  projectId: string;
  workHoursPerDay: number;
  efficiencyFactor: number;
  workDaysPattern: WorkDaysPattern;
}) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Not authenticated' };

  const access = await assertProjectAccess(userId, input.projectId, 'member');
  if (!access.ok) return { ok: false, error: access.error };

  if (!Number.isFinite(input.workHoursPerDay) || input.workHoursPerDay <= 0 || input.workHoursPerDay > 24) {
    return { ok: false, error: 'Jam kerja per hari harus antara 1 - 24 jam.' };
  }
  if (!Number.isFinite(input.efficiencyFactor) || input.efficiencyFactor <= 0 || input.efficiencyFactor > 1) {
    return { ok: false, error: 'Faktor efisiensi harus antara 0.01 - 1.00.' };
  }

  const supabase = createAdminClient();
  const { error } = await (supabase as any)
    .from('projects')
    .update({
      work_hours_per_day: input.workHoursPerDay,
      efficiency_factor: input.efficiencyFactor,
      work_days_pattern: input.workDaysPattern,
    })
    .eq('id', input.projectId);
  if (error) {
    console.error('[updateProjectDailyConfig]', error);
    return { ok: false, error: 'Gagal memperbarui konfigurasi harian.' };
  }

  revalidatePath('/tracking/daily');
  return { ok: true };
}

export async function updateActualVolume(targetId: string, volumeActual: number) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Not authenticated' };

  if (!Number.isFinite(volumeActual) || volumeActual < 0) {
    return { ok: false, error: 'Volume aktual harus >= 0.' };
  }

  const supabase = createAdminClient();
  const { data: targetRow } = await (supabase as any)
    .from('daily_targets')
    .select('id, project_id')
    .eq('id', targetId)
    .maybeSingle();

  if (!targetRow) return { ok: false, error: 'Target harian tidak ditemukan.' };

  const access = await assertProjectAccess(userId, targetRow.project_id, 'member');
  if (!access.ok) return { ok: false, error: access.error };

  const { error } = await (supabase as any)
    .from('daily_targets')
    .update({ actual_volume: volumeActual })
    .eq('id', targetId);
  if (error) {
    console.error('[updateActualVolume]', error);
    return { ok: false, error: 'Gagal menyimpan volume aktual.' };
  }

  revalidatePath('/tracking/daily');
  return { ok: true };
}

export async function toggleWeatherDowntime(input: {
  projectId: string;
  date: string;
  isDowntime: boolean;
}) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Not authenticated' };

  const access = await assertProjectAccess(userId, input.projectId, 'member');
  if (!access.ok) return { ok: false, error: access.error };

  if (!ISO_DATE_RE.test(input.date)) {
    return { ok: false, error: 'Format tanggal harus YYYY-MM-DD.' };
  }

  const supabase = createAdminClient();
  const { data: existing } = await (supabase as any)
    .from('project_calendar')
    .select('id')
    .eq('project_id', input.projectId)
    .eq('calendar_date', input.date)
    .maybeSingle();

  const payload = {
    project_id: input.projectId,
    calendar_date: input.date,
    is_work_day: !input.isDowntime,
    day_weight: input.isDowntime ? 0 : 1.0,
    is_weather_downtime: input.isDowntime,
  };

  const { error } = existing?.id
    ? await (supabase as any).from('project_calendar').update(payload).eq('id', existing.id)
    : await (supabase as any).from('project_calendar').insert(payload);

  if (error) {
    console.error('[toggleWeatherDowntime]', error);
    return { ok: false, error: 'Gagal memperbarui status cuaca.' };
  }

  revalidatePath('/tracking/daily');
  return { ok: true };
}

export async function listWeatherDowntime(projectId: string, fromDate: string, toDate: string) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return [];

  const access = await assertProjectAccess(userId, projectId, 'viewer');
  if (!access.ok) return [];

  const supabase = createAdminClient();
  const { data } = await (supabase as any)
    .from('project_calendar')
    .select('calendar_date, is_weather_downtime, notes')
    .eq('project_id', projectId)
    .eq('is_weather_downtime', true)
    .gte('calendar_date', fromDate)
    .lte('calendar_date', toDate)
    .order('calendar_date');
  return (data ?? []) as Array<{ calendar_date: string; is_weather_downtime: boolean; notes: string | null }>;
}

export async function detectResourceDrop(projectId: string) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Not authenticated', alerts: [] };

  const access = await assertProjectAccess(userId, projectId, 'viewer');
  if (!access.ok) return { ok: false, error: access.error, alerts: [] };

  const supabase = createAdminClient();
  const { data: rows } = await (supabase as any)
    .from('daily_targets')
    .select('task_id, target_date, baseline_volume, capacity_volume, target_volume, tasks(task_code, name)')
    .eq('project_id', projectId)
    .gt('baseline_volume', 0)
    .gt('capacity_volume', 0)
    .order('target_date');

  type Alert = {
    taskId: string;
    taskCode: string;
    taskName: string;
    firstDate: string;
    lastDate: string;
    dropPct: number;
    baselineAvg: number;
    capacityAvg: number;
  };

  const byTask = new Map<string, { code: string; name: string; drops: Array<{ d: string; b: number; c: number }> }>();
  for (const r of (rows ?? []) as any[]) {
    const t = r.tasks;
    if (!t) continue;
    const b = Number(r.baseline_volume) || 0;
    const c = Number(r.capacity_volume) || 0;
    if (b > 0 && c < b * 0.9) {
      const key = r.task_id;
      if (!byTask.has(key)) byTask.set(key, { code: t.task_code, name: t.name, drops: [] });
      byTask.get(key)!.drops.push({ d: r.target_date, b, c });
    }
  }

  const alerts: Alert[] = [];
  for (const [taskId, info] of byTask.entries()) {
    if (info.drops.length === 0) continue;
    const bAvg = info.drops.reduce((s, x) => s + x.b, 0) / info.drops.length;
    const cAvg = info.drops.reduce((s, x) => s + x.c, 0) / info.drops.length;
    alerts.push({
      taskId,
      taskCode: info.code,
      taskName: info.name,
      firstDate: info.drops[0].d,
      lastDate: info.drops[info.drops.length - 1].d,
      dropPct: bAvg > 0 ? ((bAvg - cAvg) / bAvg) * 100 : 0,
      baselineAvg: bAvg,
      capacityAvg: cAvg,
    });
  }

  return { ok: true, alerts };
}