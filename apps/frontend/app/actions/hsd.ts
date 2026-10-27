'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentProject } from '@/lib/supabase/project';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

export async function getHSDList() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const adminClient = createAdminClient();
  
  // Tambahkan 'as any' untuk bypass type checking
  const { data: profile } = await (adminClient
    .from('profiles') as any)
    .select('org_id')
    .eq('id', user.id)
    .single();

  if (!profile?.org_id) return [];

  const { data, error } = await (adminClient
    .from('master_hsd') as any)
    .select('*')
    .order('category', { ascending: true })
    .order('code', { ascending: true });

  if (error) {
    console.error('Error fetching HSD:', error);
    return [];
  }

  return data || [];
}

export async function createHSD(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Not authenticated' };

  const adminClient = createAdminClient();
  const { data: profile } = await (adminClient
    .from('profiles') as any)
    .select('org_id')
    .eq('id', user.id)
    .single();

  if (!profile?.org_id) return { ok: false, error: 'No organization found' };

  const payload = {
    org_id: profile.org_id,
    category: formData.get('category') as string,
    code: formData.get('code') as string,
    name: formData.get('name') as string,
    unit: formData.get('unit') as string,
    base_price: Number(formData.get('base_price')) || 0,
    actual_price: Number(formData.get('actual_price')) || 0,
  };

  const { error } = await (adminClient
    .from('master_hsd') as any)
    .insert([payload]);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/hsd');
  return { ok: true };
}

// ============================================================
// Session 35: HSD Proyek — auto dari Working Copy AHSP components
// ============================================================
export interface ProjectHSDItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string;
  base_price: number;
  actual_price: number;
  // Override per-project (kalau ada)
  override_base_price: number | null;
  override_actual_price: number | null;
  effective_base: number;
  effective_actual: number;
  has_override: boolean;
  // Usage di AHSP
  usage_count: number;
  component_types: string[];
}

export async function getProjectHSDFromComponents(): Promise<{
  items: ProjectHSDItem[];
  summary: { total: number; upah: number; bahan: number; alat: number };
}> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const project = await getCurrentProject();
    if (!project) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const access = await assertProjectAccess(user.id, project.id, 'member');
    if (!access.ok) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const admin = createAdminClient();

    // 1. Fetch Working Copy AHSP ids untuk project ini
    const { data: workingAhsp } = await (admin.from('master_ahsp') as any)
      .select('id')
      .eq('project_id', project.id)
      .eq('is_master', false);

    const workingIds = (workingAhsp || []).map((a: any) => a.id);
    if (workingIds.length === 0) {
      return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };
    }

    // 2. Fetch components dari working copies
    const { data: components } = await (admin.from('ahsp_components') as any)
      .select('hsd_id, component_type, coefficient, ahsp_id')
      .in('ahsp_id', workingIds);

    if (!components || components.length === 0) {
      return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };
    }

    // 3. Aggregate per hsd_id
    const hsdMap: Record<string, { count: number; types: Set<string> }> = {};
    components.forEach((c: any) => {
      if (!c.hsd_id) return;
      if (!hsdMap[c.hsd_id]) hsdMap[c.hsd_id] = { count: 0, types: new Set() };
      hsdMap[c.hsd_id].count++;
      if (c.component_type) hsdMap[c.hsd_id].types.add(c.component_type);
    });

    const hsdIds = Object.keys(hsdMap);
    if (hsdIds.length === 0) {
      return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };
    }

    // 4. Fetch master_hsd details
    const { data: hsdList } = await (admin.from('master_hsd') as any)
      .select('id, code, name, unit, base_price, actual_price, category')
      .in('id', hsdIds);

    // 5. Fetch project overrides
    const { data: overrides } = await (admin.from('project_hsd_overrides') as any)
      .select('hsd_id, override_base_price, override_actual_price')
      .eq('project_id', project.id)
      .in('hsd_id', hsdIds);

    const overrideMap: Record<string, any> = {};
    (overrides || []).forEach((o: any) => {
      overrideMap[o.hsd_id] = o;
    });

    // 6. Build items
    const items: ProjectHSDItem[] = (hsdList || []).map((h: any) => {
      const usage = hsdMap[h.id] || { count: 0, types: new Set() };
      const ov = overrideMap[h.id];
      const overrideBase = ov?.override_base_price ?? null;
      const overrideActual = ov?.override_actual_price ?? null;
      const effectiveBase = overrideBase ?? Number(h.base_price || 0);
      const effectiveActual = overrideActual ?? Number(h.actual_price || effectiveBase);

      return {
        id: h.id,
        code: h.code,
        name: h.name,
        unit: h.unit || '-',
        category: h.category || 'Bahan',
        base_price: Number(h.base_price || 0),
        actual_price: Number(h.actual_price || 0),
        override_base_price: overrideBase,
        override_actual_price: overrideActual,
        effective_base: effectiveBase,
        effective_actual: effectiveActual,
        has_override: overrideBase !== null || overrideActual !== null,
        usage_count: usage.count,
        component_types: Array.from(usage.types),
      };
    });

    // 7. Sort: kategori (Upah → Bahan → Alat) lalu code
    const catOrder: Record<string, number> = { Upah: 1, Bahan: 2, Alat: 3 };
    items.sort((a, b) => {
      const oa = catOrder[a.category] || 99;
      const ob = catOrder[b.category] || 99;
      if (oa !== ob) return oa - ob;
      return a.code.localeCompare(b.code);
    });

    // 8. Summary
    const summary = {
      total: items.length,
      upah: items.filter((i) => i.category === 'Upah').length,
      bahan: items.filter((i) => i.category === 'Bahan').length,
      alat: items.filter((i) => i.category === 'Alat').length,
    };

    return { items, summary };
  } catch (err) {
    console.error('[getProjectHSDFromComponents]', err);
    return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };
  }
}


