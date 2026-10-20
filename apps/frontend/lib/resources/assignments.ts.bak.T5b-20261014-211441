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

  // Base query — KEEP AS ORIGINAL (no hsd_id to avoid PostgREST regression)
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

  // SAFE harsat override lookup (isolated try/catch — tidak crash kalau gagal)
  const harsatMap: Record<string, number> = {};
  try {
    const { data: task } = await (admin.from('tasks') as any)
      .select('ahsp_id').eq('id', taskId).maybeSingle();
    if (task?.ahsp_id) {
      const { data: comps } = await (admin.from('ahsp_components') as any)
        .select('hsd_id, harsat_override')
        .eq('ahsp_id', task.ahsp_id);
      (comps || []).forEach((c: any) => {
        if (c.harsat_override != null && Number(c.harsat_override) > 0) {
          harsatMap[c.hsd_id] = Number(c.harsat_override);
        }
      });
    }
  } catch (e) {
    console.warn('[getTaskAssignments] harsat lookup skipped:', e);
  }

  return data.map((a: any) => {
    const r = a.resource || {};
    const units = Number(a.units) || 0;
    // PRIORITY: harsat_override > resource.std_rate
    const harsat = r.hsd_id ? harsatMap[r.hsd_id] : null;
    const rate = (harsat != null && harsat > 0) ? harsat : (Number(r.std_rate) || 0);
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
        has_harsat_override: harsat != null && harsat > 0,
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