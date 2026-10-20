import { createClient } from './server';

// Fase 7: extend Task dengan field AHSP + Volume + enriched fields dari JOIN
export interface Task {
  id: string;
  project_id: string;
  parent_task_id: string | null;
  task_code: string;
  wbs: string | null;
  outline_level: number | null;
  name: string;
  duration_days: number | null;
  start_date: string | null;
  finish_date: string | null;
  manual_start: string | null;
  manual_finish: string | null;
  schedule_mode: string | null;
  constraint_type: string | null;
  constraint_date: string | null;
  progress_pct: number | null;
  physical_progress_pct: number | null;
  is_summary: boolean | null;
  is_milestone: boolean | null;
  is_critical: boolean | null;
  slack_days: number | null;
  es_days: number | null;
  ef_days: number | null;
  ls_days: number | null;
  lf_days: number | null;
  priority: string | null;
  tags: string[] | null;
  assignee: string | null;
  notes: string | null;
  wbs_description: string | null;
  cost: number | null;
  actual_cost: number | null;
  baseline_start: string | null;
  baseline_finish: string | null;
  baseline_cost: number | null;
  is_active: boolean | null;
  deadline: string | null;
  created_at: string | null;
  updated_at: string | null;
  early_start: number | null;
  early_finish: number | null;
  late_start: number | null;
  late_finish: number | null;
  total_slack: number | null;
  free_slack: number | null;
  dependencies: any | null;
  // Fase 7 — AHSP + Volume
  ahsp_id: string | null;
  volume: number | null;
  volume_unit: string | null;
  unit_converted: any | null;
  resource_exploded_at: string | null;
  // Enriched dari JOIN master_ahsp
  ahsp_code?: string | null;
  ahsp_description?: string | null;
  ahsp_unit?: string | null;
  // Enriched dari assignments (Fase C.2)
  total_cost?: number;
  total_actual_cost?: number;
  cost_breakdown?: { upah: number; bahan: number; alat: number };
  has_children?: boolean;
  is_effective_summary?: boolean;
}