// ============================================================
// PATCH Q3: updateComponentPrice — edit harga komponen
// Manual (is_project_specific=true) → update master_hsd row itu
// Shared (dari Master global) → upsert project_hsd_overrides
// ============================================================
export async function updateComponentPrice(componentId: string, newPrice: number) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();

    // 1. Fetch component + hsd + ahsp
    const { data: comp, error: cErr } = await (admin.from('ahsp_components') as any)
      .select(`
        id, coefficient,
        master_ahsp:ahsp_id (id, is_master, is_normative, project_id),
        master_hsd:hsd_id (id, is_project_specific, base_price, actual_price)
      `)
      .eq('id', componentId).single();

    if (cErr || !comp) return { ok: false, error: 'Komponen tidak ditemukan' };

    const ahsp = (comp as any).master_ahsp;
    const hsd = (comp as any).master_hsd;
    if (!ahsp || !hsd) return { ok: false, error: 'Referensi komponen tidak lengkap' };

    // 2. Guard normatif
    if (ahsp.is_master && ahsp.is_normative) {
      return { ok: false, error: 'AHSP Normatif tidak boleh diubah' };
    }

    // 3. Guard akses proyek
    if (ahsp.project_id) {
      const access = await assertProjectAccess(user.id, ahsp.project_id, 'member');
      if (!access.ok) return { ok: false, error: access.error };
    }

    const price = Number(newPrice);
    if (!isFinite(price) || price < 0) return { ok: false, error: 'Harga harus angka >= 0' };

    // 4. Branch: project-specific vs shared
    if (hsd.is_project_specific) {
      // ISOLASI PER-PROYEK: guard ketat — HSD manual hanya boleh diubah dari project asalnya
      const { data: hsdFull } = await (admin.from('master_hsd') as any)
        .select('id, project_id, is_project_specific')
        .eq('id', hsd.id).single();

      if (!hsdFull || !hsdFull.is_project_specific) {
        return { ok: false, error: 'HSD tidak valid' };
      }
      if (!hsdFull.project_id || hsdFull.project_id !== ahsp.project_id) {
        return { ok: false, error: 'HSD manual milik proyek lain — tidak bisa diubah dari proyek ini' };
      }

      const { error } = await (admin.from('master_hsd') as any)
        .update({ base_price: price, actual_price: price })
        .eq('id', hsd.id)
        .eq('is_project_specific', true)
        .eq('project_id', ahsp.project_id);
      if (error) return { ok: false, error: error.message };
      return { ok: true, mode: 'manual_updated' };
    }

    // Shared HSD → upsert project_hsd_overrides
    if (!ahsp.project_id) {
      return { ok: false, error: 'Komponen master tidak bisa diubah tanpa konteks proyek' };
    }

    const { error: ovErr } = await (admin.from('project_hsd_overrides') as any)
      .upsert(
        {
          project_id: ahsp.project_id,
          hsd_id: hsd.id,
          override_base_price: Number(hsd.base_price || 0),
          override_actual_price: price,
        },
        { onConflict: 'project_id,hsd_id' }
      );
    if (ovErr) return { ok: false, error: ovErr.message };

    return { ok: true, mode: 'override_created' };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// PATCH Q5: getAllMasterHSD — untuk tab "Semua Master HSD" di /hsd
