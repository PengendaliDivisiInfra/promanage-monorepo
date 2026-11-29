import { createAdminClient } from '@/lib/supabase/admin';
import { getProjectUnitConversions, convertUnit, getNormalizedUnit } from './project-hsd';

export interface ExplodeTaskOptions {
  /** Hanya sinkronkan actual_cost jika benar-benar diminta dan task belum memiliki realisasi lapangan */
  syncActualCost?: boolean;
}

// ============================================================
// EXPLODE satu task: baca volume + AHSP -> task_resources
// DAN update tasks.cost (BAC) tanpa menimpa realisasi actual_cost
// ============================================================
export async function explodeTaskResources(
  taskId: string,
  options: ExplodeTaskOptions = {},
): Promise<{
  ok: boolean;
  task_id: string;
  resources_count: number;
  variance_warning?: { level: 'yellow' | 'red'; message: string; variance_pct: number };
  error?: string;
}> {
  const admin = createAdminClient();

  // 1. Fetch task (termasuk is_summary, progress_pct, dan actual_cost saat ini)
  const { data: task } = await (admin.from('tasks') as any)
    .select('id, project_id, name, ahsp_id, volume, volume_unit, cost, actual_cost, progress_pct, is_summary')
    .eq('id', taskId)
    .single();

  if (!task) return { ok: false, task_id: taskId, resources_count: 0, error: 'Task tidak ditemukan' };
  if (task.is_summary) return { ok: false, task_id: taskId, resources_count: 0, error: 'Summary task tidak boleh di-explode' };
  if (!task.ahsp_id) return { ok: false, task_id: taskId, resources_count: 0, error: 'Task belum punya AHSP' };
  if (!task.volume || Number(task.volume) <= 0) return { ok: false, task_id: taskId, resources_count: 0, error: 'Volume tidak valid' };

  const previousCost = Number(task.cost) || 0;

  // 2. Fetch AHSP components + HSD
  const { data: components } = await (admin.from('ahsp_components') as any)
    .select('id, component_type, coefficient, harsat_override, waste_factor_pct, hsd:master_hsd(id, code, name, category, unit, base_price, actual_price)')
    .eq('ahsp_id', task.ahsp_id);

  if (!components || components.length === 0) {
    return { ok: false, task_id: taskId, resources_count: 0, error: 'AHSP tidak punya komponen' };
  }

  // 3. Get conversions (project-aware)
  const conversions = await getProjectUnitConversions(task.project_id);

  // 4. Fetch project overrides
  const { data: overrides } = await (admin.from('project_hsd_overrides') as any)
    .select('hsd_id, override_base_price, override_actual_price')
    .eq('project_id', task.project_id);

  const overrideMap: Record<string, { base: number | null; actual: number | null }> = {};
  (overrides || []).forEach((o: any) => {
    overrideMap[o.hsd_id] = {
      base: o.override_base_price != null ? Number(o.override_base_price) : null,
      actual: o.override_actual_price != null ? Number(o.override_actual_price) : null,
    };
  });

  // 5. Compute resources array & total cost
  const resources: any[] = [];
  let totalPlanCost = 0;
  let totalEstimatedActualCost = 0;

  for (const c of components) {
    const hsd = (c as any).hsd;
    if (!hsd) continue;

    // APLIKASI WASTE FACTOR (Hanya untuk Bahan)
    let effectiveCoef = Number(c.coefficient);
    if (hsd.category === 'Bahan') {
      const wasteFactor = c.waste_factor_pct != null ? Number(c.waste_factor_pct) : 3.0;
      effectiveCoef = effectiveCoef * (1 + wasteFactor / 100);
    }

    const totalNative = Number(task.volume) * effectiveCoef;
    const targetInfo = getNormalizedUnit(hsd.category, hsd.name, hsd.unit);
    const conv = convertUnit(totalNative, hsd.unit, targetInfo.unit, targetInfo.material, conversions);

    // PRIORITY HARGA: harsat_override > project_override > master_price
    const hasHarsat = (c as any).harsat_override != null && Number((c as any).harsat_override) > 0;
    const ovr = overrideMap[hsd.id];

    const basePrice = hasHarsat
      ? Number((c as any).harsat_override)
      : (ovr?.base ?? Number(hsd.base_price)) || 0;

    const marketPrice = hasHarsat
      ? Number((c as any).harsat_override)
      : (ovr?.actual ?? Number(hsd.actual_price)) || basePrice;

    totalPlanCost += totalNative * basePrice;
    totalEstimatedActualCost += totalNative * marketPrice;

    resources.push({
      task_id: taskId,
      project_id: task.project_id,
      hsd_id: hsd.id,
      component_type: c.component_type,
      coefficient: Number(c.coefficient),
      volume: Number(task.volume),
      total_native: totalNative,
      native_unit: hsd.unit,
      total_normalized: conv.found ? conv.value : null,
      normalized_unit: conv.found ? targetInfo.unit : null,
      conversion_factor: conv.factor || null,
      unit_price: basePrice,
    });
  }

  // 6. Deteksi Variance (Peringatan Deviasi Standar PMBOK)
  let variance_warning: { level: 'yellow' | 'red'; message: string; variance_pct: number } | undefined;

  if (previousCost > 0) {
    const variancePct = ((totalPlanCost - previousCost) / previousCost) * 100;
    const absVariance = Math.abs(variancePct);

    if (absVariance >= 5.0) {
      variance_warning = {
        level: 'red',
        message: `Deviasi kritis: Biaya rencana berubah ${variancePct.toFixed(2)}% dari baseline sebelumnya.`,
        variance_pct: variancePct,
      };
    } else if (absVariance >= 2.0) {
      variance_warning = {
        level: 'yellow',
        message: `Peringatan: Biaya rencana berubah ${variancePct.toFixed(2)}% dari baseline sebelumnya.`,
        variance_pct: variancePct,
      };
    }
  }

  // 7. Delete old + insert new (idempotent)
  const { error: delErr } = await (admin.from('task_resources') as any).delete().eq('task_id', taskId);
  if (delErr) {
    return { ok: false, task_id: taskId, resources_count: 0, error: delErr.message };
  }

  const CHUNK = 200;
  for (let i = 0; i < resources.length; i += CHUNK) {
    const chunk = resources.slice(i, i + CHUNK);
    const { error: insErr } = await (admin.from('task_resources') as any).insert(chunk);
    if (insErr) return { ok: false, task_id: taskId, resources_count: 0, error: insErr.message };
  }

  // 8. Update task marker & plan cost (BAC).
  // JANGAN menimpa actual_cost lapangan yang sudah berjalan.
  const taskUpdate: Record<string, any> = {
    resource_exploded_at: new Date().toISOString(),
    cost: Math.round(totalPlanCost * 100) / 100,
  };

  const hasFieldActuals = (Number(task.actual_cost) || 0) > 0 || (Number(task.progress_pct) || 0) > 0;
  if (options.syncActualCost && !hasFieldActuals) {
    taskUpdate.actual_cost = Math.round(totalEstimatedActualCost * 100) / 100;
  }

  const { error: updErr } = await (admin.from('tasks') as any)
    .update(taskUpdate)
    .eq('id', taskId);

  if (updErr) {
    return { ok: false, task_id: taskId, resources_count: resources.length, error: updErr.message };
  }

  return {
    ok: true,
    task_id: taskId,
    resources_count: resources.length,
    variance_warning,
  };
}

