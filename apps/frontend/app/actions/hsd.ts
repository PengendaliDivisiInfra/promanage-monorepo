'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProject } from '@/lib/supabase/project';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { revalidatePath } from 'next/cache';

function revalidateAllAffectedPaths() {
  revalidatePath('/hsd');
  revalidateAllAffectedPaths();
  revalidatePath('/dashboard');
  revalidatePath('/evm');
  revalidatePath('/reports/ipmr');
  revalidatePath('/scurve');
}

export async function getHSDList() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return [];

  const admin = createAdminClient();
  const { data, error } = await admin.from('master_hsd').select('*').order('category', { ascending: true }).order('code', { ascending: true });

  if (error) return [];
  return data || [];
}

export async function createHSD(formData: FormData) {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };
  
  const orgId = user.org_id;
  if (!orgId && !user.is_super_admin) return { ok: false, error: 'No organization found' };

  const admin = createAdminClient();
  const payload = {
    org_id: orgId,
    category: formData.get('category') as string,
    code: formData.get('code') as string,
    name: formData.get('name') as string,
    unit: formData.get('unit') as string,
    base_price: Number(formData.get('base_price')) || 0,
    actual_price: Number(formData.get('actual_price')) || 0,
  };

  const { error } = await admin.from('master_hsd').insert([payload]);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/hsd');
  return { ok: true };
}

export interface ProjectHSDItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string;
  base_price: number;
  actual_price: number;
  override_base_price: number | null;
  override_actual_price: number | null;
  effective_base: number;
  effective_actual: number;
  has_override: boolean;
  usage_count: number;
  component_types: string[];
}

export async function getProjectHSDFromComponents(): Promise<{
  items: ProjectHSDItem[];
  summary: { total: number; upah: number; bahan: number; alat: number };
}> {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const project = await getCurrentProject();
    if (!project) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const access = await assertProjectAccess(user.id, project.id, 'member');
    if (!access.ok) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const admin = createAdminClient();
    const { data: workingAhsp } = await admin.from('master_ahsp').select('id').eq('project_id', project.id).eq('is_master', false);
    const workingIds = (workingAhsp || []).map((a: any) => a.id);
    
    if (workingIds.length === 0) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const { data: components } = await admin.from('ahsp_components').select('hsd_id, component_type, coefficient, ahsp_id').in('ahsp_id', workingIds);
    if (!components || components.length === 0) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const hsdMap: Record<string, { count: number; types: Set<string> }> = {};
    components.forEach((c: any) => {
      if (!c.hsd_id) return;
      if (!hsdMap[c.hsd_id]) hsdMap[c.hsd_id] = { count: 0, types: new Set() };
      hsdMap[c.hsd_id].count++;
      if (c.component_type) hsdMap[c.hsd_id].types.add(c.component_type);
    });

    const hsdIds = Object.keys(hsdMap);
    if (hsdIds.length === 0) return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };

    const { data: hsdList } = await admin.from('master_hsd').select('id, code, name, unit, base_price, actual_price, category').in('id', hsdIds);
    const { data: overrides } = await admin.from('project_hsd_overrides').select('hsd_id, override_base_price, override_actual_price').eq('project_id', project.id).in('hsd_id', hsdIds);

    const overrideMap: Record<string, any> = {};
    (overrides || []).forEach((o: any) => { overrideMap[o.hsd_id] = o; });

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

    const catOrder: Record<string, number> = { Upah: 1, Bahan: 2, Alat: 3 };
    items.sort((a, b) => {
      const oa = catOrder[a.category] || 99;
      const ob = catOrder[b.category] || 99;
      if (oa !== ob) return oa - ob;
      return a.code.localeCompare(b.code);
    });

    const summary = {
      total: items.length,
      upah: items.filter((i) => i.category === 'Upah').length,
      bahan: items.filter((i) => i.category === 'Bahan').length,
      alat: items.filter((i) => i.category === 'Alat').length,
    };

    return { items, summary };
  } catch (err) {
    return { items: [], summary: { total: 0, upah: 0, bahan: 0, alat: 0 } };
  }
}