// Ambil 115 global + org-specific (TIDAK termasuk project-specific).
// ============================================================
export async function getAllMasterHSD() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('org_id').eq('id', user.id).single();
  if (!profile?.org_id) return [];

  const { data } = await (admin.from('master_hsd') as any)
    .select('id, code, name, unit, base_price, actual_price, category, org_id, is_project_specific')
    .or(`org_id.is.null,org_id.eq.${profile.org_id}`)
    .or('is_project_specific.is.null,is_project_specific.eq.false')
    .order('category', { ascending: true })
    .order('code', { ascending: true });

  return data || [];
}


// ============================================================
// CREATE MANUAL PROJECT HSD — tambah HSD manual per-project
// Isolasi: is_project_specific=true + project_id. Auto-terbaca
// oleh dropdown AHSP + Resource explosion (via FK hsd_id).
// ============================================================
export async function createManualProjectHSD(input: {
  projectId: string;
  category: 'Upah' | 'Bahan' | 'Alat';
  code: string;
  name: string;
  unit: string;
  base_price: number;
  actual_price?: number;
}) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false as const, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: profile } = await (admin.from('profiles') as any)
      .select('org_id').eq('id', user.id).single();
    if (!profile?.org_id) return { ok: false as const, error: 'No organization' };

    // Guard: project access
    const access = await assertProjectAccess(user.id, input.projectId, 'member');
    if (!access.ok) return { ok: false as const, error: access.error };

    const code = String(input.code || '').trim().toUpperCase();
    const name = String(input.name || '').trim();
    const unit = String(input.unit || '').trim() || 'unit';
    const basePrice = Number(input.base_price) || 0;
    const actualPrice = Number(input.actual_price) || basePrice;

    if (!code) return { ok: false as const, error: 'Kode wajib diisi' };
    if (!name) return { ok: false as const, error: 'Nama wajib diisi' };
    if (!['Upah', 'Bahan', 'Alat'].includes(input.category)) {
      return { ok: false as const, error: 'Kategori tidak valid' };
    }

    // Cek duplikat kode di project ini
    const { data: existing } = await (admin.from('master_hsd') as any)
      .select('id')
      .eq('org_id', profile.org_id)
      .eq('project_id', input.projectId)
      .eq('is_project_specific', true)
      .eq('code', code)
      .maybeSingle();
    if (existing) return { ok: false as const, error: `Kode "${code}" sudah ada di proyek ini` };

    const { data: inserted, error: insErr } = await (admin.from('master_hsd') as any)
      .insert([{
        org_id: profile.org_id,
        project_id: input.projectId,
        code,
        name,
        unit,
        category: input.category,
        base_price: basePrice,
        actual_price: actualPrice,
        is_project_specific: true,
        created_by: user.id,
      }])
      .select('id').single();

    if (insErr) return { ok: false as const, error: insErr.message };

    revalidatePath('/hsd');
    revalidatePath('/calculator');
    return { ok: true as const, id: inserted.id, code };
  } catch (err: any) {
    return { ok: false as const, error: err.message };
  }
}