// ============================================================
// ROLLUP semua task di project -> total kebutuhan resource
// ============================================================
export async function rollupProjectResources(projectId: string) {
  const admin = createAdminClient();

  const { data } = await (admin.from('task_resources') as any)
    .select(`
      hsd_id, component_type, native_unit, normalized_unit,
      total_native, total_normalized, unit_price,
      hsd:master_hsd(code, name, category)
    `)
    .eq('project_id', projectId);

  if (!data || data.length === 0) return [];

  const grouped: Record<string, any> = {};
  for (const r of data) {
    const key = r.hsd_id;
    const hsd = (r as any).hsd;
    if (!hsd) continue;

    if (!grouped[key]) {
      grouped[key] = {
        hsd_id: r.hsd_id,
        code: hsd.code,
        name: hsd.name,
        category: hsd.category,
        native_unit: r.native_unit,
        normalized_unit: r.normalized_unit,
        unit_price: Number(r.unit_price) || 0,
        total_native: 0,
        total_normalized: 0,
        rows_count: 0,
      };
    }
    grouped[key].total_native += Number(r.total_native || 0);
    grouped[key].total_normalized += Number(r.total_normalized || 0);
    grouped[key].rows_count += 1;
  }

  return Object.values(grouped).sort((a: any, b: any) =>
    a.category.localeCompare(b.category) || a.code.localeCompare(b.code)
  );
}

// ============================================================
// BATCH EXPLODE semua leaf task di project
// ============================================================
export async function explodeAllProjectTasks(projectId: string): Promise<{
  ok: boolean;
  processed: number;
  failed: number;
  warnings: number;
  errors: string[];
}> {
  const admin = createAdminClient();
  const { data: tasks } = await (admin.from('tasks') as any)
    .select('id')
    .eq('project_id', projectId)
    .eq('is_summary', false)
    .not('ahsp_id', 'is', null)
    .gt('volume', 0);

  let processed = 0;
  let failed = 0;
  let warnings = 0;
  const errors: string[] = [];

  for (const t of tasks || []) {
    const r = await explodeTaskResources(t.id);
    if (r.ok) {
      processed++;
      if (r.variance_warning) warnings++;
    } else {
      failed++;
      if (errors.length < 10) errors.push(`[${t.id}] ${r.error}`);
    }
  }

  return { ok: failed === 0, processed, failed, warnings, errors };
}