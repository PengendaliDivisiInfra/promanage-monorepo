import { createClient } from './server';
import { unstable_noStore as noStore } from 'next/cache';
import { createAdminClient } from './admin';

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

export async function getTasksByProject(projectId: string, useAdminClient = false): Promise<Task[]> {
  // FORCE dynamic — bypass Next.js RSC router cache + fetch cache
  noStore();

  const supabase: any = useAdminClient
    ? (await import('./admin')).createAdminClient()
    : await createClient();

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

  // 3. Fetch assignments (manual resource entries)
  const taskIds = tasks.map((t) => t.id);
  const { data: assigns } = await supabase
    .from('assignments')
    .select(`
      task_id, units,
      resource:resources (id, hsd_id, category, std_rate)
    `)
    .in('task_id', taskIds);

  // 3b. Fetch task_resources (AHSP-driven explosion output)
  // Robust: coba dengan unit_price dulu; kalau PostgREST belum kenal kolomnya, fallback tanpa unit_price.
  const taskResQuery: any = await supabase
    .from('task_resources')
    .select(`
      task_id, hsd_id, component_type, coefficient, volume,
      total_native, total_normalized, unit_price,
      hsd:master_hsd (id, category, unit, base_price)
    `)
    .in('task_id', taskIds);

  let taskRes: any[] | null = taskResQuery.data;
  if (taskResQuery.error) {
    console.warn('[getTasksByProject] unit_price query failed — fallback:', taskResQuery.error.message);
    const fallback = await supabase
      .from('task_resources')
      .select(`
        task_id, hsd_id, component_type, coefficient, volume,
        total_native, total_normalized,
        hsd:master_hsd (id, category, unit, base_price)
      `)
      .in('task_id', taskIds);
    taskRes = fallback.data || [];
  }

  // 3c. Fetch ahsp_components.harsat_override untuk ahsp yang dipakai task
  const harsatMap: Record<string, number> = {};
  if (ahspIds.length > 0) {
    const { data: ahspComps } = await supabase
      .from('ahsp_components')
      .select('ahsp_id, hsd_id, harsat_override')
      .in('ahsp_id', ahspIds);
    (ahspComps || []).forEach((c: any) => {
      if (c.harsat_override != null && Number(c.harsat_override) > 0) {
        harsatMap[`${c.ahsp_id}:${c.hsd_id}`] = Number(c.harsat_override);
      }
    });
  }

  // 3d. Fetch project_hsd_overrides (per-project HSD overrides)
  const overrideMap: Record<string, { base: number | null; actual: number | null }> = {};
  const { data: hsdOvr } = await supabase
    .from('project_hsd_overrides')
    .select('hsd_id, override_base_price, override_actual_price')
    .eq('project_id', projectId);
  (hsdOvr || []).forEach((o: any) => {
    overrideMap[o.hsd_id] = {
      base: o.override_base_price != null ? Number(o.override_base_price) : null,
      actual: o.override_actual_price != null ? Number(o.override_actual_price) : null,
    };
  });

  // 4. Collect all HSD ids + fetch master prices
  const hsdIdSet = new Set<string>();
  (assigns || []).forEach((a: any) => { if (a.resource?.hsd_id) hsdIdSet.add(a.resource.hsd_id); });
  (taskRes || []).forEach((r: any) => { if (r.hsd_id) hsdIdSet.add(r.hsd_id); });
  const hsdIds = Array.from(hsdIdSet);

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
  // Priority chain:
  //   Base:   harsat_override → override_base → master.base
  //   Actual: harsat_override → override_actual → master.actual (if > 0) → base
  const costMap: Record<string, { plan: number; actual: number; upah: number; bahan: number; alat: number }> = {};
  const ensureCost = (tid: string) => {
    if (!costMap[tid]) costMap[tid] = { plan: 0, actual: 0, upah: 0, bahan: 0, alat: 0 };
    return costMap[tid];
  };

  // 5a. Manual assignments
  (assigns || []).forEach((a: any) => {
    const r = a.resource;
    if (!r) return;
    const units = Number(a.units) || 0;
    const hsd = r.hsd_id ? hsdPriceMap[r.hsd_id] : null;
    const ovr = r.hsd_id ? overrideMap[r.hsd_id] : null;
    const basePrice = (ovr?.base ?? ((hsd?.base && hsd.base > 0) ? hsd.base : null)) ?? (Number(r.std_rate) || 0);
    const actualPrice = (ovr?.actual ?? ((hsd?.actual && hsd.actual > 0) ? hsd.actual : null)) ?? basePrice;
    const planCost = units * basePrice;
    const actualCost = units * actualPrice;
    const cm = ensureCost(a.task_id);
    cm.plan += planCost;
    cm.actual += actualCost;
    if (r.category === 'Upah') cm.upah += planCost;
    else if (r.category === 'Bahan') cm.bahan += planCost;
    else if (r.category === 'Alat') cm.alat += planCost;
  });

  // 5b. AHSP task_resources
  (taskRes || []).forEach((r: any) => {
    const t = tasks.find((x: any) => x.id === r.task_id);
    if (!t) return;
    const qty = Number(r.total_native) || 0;
    const hsd = r.hsd_id ? hsdPriceMap[r.hsd_id] : null;
    const ovr = r.hsd_id ? overrideMap[r.hsd_id] : null;
    // PRIORITY: stored unit_price (dari explode) > harsatMap > project override > master base
    const storedUnitPrice = r.unit_price != null ? Number(r.unit_price) : null;
    const harsat = (t.ahsp_id && r.hsd_id) ? harsatMap[`${t.ahsp_id}:${r.hsd_id}`] : null;
    const basePrice = (harsat != null && harsat > 0) ? harsat : ((ovr?.base != null && ovr.base > 0) ? ovr.base : ((storedUnitPrice != null && storedUnitPrice > 0) ? storedUnitPrice : (hsd?.base || 0)));
    const actualPrice = (harsat != null && harsat > 0) ? harsat : ((ovr?.actual != null && ovr.actual > 0) ? ovr.actual : ((storedUnitPrice != null && storedUnitPrice > 0) ? storedUnitPrice : ((hsd?.actual && hsd.actual > 0) ? hsd.actual : basePrice)));
    const planCost = qty * basePrice;
    const actualCost = qty * actualPrice;
    const cm = ensureCost(r.task_id);
    cm.plan += planCost;
    cm.actual += actualCost;
    const cat = r.component_type;
    if (cat === 'Upah') cm.upah += planCost;
    else if (cat === 'Bahan') cm.bahan += planCost;
    else if (cat === 'Alat') cm.alat += planCost;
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
  const supabase = createAdminClient();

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