// ============================================================
// UPDATE HSD PRICE (per-project override)
// - HSD project-specific (dari manual input) → update master_hsd row
// - HSD shared (dari master global) → upsert project_hsd_overrides
// Auto-trigger recompute cost RAP untuk semua task terkait.
// ============================================================
export async function updateProjectHSDPrice(input: {
  projectId: string;
  hsdId: string;
  actual_price: number;
}) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false as const, error: 'Not authenticated' };

    const admin = createAdminClient();

    // Guard project access
    const access = await assertProjectAccess(user.id, input.projectId, 'member');
    if (!access.ok) return { ok: false as const, error: access.error };

    // Get HSD
    const { data: hsd } = await (admin.from('master_hsd') as any)
      .select('id, is_project_specific, project_id, base_price, actual_price')
      .eq('id', input.hsdId).single();

    if (!hsd) return { ok: false as const, error: 'HSD tidak ditemukan' };

    const price = Number(input.actual_price) || 0;

    if (hsd.is_project_specific) {
      // Manual HSD → update row langsung (guard: project_id match)
      if (hsd.project_id !== input.projectId) {
        return { ok: false as const, error: 'HSD milik proyek lain' };
      }
      const { error } = await (admin.from('master_hsd') as any)
        .update({ actual_price: price })
        .eq('id', input.hsdId)
        .eq('is_project_specific', true)
        .eq('project_id', input.projectId);
      if (error) return { ok: false as const, error: error.message };
    } else {
      // Shared → upsert project_hsd_overrides
      const { error } = await (admin.from('project_hsd_overrides') as any)
        .upsert(
          {
            project_id: input.projectId,
            hsd_id: input.hsdId,
            override_base_price: Number(hsd.base_price) || 0,
            override_actual_price: price,
          },
          { onConflict: 'project_id,hsd_id' },
        );
      if (error) return { ok: false as const, error: error.message };
    }

    // Trigger recompute untuk semua task yang pakai HSD ini
    const { data: affectedTasks } = await (admin.from('task_resources') as any)
      .select('task_id')
      .eq('project_id', input.projectId)
      .eq('hsd_id', input.hsdId);
    const taskIds = [...new Set((affectedTasks || []).map((x: any) => x.task_id))];

    // Import re-explode helper secara dinamis
    const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
    for (const tid of taskIds) {
      await explodeTaskResources(tid as string);
    }

    revalidatePath('/hsd');
    revalidatePath('/tasks');
    revalidatePath('/gantt');
    revalidatePath('/resources');
    return { ok: true as const, affected_tasks: taskIds.length };
  } catch (err: any) {
    return { ok: false as const, error: err.message };
  }
}


// ============================================================
// UPDATE COMPONENT HARSAT — override harga per-komponen
// Isolated: hanya update ahsp_components.harsat_override.
// Tidak menyentuh master_hsd, project_hsd_overrides, atau proyek lain.
// ============================================================
export async function updateComponentHarsat(componentId: string, harsat: number) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false as const, error: 'Not authenticated' };

    const admin = createAdminClient();

    // Fetch component + parent AHSP (untuk guard)
    const { data: comp, error: cErr } = await (admin.from('ahsp_components') as any)
      .select(`
        id, harsat_override,
        master_ahsp:ahsp_id (id, is_master, is_normative, project_id)
      `)
      .eq('id', componentId).single();

    if (cErr || !comp) return { ok: false as const, error: 'Komponen tidak ditemukan' };

    const ahsp = (comp as any).master_ahsp;
    if (!ahsp) return { ok: false as const, error: 'AHSP induk tidak ditemukan' };

    // Guard normatif (hanya master normatif yang terkunci)
    if (ahsp.is_master && ahsp.is_normative) {
      return { ok: false as const, error: 'AHSP Normatif tidak boleh diubah — duplikat dulu ke working copy' };
    }

    // Guard akses proyek
    if (ahsp.project_id) {
      const access = await assertProjectAccess(user.id, ahsp.project_id, 'member');
      if (!access.ok) return { ok: false as const, error: access.error };
    }

    const price = Number(harsat);
    if (!isFinite(price) || price < 0) {
      return { ok: false as const, error: 'Harsat harus angka >= 0' };
    }

    // Update kolom baru — ISOLATED
    const { error } = await (admin.from('ahsp_components') as any)
      .update({ harsat_override: price > 0 ? price : null })
      .eq('id', componentId);

    if (error) return { ok: false as const, error: error.message };

    // AUTO-RECALC: re-explode semua task yang pakai AHSP ini
    const { data: affectedTasks } = await (admin.from('tasks') as any)
      .select('id').eq('ahsp_id', ahsp.id);
    const taskIds = (affectedTasks || []).map((t: any) => t.id);

    if (taskIds.length > 0) {
      const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
      // PARALLEL dengan batched (limit 5 concurrent) — anti rate-limit
      const BATCH = 5;
      for (let i = 0; i < taskIds.length; i += BATCH) {
        const batch = taskIds.slice(i, i + BATCH);
        await Promise.allSettled(batch.map((tid: string) => explodeTaskResources(tid)));
      }
    }

    revalidatePath('/calculator');
    revalidatePath('/tasks');
    revalidatePath('/gantt');
    revalidatePath('/resources');
    return { ok: true as const, affected_tasks: taskIds.length };
  } catch (err: any) {
    return { ok: false as const, error: err.message };
  }
}
