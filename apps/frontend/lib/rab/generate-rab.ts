// ============================================================
// RAB Generator — Plan (RAB) + Actual (RAP) dari master_hsd
// ============================================================
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { RabData, RabItem, ResourceItem, ResourceSummary } from './types';
import { assertProjectAccess } from '@/lib/auth/project-access';

export async function buildRabData(projectId: string): Promise<RabData | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const access = await assertProjectAccess(user.id, projectId, 'member');
  if (!access.ok) {
    console.error('[buildRabData] access denied:', access.error);
    return null;
  }

  const admin = createAdminClient();

  // 1. Project
  const { data: project } = await (admin.from('projects') as any)
    .select('*').eq('id', projectId).single();
  if (!project) return null;

  // 2. Tasks
  const { data: tasksData } = await (admin.from('tasks') as any)
    .select('id, task_code, name, outline_level, is_summary, wbs, volume, volume_unit, ahsp_id')
    .eq('project_id', projectId)
    .order('wbs', { ascending: true })
    .order('task_code', { ascending: true });

  const taskList = tasksData || [];
  if (taskList.length === 0) return buildEmptyRab(project);

  // 3. Fetch master_ahsp untuk semua ahsp_id
  const ahspIds = Array.from(new Set(taskList.map((t: any) => t.ahsp_id).filter(Boolean)));
  const ahspMap: Record<string, any> = {};
  if (ahspIds.length > 0) {
    const idSet = new Set(ahspIds);

    // Attempt 1: admin client + .in('id', ids)
    const { data: ahspA, error: errA } = await (admin.from('master_ahsp') as any)
      .select('id, ahsp_code, description, unit, org_id')
      .in('id', ahspIds);
    console.log('[buildRabData] Attempt A (admin .in):', (ahspA || []).length, 'rows, err:', errA?.message || 'none');
    if (ahspA && ahspA.length > 0) {
      ahspA.forEach((a: any) => { ahspMap[a.id] = a; });
    }

    // Attempt 2: user context + .in('id', ids)
    if (Object.keys(ahspMap).length === 0) {
      const { data: ahspB, error: errB } = await (supabase.from('master_ahsp') as any)
        .select('id, ahsp_code, description, unit, org_id')
        .in('id', ahspIds);
      console.log('[buildRabData] Attempt B (user .in):', (ahspB || []).length, 'rows, err:', errB?.message || 'none');
      if (ahspB && ahspB.length > 0) {
        ahspB.forEach((a: any) => { ahspMap[a.id] = a; });
      }
    }

    // Attempt 3: fetch ALL master_ahsp + filter JS (admin)
    if (Object.keys(ahspMap).length === 0) {
      const { data: ahspC, error: errC } = await (admin.from('master_ahsp') as any)
        .select('id, ahsp_code, description, unit, org_id');
      console.log('[buildRabData] Attempt C (admin ALL):', (ahspC || []).length, 'rows, err:', errC?.message || 'none');
      if (ahspC && ahspC.length > 0) {
        ahspC.forEach((a: any) => {
          if (idSet.has(a.id)) ahspMap[a.id] = a;
        });
      }
    }

    // Attempt 4: fetch ALL + filter JS (user context)
    if (Object.keys(ahspMap).length === 0) {
      const { data: ahspD, error: errD } = await (supabase.from('master_ahsp') as any)
        .select('id, ahsp_code, description, unit, org_id');
      console.log('[buildRabData] Attempt D (user ALL):', (ahspD || []).length, 'rows, err:', errD?.message || 'none');
      if (ahspD && ahspD.length > 0) {
        ahspD.forEach((a: any) => {
          if (idSet.has(a.id)) ahspMap[a.id] = a;
        });
      }
    }

    console.log('[buildRabData] FINAL: needed', ahspIds.length, '| matched', Object.keys(ahspMap).length);
  }

  // 4. Assignments + resources
  const taskIds = taskList.map((t: any) => t.id);
  const { data: assigns } = await (admin.from('assignments') as any)
    .select(`
      task_id, units,
      resource:resources (id, code, name, category, unit, std_rate, hsd_id)
    `)
    .in('task_id', taskIds);

  // 5. Master HSD prices
  const hsdIds = Array.from(new Set((assigns || [])
    .map((a: any) => a.resource?.hsd_id)
    .filter(Boolean)));
  const hsdPriceMap: Record<string, { base: number; actual: number }> = {};
  if (hsdIds.length > 0) {
    const { data: hsdData } = await (supabase.from('master_hsd') as any)
      .select('id, base_price, actual_price')
      .in('id', hsdIds);
    (hsdData || []).forEach((h: any) => {
      hsdPriceMap[h.id] = {
        base: Number(h.base_price) || 0,
        actual: Number(h.actual_price) || 0,
      };
    });
    console.log('[buildRabData] hsd ids:', hsdIds.length, '| fetched:', (hsdData || []).length);
  }

  // 6. Group assignments per task
  const assignByTask: Record<string, any[]> = {};
  (assigns || []).forEach((a: any) => {
    if (!assignByTask[a.task_id]) assignByTask[a.task_id] = [];
    assignByTask[a.task_id].push(a);
  });

  // Helper: hitung plan + actual cost dari task assigns
  function computeCost(taskAssigns: any[]) {
    let plan = 0, actual = 0;
    taskAssigns.forEach((a: any) => {
      const r = a.resource;
      if (!r) return;
      const units = Number(a.units) || 0;
      const hsd = r.hsd_id ? hsdPriceMap[r.hsd_id] : null;
      const basePrice = (hsd?.base && hsd.base > 0) ? hsd.base : (Number(r.std_rate) || 0);
      const actualPrice = (hsd?.actual && hsd.actual > 0) ? hsd.actual : basePrice;
      plan += units * basePrice;
      actual += units * actualPrice;
    });
    return { plan, actual };
  }

  // 7. Build items (Plan + Actual)
  const items: RabItem[] = [];
  let totalRab = 0;
  let totalActualRab = 0;

  taskList.forEach((t: any) => {
    const taskAssigns = assignByTask[t.id] || [];
    const { plan, actual } = computeCost(taskAssigns);
    const ahsp = t.ahsp_id ? ahspMap[t.ahsp_id] : null;
    const volume = Number(t.volume) || 0;
    const unitPrice = volume > 0 ? plan / volume : 0;
    const subtotal = t.is_summary ? 0 : plan;

    const unitPriceActual = volume > 0 ? (actual / volume) : 0;
    const subtotalActual = t.is_summary ? 0 : actual;

    items.push({
      wbs_code: t.wbs || t.task_code || '',
      task_name: t.name || '',
      ahsp_code: ahsp?.ahsp_code || null,
      ahsp_description: ahsp?.description || null,
      unit: ahsp?.unit || null,
      volume,
      volume_unit: t.volume_unit || null,
      unit_price: unitPrice,
      subtotal,
      unit_price_actual: unitPriceActual,
      subtotal_actual: subtotalActual,
      outline_level: Number(t.outline_level) || 0,
      is_summary: Boolean(t.is_summary),
    });

    if (!t.is_summary) {
      totalRab += plan;
      totalActualRab += actual;
    }
  });

  // 7.5. POST-PROCESS: rollup summary dari descendants
  // Fix: summary cost = sum leaf descendants (per WBS parent chain)
  // Volume summary dikosongkan karena unit berbeda-beda per subtask
  const leafItems = items.filter(i => !i.is_summary);
  for (const s of items) {
    if (!s.is_summary) continue;
    const prefix = s.wbs_code + '.';
    const desc = leafItems.filter(i => i.wbs_code.startsWith(prefix));
    if (desc.length === 0) continue;

    const sumRab = desc.reduce((a, d) => a + (d.subtotal || 0), 0);
    const sumRap = desc.reduce((a, d) => a + (d.subtotal_actual || 0), 0);

    s.subtotal = sumRab;
    s.subtotal_actual = sumRap;

    // Volume + unit + harga satuan: kosong (per requirement PUPR)
    s.volume = 0;
    s.volume_unit = null;
    s.unit = null;
    s.unit_price = 0;
    s.unit_price_actual = 0;
  }

  // 8. Resource rollup (Plan + Actual)
  const resourceMap: Record<string, any> = {};
  (assigns || []).forEach((a: any) => {
    const r = a.resource;
    if (!r) return;
    const key = r.code || r.id;
    const qty = Number(a.units) || 0;
    const hsd = r.hsd_id ? hsdPriceMap[r.hsd_id] : null;
    const basePrice = (hsd?.base && hsd.base > 0) ? hsd.base : (Number(r.std_rate) || 0);
    const actualPrice = (hsd?.actual && hsd.actual > 0) ? hsd.actual : basePrice;

    if (!resourceMap[key]) {
      resourceMap[key] = {
        hsd_code: r.code || r.id,
        hsd_name: r.name || r.code || '-',
        unit: r.unit || '-',
        category: r.category || 'Bahan',
        total_qty: 0,
        unit_price: basePrice,
        subtotal: 0,
        unit_price_actual: actualPrice,
        subtotal_actual: 0,
      };
    }
    resourceMap[key].total_qty += qty;
    resourceMap[key].subtotal += qty * basePrice;
    resourceMap[key].subtotal_actual += qty * actualPrice;
  });

  const allResources = Object.values(resourceMap) as any[];
  const upah = allResources.filter((r) => r.category === 'Upah');
  const bahan = allResources.filter((r) => r.category === 'Bahan');
  const alat = allResources.filter((r) => r.category === 'Alat');

  const sumBy = (arr: any[], field: string) => arr.reduce((s, r) => s + (Number(r[field]) || 0), 0);

  const resourceSummary: ResourceSummary = {
    upah: upah.sort((a, b) => a.hsd_code.localeCompare(b.hsd_code)),
    bahan: bahan.sort((a, b) => a.hsd_code.localeCompare(b.hsd_code)),
    alat: alat.sort((a, b) => a.hsd_code.localeCompare(b.hsd_code)),
    total_upah: sumBy(upah, 'subtotal'),
    total_bahan: sumBy(bahan, 'subtotal'),
    total_alat: sumBy(alat, 'subtotal'),
    total_upah_actual: sumBy(upah, 'subtotal_actual'),
    total_bahan_actual: sumBy(bahan, 'subtotal_actual'),
    total_alat_actual: sumBy(alat, 'subtotal_actual'),
    grand_total: 0,
    grand_total_actual: 0,
  };
  resourceSummary.grand_total = resourceSummary.total_upah + resourceSummary.total_bahan + resourceSummary.total_alat;
  resourceSummary.grand_total_actual = resourceSummary.total_upah_actual + resourceSummary.total_bahan_actual + resourceSummary.total_alat_actual;

  // 9. AHSP Recap — HANYA task dengan ahsp_id valid
  const ahspMap2: Record<string, { ahsp_code: string; ahsp_description: string | null; unit: string | null; task_count: number; total_volume: number; total_cost: number }> = {};

  taskList.forEach((t: any) => {
    if (t.is_summary) return;
    if (!t.ahsp_id) return;
    const ahsp = ahspMap[t.ahsp_id];
    if (!ahsp?.ahsp_code) return;

    const key = ahsp.ahsp_code;
    if (!ahspMap2[key]) {
      ahspMap2[key] = {
        ahsp_code: key,
        ahsp_description: ahsp.description || null,
        unit: ahsp.unit || null,
        task_count: 0,
        total_volume: 0,
        total_cost: 0,
      };
    }
    const taskAssigns = assignByTask[t.id] || [];
    const { plan } = computeCost(taskAssigns);
    ahspMap2[key].task_count += 1;
    ahspMap2[key].total_volume += Number(t.volume) || 0;
    ahspMap2[key].total_cost += plan;
  });
  const ahspSummary = Object.values(ahspMap2).sort((a, b) => a.ahsp_code.localeCompare(b.ahsp_code));

  // 10. Overhead + Grand Total
  const overheadPct = 10;
  const smkkPct = 0;
  const totalOverhead = (totalRab * overheadPct) / 100;
  const totalSmkk = 0;
  const grandTotal = totalRab + totalOverhead;
  const totalOverheadActual = (totalActualRab * overheadPct) / 100;
  const grandTotalActual = totalActualRab + totalOverheadActual;
  const variance = totalRab - totalActualRab;
  const variancePct = totalRab > 0 ? (variance / totalRab) * 100 : 0;

  return {
    project: {
      id: project.id, name: project.name, code: project.code,
      location: project.location, contract_number: project.contract_number,
      contract_date: project.contract_date, contract_value: project.contract_value,
      owner_name: project.owner_name, owner_address: project.owner_address,
      owner_contact: project.owner_contact,
    },
    company: {
      name: project.company_name, address: project.company_address,
      phone: project.company_phone, email: project.company_email,
      logo_url: project.company_logo_url,
    },
    items,
    resources: resourceSummary,
    ahsp_summary: ahspSummary,
    total_rab: totalRab,
    overhead_pct: overheadPct,
    smkk_pct: smkkPct,
    total_overhead: totalOverhead,
    total_smkk: totalSmkk,
    total_actual: totalActualRab,
    total_actual_overhead: totalOverheadActual,
    grand_total_actual: grandTotalActual,
    variance,
    variance_pct: variancePct,
    grand_total: grandTotal,
    generated_at: new Date().toISOString(),
  };
}

function buildEmptyRab(project: any): RabData {
  return {
    project: {
      id: project.id, name: project.name, code: project.code,
      location: project.location, contract_number: project.contract_number,
      contract_date: project.contract_date, contract_value: project.contract_value,
      owner_name: project.owner_name, owner_address: project.owner_address,
      owner_contact: project.owner_contact,
    },
    company: {
      name: project.company_name, address: project.company_address,
      phone: project.company_phone, email: project.company_email,
      logo_url: project.company_logo_url,
    },
    items: [],
    resources: {
      upah: [], bahan: [], alat: [],
      total_upah: 0, total_bahan: 0, total_alat: 0,
      total_upah_actual: 0, total_bahan_actual: 0, total_alat_actual: 0,
      grand_total: 0, grand_total_actual: 0,
    },
    ahsp_summary: [],
    total_rab: 0, overhead_pct: 10, smkk_pct: 0,
    total_overhead: 0, total_smkk: 0,
    total_actual: 0, total_actual_overhead: 0, grand_total_actual: 0,
    variance: 0, variance_pct: 0,
    grand_total: 0,
    generated_at: new Date().toISOString(),
  };
}