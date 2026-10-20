import { createAdminClient } from '@/lib/supabase/admin';

export interface TaskAssignment {
  id: string;
  task_id: string;
  resource_id: string;
  units: number;
  work_hours: number;
  effort_driven: boolean;
  over_allocated: boolean;
  notes: string | null;
  source: string;
  override_coefficient: number | null;
  resource: {
    id: string;
    code: string | null;
    name: string;
    category: string | null;
    unit: string | null;
    std_rate: number;
    source: string;
  };
  total_cost: number;
}

export type CostMode = 'plan' | 'actual';

export async function getTaskAssignments(
  taskId: string,
  mode: CostMode = 'plan',
): Promise<TaskAssignment[]> {
  const admin = createAdminClient();

  const { data, error } = await (admin.from('assignments') as any)
    .select(`
      id, task_id, resource_id, units, work_hours, effort_driven, over_allocated,
      notes, source, override_coefficient,
      resource:resources (id, code, name, category, unit, std_rate, source, hsd_id)
    `)
    .eq('task_id', taskId);

  if (error) {
    console.error('[getTaskAssignments] query error:', error);
    return [];
  }
  if (!data || data.length === 0) return [];

  let taskAhspId: string | null = null;
  let projectId: string | null = null;
  try {
    const { data: task } = await (admin.from('tasks') as any)
      .select('ahsp_id, project_id').eq('id', taskId).maybeSingle();
    taskAhspId = task?.ahsp_id || null;
    projectId = task?.project_id || null;
  } catch (e) {
    console.warn('[getTaskAssignments] task lookup skipped:', e);
  }

  const harsatMap: Record<string, number> = {};
  if (taskAhspId) {
    try {
      const { data: comps } = await (admin.from('ahsp_components') as any)
        .select('hsd_id, harsat_override')
        .eq('ahsp_id', taskAhspId);
      (comps || []).forEach((c: any) => {
        if (c.harsat_override != null && Number(c.harsat_override) > 0) {
          harsatMap[c.hsd_id] = Number(c.harsat_override);
        }
      });
    } catch (e) {
      console.warn('[getTaskAssignments] harsat lookup skipped:', e);
    }
  }

  const hsdIds = Array.from(new Set(data.map((a: any) => a.resource?.hsd_id).filter(Boolean)));
  const hsdMap: Record<string, { base: number | null; actual: number | null }> = {};
  if (hsdIds.length > 0) {
    try {
      const { data: hsdData } = await (admin.from('master_hsd') as any)
        .select('id, base_price, actual_price')
        .in('id', hsdIds);
      (hsdData || []).forEach((h: any) => {
        hsdMap[h.id] = {
          base: h.base_price != null ? Number(h.base_price) : null,
          actual: h.actual_price != null ? Number(h.actual_price) : null,
        };
      });
    } catch (e) {
      console.warn('[getTaskAssignments] hsd price lookup skipped:', e);
    }
  }

  const ovrMap: Record<string, { base: number | null; actual: number | null }> = {};
  if (projectId) {
    try {
      const { data: ovrs } = await (admin.from('project_hsd_overrides') as any)
        .select('hsd_id, override_base_price, override_actual_price')
        .eq('project_id', projectId);
      (ovrs || []).forEach((o: any) => {
        ovrMap[o.hsd_id] = {
          base: o.override_base_price != null ? Number(o.override_base_price) : null,
          actual: o.override_actual_price != null ? Number(o.override_actual_price) : null,
        };
      });
    } catch (e) {
      console.warn('[getTaskAssignments] overrides lookup skipped:', e);
    }
  }

  return data.map((a: any) => {
    const r = a.resource || {};
    const units = Number(a.units) || 0;
    const hsdId = r.hsd_id || null;
    const harsat = hsdId ? harsatMap[hsdId] : null;
    const hsd = hsdId ? hsdMap[hsdId] : null;
    const ovr = hsdId ? ovrMap[hsdId] : null;
    const stdRate = Number(r.std_rate) || 0;
    const baseHsd = (hsd?.base != null && hsd.base > 0) ? hsd.base : null;
    const actualHsd = (hsd?.actual != null && hsd.actual > 0) ? hsd.actual : null;

    let rate: number;
    if (harsat != null && harsat > 0) {
      rate = harsat;
    } else if (mode === 'plan') {
      rate =
        (ovr?.base != null && ovr.base > 0) ? ovr.base :
        baseHsd != null ? baseHsd :
        stdRate;
    } else {
      rate =
        (ovr?.actual != null && ovr.actual > 0) ? ovr.actual :
        actualHsd != null ? actualHsd :
        baseHsd != null ? baseHsd :
        stdRate;
    }

    return {
      id: a.id,
      task_id: a.task_id,
      resource_id: a.resource_id,
      units,
      work_hours: Number(a.work_hours) || 0,
      effort_driven: !!a.effort_driven,
      over_allocated: !!a.over_allocated,
      notes: a.notes,
      source: a.source || 'ahsp_auto',
      override_coefficient: a.override_coefficient,
      resource: {
        id: r.id,
        code: r.code,
        name: r.name,
        category: r.category,
        unit: r.unit,
        std_rate: rate,
        source: r.source,
      },
      total_cost: units * rate,
    };
  });
}

export async function getTaskCostSummary(
  taskId: string,
  mode: CostMode = 'plan',
) {
  const assignments = await getTaskAssignments(taskId, mode);
  const summary = {
    total: 0,
    by_category: { Upah: 0, Bahan: 0, Alat: 0 } as Record<string, number>,
    count: assignments.length,
    auto_count: assignments.filter((a) => a.source === 'ahsp_auto').length,
    manual_count: assignments.filter((a) => a.source === 'manual').length,
  };
  for (const a of assignments) {
    summary.total += a.total_cost;
    const cat = a.resource.category || 'Bahan';
    if (!summary.by_category[cat]) summary.by_category[cat] = 0;
    summary.by_category[cat] += a.total_cost;
  }
  return summary;
}