export async function updateComponentPrice(componentId: string, newPrice: number) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: comp, error: cErr } = await admin.from('ahsp_components').select(`id, coefficient, master_ahsp:ahsp_id (id, is_master, is_normative, project_id), master_hsd:hsd_id (id, is_project_specific, base_price, actual_price)`).eq('id', componentId).single();
    if (cErr || !comp) return { ok: false, error: 'Komponen tidak ditemukan' };

    const ahsp = (comp as any).master_ahsp;
    const hsd = (comp as any).master_hsd;
    if (!ahsp || !hsd) return { ok: false, error: 'Referensi komponen tidak lengkap' };

    if (ahsp.is_master && ahsp.is_normative) return { ok: false, error: 'AHSP Normatif tidak boleh diubah' };

    if (ahsp.project_id) {
      const access = await assertProjectAccess(user.id, ahsp.project_id, 'member');
      if (!access.ok) return { ok: false, error: access.error };
    }

    const price = Number(newPrice);
    if (!isFinite(price) || price < 0) return { ok: false, error: 'Harga harus angka >= 0' };

    if (hsd.is_project_specific) {
      const { data: hsdFull } = await admin.from('master_hsd').select('id, project_id, is_project_specific').eq('id', hsd.id).single();
      if (!hsdFull || !hsdFull.is_project_specific) return { ok: false, error: 'HSD tidak valid' };
      if (!hsdFull.project_id || hsdFull.project_id !== ahsp.project_id) return { ok: false, error: 'HSD manual milik proyek lain' };

      const { error } = await admin.from('master_hsd').update({ base_price: price, actual_price: price }).eq('id', hsd.id).eq('is_project_specific', true).eq('project_id', ahsp.project_id);
      if (error) return { ok: false, error: error.message };
      return { ok: true, mode: 'manual_updated' };
    }

    if (!ahsp.project_id) return { ok: false, error: 'Komponen master tidak bisa diubah tanpa konteks proyek' };

    const { error: ovErr } = await admin.from('project_hsd_overrides').upsert({ project_id: ahsp.project_id, hsd_id: hsd.id, override_base_price: Number(hsd.base_price || 0), override_actual_price: price }, { onConflict: 'project_id,hsd_id' });
    if (ovErr) return { ok: false, error: ovErr.message };

    return { ok: true, mode: 'override_created' };
  } catch (err: any) { return { ok: false, error: err.message }; }
}

export async function getAllMasterHSD() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return [];
  
  const orgId = user.org_id;
  if (!orgId && !user.is_super_admin) return [];

  const admin = createAdminClient();
  let q = admin.from('master_hsd').select('id, code, name, unit, base_price, actual_price, category, org_id, is_project_specific');
  
  if (user.is_super_admin) {
    // Super admin bisa lihat semua
  } else {
    q = q.or(`org_id.is.null,org_id.eq.${orgId}`);
  }
  
  q = q.or('is_project_specific.is.null,is_project_specific.eq.false').order('category', { ascending: true }).order('code', { ascending: true });

  const { data } = await q;
  return data || [];
}

export async function createManualProjectHSD(input: { projectId: string; category: 'Upah' | 'Bahan' | 'Alat'; code: string; name: string; unit: string; base_price: number; actual_price?: number; }) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false as const, error: 'Not authenticated' };
    
    const orgId = user.org_id;
    if (!orgId && !user.is_super_admin) return { ok: false as const, error: 'No organization' };

    const access = await assertProjectAccess(user.id, input.projectId, 'member');
    if (!access.ok) return { ok: false as const, error: access.error };

    const admin = createAdminClient();
    const code = String(input.code || '').trim().toUpperCase();
    const name = String(input.name || '').trim();
    const unit = String(input.unit || '').trim() || 'unit';
    const basePrice = Number(input.base_price) || 0;
    const actualPrice = Number(input.actual_price) || basePrice;

    if (!code) return { ok: false as const, error: 'Kode wajib diisi' };
    if (!name) return { ok: false as const, error: 'Nama wajib diisi' };
    
    const { data: existing } = await admin.from('master_hsd').select('id').eq('org_id', orgId).eq('project_id', input.projectId).eq('is_project_specific', true).eq('code', code).maybeSingle();
    if (existing) return { ok: false as const, error: `Kode "${code}" sudah ada di proyek ini` };

    const { data: inserted, error: insErr } = await admin.from('master_hsd').insert([{ org_id: orgId, project_id: input.projectId, code, name, unit, category: input.category, base_price: basePrice, actual_price: actualPrice, is_project_specific: true, created_by: user.id }]).select('id').single();
    if (insErr) return { ok: false as const, error: insErr.message };

    revalidateAllAffectedPaths();
    return { ok: true as const, id: inserted.id, code };
  } catch (err: any) { return { ok: false as const, error: err.message }; }
}