export async function getTasksByProject(projectId: string): Promise<Task[]> {
  const supabase: any = await createClient();

  // 1. Fetch tasks
  const { data: tasksData, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('project_id', projectId)
    .order('wbs', { ascending: true })
    .order('task_code', { ascending: true });

  if (error || !tasksData) {
    console.error('[getTasksByProject]', error?.message);
    return [];
  }

  const tasks = tasksData as Task[];
  if (tasks.length === 0) return tasks;

  // 2. Fetch master_ahsp
  const ahspIds = Array.from(new Set(tasks.map((t: any) => t.ahsp_id).filter(Boolean)));
  const ahspMap: Record<string, any> = {};
  if (ahspIds.length > 0) {
    const { data } = await supabase
      .from('master_ahsp')
      .select('id, ahsp_code, description, unit')
      .in('id', ahspIds);
    (data || []).forEach((a: any) => { ahspMap[a.id] = a; });
  }

  // 3. Fetch assignments + resources
  const taskIds = tasks.map((t) => t.id);
  const { data: assigns } = await supabase
    .from('assignments')
    .select(`
      task_id, units,
      resource:resources (id, hsd_id, category, std_rate)
    `)
    .in('task_id', taskIds);

  // 4. Fetch master_hsd prices (base + actual)
  const hsdIds = Array.from(new Set((assigns || [])
    .map((a: any) => a.resource?.hsd_id)
    .filter(Boolean)));
  const hsdPriceMap: Record<string, { base: number; actual: number }> = {};
  if (hsdIds.length > 0) {
    const { data: hsdData } = await supabase
      .from('master_hsd')
      .select('id, base_price, actual_price')
      .in('id', hsdIds);
    (hsdData || []).forEach((h: any) => {
      hsdPriceMap[h.id] = {
        base: Number(h.base_price) || 0,
        actual: Number(h.actual_price) || 0,
      };
    });
  }

  // 5. Compute per-task plan + actual
  const costMap: Record<string, { plan: number; actual: number; upah: number; bahan: number; alat: number }> = {};
  (assigns || []).forEach((a: any) => {
    const r = a.resource;
    if (!r) return;
    const units = Number(a.units) || 0;
    const hsd = r.hsd_id ? hsdPriceMap[r.hsd_id] : null;

    // Plan: base_price (fallback std_rate)
    const basePrice = (hsd?.base && hsd.base > 0) ? hsd.base : (Number(r.std_rate) || 0);
    // Actual: actual_price > 0 ? actual_price : base_price
    const actualPrice = (hsd?.actual && hsd.actual > 0) ? hsd.actual : basePrice;

    const planCost = units * basePrice;
    const actualCost = units * actualPrice;

    if (!costMap[a.task_id]) {
      costMap[a.task_id] = { plan: 0, actual: 0, upah: 0, bahan: 0, alat: 0 };
    }
    costMap[a.task_id].plan += planCost;
    costMap[a.task_id].actual += actualCost;
    if (r.category === 'Upah') costMap[a.task_id].upah += planCost;
    else if (r.category === 'Bahan') costMap[a.task_id].bahan += planCost;
    else if (r.category === 'Alat') costMap[a.task_id].alat += planCost;
  });

  // 6. Build hierarchy (parent_task_id + WBS fallback)
  const childrenMap: Record<string, string[]> = {};
  const taskById: Record<string, any> = {};
  tasks.forEach((t) => { taskById[t.id] = t; });

  tasks.forEach((t) => {
    if (t.parent_task_id) {
      if (!childrenMap[t.parent_task_id]) childrenMap[t.parent_task_id] = [];
      childrenMap[t.parent_task_id].push(t.id);
    }
  });

  tasks.forEach((t) => {
    if (t.parent_task_id || !t.wbs) return;
    const parts = String(t.wbs).split('.');
    if (parts.length <= 1) return;
    const parentWbs = parts.slice(0, -1).join('.');
    const parent = tasks.find((p) => p.wbs === parentWbs);
    if (parent) {
      if (!childrenMap[parent.id]) childrenMap[parent.id] = [];
      if (!childrenMap[parent.id].includes(t.id)) {
        childrenMap[parent.id].push(t.id);
      }
    }
  });

  // 7. Leaf cost (fallback manual cost)
  const leafCost: Record<string, { plan: number; actual: number; upah: number; bahan: number; alat: number }> = {};
  tasks.forEach((t) => {
    const hasKids = (childrenMap[t.id] || []).length > 0;
    if (hasKids || t.is_summary) return;

    const c = costMap[t.id];
    if (c && c.plan > 0) {
      leafCost[t.id] = c;
    } else if (Number(t.cost) > 0) {
      const manual = Number(t.cost);
      leafCost[t.id] = { plan: manual, actual: manual, upah: 0, bahan: 0, alat: 0 };
    }
  });

  // 8. Recursive rollup (plan + actual)
  const rollupCache: Record<string, { plan: number; actual: number; upah: number; bahan: number; alat: number }> = {};

  function rollup(id: string, visited: Set<string> = new Set()): { plan: number; actual: number; upah: number; bahan: number; alat: number } {
    if (rollupCache[id]) return rollupCache[id];
    if (visited.has(id)) return { plan: 0, actual: 0, upah: 0, bahan: 0, alat: 0 };
    visited.add(id);

    const t = taskById[id];
    if (!t) return { plan: 0, actual: 0, upah: 0, bahan: 0, alat: 0 };

    const hasKids = (childrenMap[id] || []).length > 0;
    const isSum = hasKids || t.is_summary;

    if (!isSum) {
      const c = leafCost[id] || { plan: 0, actual: 0, upah: 0, bahan: 0, alat: 0 };
      rollupCache[id] = c;
      return c;
    }

    const result = { plan: 0, actual: 0, upah: 0, bahan: 0, alat: 0 };
    (childrenMap[id] || []).forEach((cid) => {
      const cc = rollup(cid, visited);
      result.plan += cc.plan;
      result.actual += cc.actual;
      result.upah += cc.upah;
      result.bahan += cc.bahan;
      result.alat += cc.alat;
    });
    rollupCache[id] = result;
    return result;
  }

  // 9. Map results
  return tasks.map((t) => {
    const cost = rollup(t.id);
    const ahsp = t.ahsp_id ? ahspMap[t.ahsp_id] : null;
    return {
      ...t,
      ahsp_code: ahsp?.ahsp_code || null,
      ahsp_description: ahsp?.description || null,
      ahsp_unit: ahsp?.unit || null,
      total_cost: cost.plan,
      total_actual_cost: cost.actual,
      cost_breakdown: cost.plan > 0 ? { upah: cost.upah, bahan: cost.bahan, alat: cost.alat } : undefined,
    };
  });
}

export async function getTaskById(taskId: string): Promise<Task | null> {
  const supabase: any = await createClient();

  const { data, error } = await supabase
    .from('tasks')
    .select(`
      *,
      ahsp:ahsp_id ( ahsp_code, description, unit )
    `)
    .eq('id', taskId)
    .single();

  if (error) {
    console.error('[getTaskById]', error.message);
    return null;
  }

  if (!data) return null;

  return {
    ...data,
    ahsp_code: data.ahsp?.ahsp_code || null,
    ahsp_description: data.ahsp?.description || null,
    ahsp_unit: data.ahsp?.unit || null,
  } as Task;
}