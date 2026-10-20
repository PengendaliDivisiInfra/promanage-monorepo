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
  // Joined
  resource: {
    id: string;
    code: string | null;
    name: string;
    category: string | null;
    unit: string | null;
    std_rate: number;
    source: string;
  };
  // Computed
  total_cost: number;
}

// ============================================================
// LIST assignments per task (dengan resource + cost)
// ============================================================
export async function getTaskAssignments(taskId: string): Promise<TaskAssignment[]> {
  const admin = createAdminClient();

  const { data } = await (admin.from('assignments') as any)
    .select(`
      id, task_id, resource_id, units, work_hours, effort_driven, over_allocated,
      notes, source, override_coefficient,
      resource:resources (id, code, name, category, unit, std_rate, source)
    `)
    .eq('task_id', taskId);

  if (!data) return [];

  return data.map((a: any) => {
    const r = a.resource || {};
    const units = Number(a.units) || 0;
    const rate = Number(r.std_rate) || 0;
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

// ============================================================
// COST ROLLUP per task
// ============================================================
export async function getTaskCostSummary(taskId: string) {
  const assignments = await getTaskAssignments(taskId);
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