export async function updateProjectHSDPrice(input: { projectId: string; hsdId: string; actual_price: number; }) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false as const, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, input.projectId, 'member');
    if (!access.ok) return { ok: false as const, error: access.error };

    const admin = createAdminClient();
    const { data: hsd } = await admin.from('master_hsd').select('id, is_project_specific, project_id, base_price, actual_price').eq('id', input.hsdId).single();
    if (!hsd) return { ok: false as const, error: 'HSD tidak ditemukan' };

    const price = Number(input.actual_price) || 0;

    if (hsd.is_project_specific) {
      if (hsd.project_id !== input.projectId) return { ok: false as const, error: 'HSD milik proyek lain' };
      const { error } = await admin.from('master_hsd').update({ actual_price: price }).eq('id', input.hsdId).eq('is_project_specific', true).eq('project_id', input.projectId);
      if (error) return { ok: false as const, error: error.message };
    } else {
      const { error } = await admin.from('project_hsd_overrides').upsert({ project_id: input.projectId, hsd_id: input.hsdId, override_base_price: Number(hsd.base_price) || 0, override_actual_price: price }, { onConflict: 'project_id,hsd_id' });
      if (error) return { ok: false as const, error: error.message };
    }

    const { data: affectedTasks } = await admin.from('task_resources').select('task_id').eq('project_id', input.projectId).eq('hsd_id', input.hsdId);
    const taskIds = [...new Set((affectedTasks || []).map((x: any) => x.task_id))];

    const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
    for (const tid of taskIds) { await explodeTaskResources(tid as string); }

    revalidateAllAffectedPaths();
    return { ok: true as const, affected_tasks: taskIds.length };
  } catch (err: any) { return { ok: false as const, error: err.message }; }
}

export async function updateComponentHarsat(componentId: string, harsat: number) {
  try {
    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false as const, error: 'Not authenticated' };

    const admin = createAdminClient();
    const { data: comp, error: cErr } = await admin.from('ahsp_components').select(`id, harsat_override, master_ahsp:ahsp_id (id, is_master, is_normative, project_id)`).eq('id', componentId).single();
    if (cErr || !comp) return { ok: false as const, error: 'Komponen tidak ditemukan' };

    const ahsp = (comp as any).master_ahsp;
    if (!ahsp) return { ok: false as const, error: 'AHSP induk tidak ditemukan' };

    if (ahsp.is_master && ahsp.is_normative) return { ok: false as const, error: 'AHSP Normatif tidak boleh diubah' };

    if (ahsp.project_id) {
      const access = await assertProjectAccess(user.id, ahsp.project_id, 'member');
      if (!access.ok) return { ok: false as const, error: access.error };
    }

    const price = Number(harsat);
    if (!isFinite(price) || price < 0) return { ok: false as const, error: 'Harsat harus angka >= 0' };

    const { error } = await admin.from('ahsp_components').update({ harsat_override: price > 0 ? price : null }).eq('id', componentId);
    if (error) return { ok: false as const, error: error.message };

    const { data: affectedTasks } = await admin.from('tasks').select('id').eq('ahsp_id', ahsp.id);
    const taskIds = (affectedTasks || []).map((t: any) => t.id);

    if (taskIds.length > 0) {
      const { explodeTaskResources } = await import('@/lib/ahsp/resource-explosion');
      const BATCH = 5;
      for (let i = 0; i < taskIds.length; i += BATCH) {
        const batch = taskIds.slice(i, i + BATCH);
        await Promise.allSettled(batch.map((tid: string) => explodeTaskResources(tid)));
      }
    }

    revalidateAllAffectedPaths();
    return { ok: true as const, affected_tasks: taskIds.length };
  } catch (err: any) { return { ok: false as const, error: err.message }; }
}

