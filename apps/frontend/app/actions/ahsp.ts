'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { calculateHSP, MAX_OVERHEAD_PCT, MAX_SMKK_PCT } from '@/lib/ahsp/types';
import { assertProjectAccess, listUserProjectIds } from '@/lib/auth/project-access';
import { logAhspAudit, snapshotAhsp } from '@/lib/audit/logger';

// FUNGSI BANTU: Membersihkan cache di seluruh menu terkait
function revalidateAllAffectedPaths() {
  revalidatePath('/calculator');
  revalidatePath('/tasks');
  revalidatePath('/gantt');
  revalidatePath('/resources');
  revalidatePath('/dashboard');
  revalidatePath('/evm');
  revalidatePath('/reports/ipmr');
  revalidatePath('/reports/rab');
}

async function getOrgAndUser() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return { error: 'Not authenticated' as const };
  
  const adminClient = createAdminClient();
  const { data: profile } = await (adminClient.from('profiles') as any)
    .select('org_id, role').eq('id', user.id).single();
  if (!profile?.org_id) return { error: 'No organization' as const };
  return { user, orgId: profile.org_id, role: profile.role, adminClient };
}

function attachCalculations(ahspList: any[], components: any[]) {
  const grouped: Record<string, any[]> = {};
  components.forEach((c: any) => {
    if (!grouped[c.ahsp_id]) grouped[c.ahsp_id] = [];
    grouped[c.ahsp_id].push(c);
  });
  
  return ahspList.map((ahsp: any) => {
    const comps = grouped[ahsp.id] || [];
    
    // PERBAIKAN: Mengirimkan data waste_factor dan contingency ke calculateHSP
    const calc = calculateHSP(
      comps.map((c: any) => {
        const hasHarsat = c.harsat_override != null && Number(c.harsat_override) > 0;
        const baseFromHsd = Number(c.hsd?.base_price) || 0;
        const actualFromHsd = Number(c.hsd?.actual_price) || baseFromHsd;
        return {
          coefficient: Number(c.coefficient) || 0,
          base_price: hasHarsat ? Number(c.harsat_override) : baseFromHsd,
          actual_price: hasHarsat ? Number(c.harsat_override) : actualFromHsd,
          waste_factor_pct: c.waste_factor_pct != null ? Number(c.waste_factor_pct) : 3.0,
          category: c.component_type,
        };
      }),
      Number(ahsp.overhead_pct) || 10,
      Number(ahsp.smkk_pct) || 0,
      Number(ahsp.contingency_pct) || 0 // Asumsi ada kolom ini di master_ahsp, atau fallback 0
    );
    
    return { ...ahsp, components: comps, ...calc };
  });
}

export async function listMasterAHSP() {
  const ctx = await getOrgAndUser();
  if ('error' in ctx) return [];
  const { adminClient } = ctx;

  const { data: ahspList } = await (adminClient.from('master_ahsp') as any)
    .select('*').eq('is_master', true)
    .order('ahsp_code', { ascending: true });
  if (!ahspList || ahspList.length === 0) return [];

  const ahspIds = ahspList.map((a: any) => a.id);
  const { data: components } = await (adminClient.from('ahsp_components') as any)
    .select('id, ahsp_id, hsd_id, component_type, coefficient, harsat_override, hsd:master_hsd(id, code, name, unit, base_price, actual_price, category)')
    .in('ahsp_id', ahspIds);
  return attachCalculations(ahspList, components || []);
}

export async function listWorkingAHSP(projectId?: string) {
  const ctx = await getOrgAndUser();
  if ('error' in ctx) return [];
  const { user, adminClient } = ctx;

  if (!projectId) return [];

  const access = await assertProjectAccess(user.id, projectId, 'member');
  if (!access.ok) return [];

  const { data: ahspList } = await (adminClient.from('master_ahsp') as any)
    .select('*')
    .eq('is_master', false)
    .eq('project_id', projectId)
    .order('ahsp_code', { ascending: true });
    
  if (!ahspList || ahspList.length === 0) return [];

  const ahspIds = ahspList.map((a: any) => a.id);
  const { data: components } = await (adminClient.from('ahsp_components') as any)
    .select('id, ahsp_id, hsd_id, component_type, coefficient, harsat_override, hsd:master_hsd(id, code, name, unit, base_price, actual_price, category)')
    .in('ahsp_id', ahspIds);
  return attachCalculations(ahspList, components || []);
}

export async function duplicateAHSP(sourceId: string, projectId: string) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { orgId, user, adminClient } = ctx;

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const { data: src } = await (adminClient.from('master_ahsp') as any)
      .select('*').eq('id', sourceId).eq('org_id', orgId).single();
    if (!src) return { ok: false, error: 'AHSP sumber tidak ditemukan' };
    
    if (!src.is_master && src.project_id === projectId) {
      return { ok: false, error: 'AHSP ini sudah ada di proyek tujuan' };
    }

    const { data: proj } = await (adminClient.from('projects') as any)
      .select('id, code, name').eq('id', projectId).eq('org_id', orgId).single();
    if (!proj) return { ok: false, error: 'Proyek tidak ditemukan' };

    const baseCode = `${src.ahsp_code}-${proj.code}`;
    let newCode = baseCode; let suffix = 1;
    while (true) {
      const { data: existing } = await (adminClient.from('master_ahsp') as any)
        .select('id').eq('org_id', orgId).eq('ahsp_code', newCode).maybeSingle();
      if (!existing) break;
      suffix++;
      newCode = `${baseCode}-${String(suffix).padStart(2, '0')}`;
      if (suffix > 99) return { ok: false, error: 'Terlalu banyak duplikat' };
    }

    const { data: inserted, error: insErr } = await (adminClient.from('master_ahsp') as any)
      .insert([{
        org_id: orgId, ahsp_code: newCode,
        description: src.description, unit: src.unit, sda_category: src.sda_category,
        overhead_pct: src.overhead_pct, smkk_pct: src.smkk_pct,
        regulation_ref: src.regulation_ref, regulation_version: src.regulation_version,
        version: 1, is_template: false, is_normative: false, is_master: false,
        parent_ahsp_id: sourceId, working_owner_id: user.id,
        project_id: projectId, project_label: proj.name,
      }])
      .select('id').single();

    if (insErr || !inserted) return { ok: false, error: insErr?.message || 'Insert gagal' };

    const { data: srcComps } = await (adminClient.from('ahsp_components') as any)
      .select('hsd_id, component_type, coefficient').eq('ahsp_id', sourceId);
    if (srcComps && srcComps.length > 0) {
      const newComps = srcComps.map((c: any) => ({
        ahsp_id: inserted.id, hsd_id: c.hsd_id,
        component_type: c.component_type, coefficient: c.coefficient,
      }));
      const { error: compErr } = await (adminClient.from('ahsp_components') as any).insert(newComps);
      if (compErr) return { ok: false, error: `Copy komponen gagal: ${compErr.message}` };
    }

    logAhspAudit({
      ahspId: inserted.id,
      action: 'CREATE',
      changedBy: user.id,
      oldValue: { source_ahsp_id: sourceId, source_code: src.ahsp_code },
      newValue: snapshotAhsp({ ...src, id: inserted.id, ahsp_code: newCode, is_master: false, parent_ahsp_id: sourceId }),
    });

    // REVALIDASI SEMUA MENU TERKAIT
    revalidateAllAffectedPaths();
    return { ok: true, id: inserted.id, new_code: newCode };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function deleteWorkingAHSP(id: string) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { user, adminClient } = ctx;

    const { data: target, error: getErr } = await (adminClient.from('master_ahsp') as any)
      .select('*').eq('id', id).single();
    if (getErr || !target) return { ok: false, error: 'AHSP tidak ditemukan' };
    if (target.is_master) return { ok: false, error: 'Master AHSP tidak bisa dihapus dari sini' };

    let allowed = target.working_owner_id === user.id;
    if (!allowed && target.project_id) {
      const access = await assertProjectAccess(user.id, target.project_id, 'member');
      allowed = access.ok;
    }
    if (!allowed) return { ok: false, error: 'Tidak punya akses hapus working copy ini' };

    const { count: taskCount } = await (adminClient.from('tasks') as any)
      .select('id', { count: 'exact', head: true })
      .eq('ahsp_id', id);

    await (adminClient.from('ahsp_components') as any).delete().eq('ahsp_id', id);

    const { error } = await (adminClient.from('master_ahsp') as any).delete().eq('id', id);
    if (error) return { ok: false, error: error.message };

    logAhspAudit({
      ahspId: id,
      action: 'DELETE',
      changedBy: user.id,
      oldValue: snapshotAhsp(target),
      newValue: null,
    });

    revalidateAllAffectedPaths();
    return { ok: true, taskCount: taskCount || 0 };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

async function assertComponentEdit(userId: string, componentId: string) {
  const admin = createAdminClient();
  const { data: comp } = await (admin.from('ahsp_components') as any)
    .select('id, master_ahsp:ahsp_id (id, ahsp_code, is_master, is_normative, project_id)')
    .eq('id', componentId).single();
  if (!comp) return { ok: false as const, error: 'Komponen tidak ditemukan' };

  const parent = (comp as any).master_ahsp;
  if (!parent) return { ok: false as const, error: 'AHSP induk tidak ditemukan' };

  if (parent.is_master) {
    if (parent.is_normative) {
      return { ok: false as const, error: `AHSP "${parent.ahsp_code}" bersifat Normatif - duplikat dulu untuk proyek` };
    }
    return { ok: true as const, parent };
  }

  const access = await assertProjectAccess(userId, parent.project_id, 'member');
  if (!access.ok) return { ok: false as const, error: access.error };
  return { ok: true as const, parent };
}

export async function addAHSPComponent(ahspId: string, hsdId: string, coefficient: number) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { orgId, user, adminClient } = ctx;

    const { data: ahsp } = await (adminClient.from('master_ahsp') as any)
      .select('id, is_master, is_normative, project_id').eq('id', ahspId).eq('org_id', orgId).single();
    if (!ahsp) return { ok: false, error: 'AHSP tidak ditemukan' };
    if (ahsp.is_master && ahsp.is_normative) return { ok: false, error: 'AHSP master Normatif - duplikat dulu' };
    if (!ahsp.is_master) {
      const access = await assertProjectAccess(user.id, ahsp.project_id, 'member');
      if (!access.ok) return { ok: false, error: access.error };
    }

    const { data: hsd } = await (adminClient.from('master_hsd') as any).select('category').eq('id', hsdId).single();
    if (!hsd) return { ok: false, error: 'HSD tidak ditemukan' };

    const { error } = await (adminClient.from('ahsp_components') as any).insert([{
      ahsp_id: ahspId, hsd_id: hsdId,
      component_type: hsd.category, coefficient: Number(coefficient) || 0,
    }]);
    if (error) return { ok: false, error: error.message };

    logAhspAudit({
      ahspId,
      action: 'UPDATE',
      changedBy: user.id,
      oldValue: null,
      newValue: { added_component: { hsd_id: hsdId, component_type: hsd.category, coefficient: Number(coefficient) || 0 } },
    });

    revalidateAllAffectedPaths();
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function removeAHSPComponent(componentId: string) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { user } = ctx;

    const check = await assertComponentEdit(user.id, componentId);
    if (!check.ok) return { ok: false, error: check.error };

    const admin = createAdminClient();
    const { data: snapshot } = await (admin.from('ahsp_components') as any)
      .select('hsd_id, component_type, coefficient').eq('id', componentId).single();

    const { error } = await (admin.from('ahsp_components') as any).delete().eq('id', componentId);
    if (error) return { ok: false, error: error.message };

    logAhspAudit({
      ahspId: check.parent.id,
      action: 'UPDATE',
      changedBy: user.id,
      oldValue: { removed_component: snapshot },
      newValue: null,
    });

    revalidateAllAffectedPaths();
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateAHSPComponent(componentId: string, newCoefficient: number) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { user } = ctx;

    const check = await assertComponentEdit(user.id, componentId);
    if (!check.ok) return { ok: false, error: check.error };

    const coef = Number(newCoefficient);
    if (!isFinite(coef) || coef < 0) return { ok: false, error: 'Koefisien harus angka >= 0' };

    const admin = createAdminClient();
    const { data: before } = await (admin.from('ahsp_components') as any)
      .select('coefficient').eq('id', componentId).single();

    const { error } = await (admin.from('ahsp_components') as any)
      .update({ coefficient: coef }).eq('id', componentId);
    if (error) return { ok: false, error: error.message };

    logAhspAudit({
      ahspId: check.parent.id,
      action: 'UPDATE',
      changedBy: user.id,
      oldValue: { coefficient: before?.coefficient },
      newValue: { coefficient: coef },
    });

    revalidateAllAffectedPaths();
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function createAHSP(formData: FormData) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { orgId, user, adminClient } = ctx;

    const projectId = String(formData.get('project_id') || '').trim();
    if (!projectId) return { ok: false, error: 'Proyek wajib dipilih' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const { data: proj } = await (adminClient.from('projects') as any)
      .select('id, code, name').eq('id', projectId).eq('org_id', orgId).single();
    if (!proj) return { ok: false, error: 'Proyek tidak ditemukan' };

    const overheadRaw = Number(formData.get('overhead_pct')) || 10;
    const smkkRaw = Number(formData.get('smkk_pct')) || 0;
    const volumeRaw = formData.get('volume');
    const volume = volumeRaw ? Number(volumeRaw) : null;

    const payload = {
      org_id: orgId,
      ahsp_code: String(formData.get('ahsp_code') || '').trim(),
      description: String(formData.get('description') || '').trim(),
      unit: String(formData.get('unit') || '').trim(),
      sda_category: (formData.get('sda_category') as string) || null,
      overhead_pct: Math.min(overheadRaw, MAX_OVERHEAD_PCT),
      smkk_pct: Math.min(smkkRaw, MAX_SMKK_PCT),
      regulation_ref: 'SE DJBK No. 47/SE/Dk/2026',
      notes: (formData.get('notes') as string) || null,
      is_master: false,
      is_normative: false,
      is_template: false,
      parent_ahsp_id: null,
      working_owner_id: user.id,
      project_id: projectId,
      project_label: proj.name,
      version: 1,
      volume,
      volume_unit: String(formData.get('volume_unit') || '').trim() || null,
    };

    if (!payload.ahsp_code || !payload.description || !payload.unit) {
      return { ok: false, error: 'Kode, Deskripsi, dan Satuan wajib diisi' };
    }

    const { data, error } = await (adminClient.from('master_ahsp') as any)
      .insert([payload]).select('id').single();
    if (error) {
      if (error.code === '23505') return { ok: false, error: `Kode AHSP "${payload.ahsp_code}" sudah dipakai di proyek ini.` };
      return { ok: false, error: error.message };
    }

    logAhspAudit({
      ahspId: data.id,
      action: 'CREATE',
      changedBy: user.id,
      oldValue: null,
      newValue: snapshotAhsp({ ...payload, id: data.id }),
    });

    revalidateAllAffectedPaths();
    return { ok: true, id: data.id };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function deleteAHSP(id: string) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { user, adminClient } = ctx;

    const { data: target } = await (adminClient.from('master_ahsp') as any)
      .select('*').eq('id', id).single();

    const { error } = await (adminClient.from('master_ahsp') as any).delete().eq('id', id);
    if (error) return { ok: false, error: error.message };

    if (target) {
      logAhspAudit({
        ahspId: id,
        action: 'DELETE',
        changedBy: user.id,
        oldValue: snapshotAhsp(target),
        newValue: null,
      });
    }

    revalidateAllAffectedPaths();
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function createWorkingAHSP(formData: FormData) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { orgId, user, adminClient } = ctx;

    const projectId = String(formData.get('project_id') || '').trim();
    if (!projectId) return { ok: false, error: 'Proyek wajib dipilih' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const ahspCodeRaw = String(formData.get('ahsp_code') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const unit = String(formData.get('unit') || '').trim();

    if (!description || !unit) {
      return { ok: false, error: 'Deskripsi dan Satuan wajib diisi' };
    }

    const ahspCode = ahspCodeRaw || `CUSTOM-${Date.now().toString(36).toUpperCase()}`;

    const { data: existing } = await (adminClient.from('master_ahsp') as any)
      .select('id').eq('org_id', orgId).eq('project_id', projectId)
      .eq('ahsp_code', ahspCode).maybeSingle();
    if (existing) {
      return { ok: false, error: `Kode "${ahspCode}" sudah ada di proyek ini` };
    }

    const { data: proj } = await (adminClient.from('projects') as any)
      .select('id, code, name').eq('id', projectId).eq('org_id', orgId).single();
    if (!proj) return { ok: false, error: 'Proyek tidak ditemukan' };

    const overheadRaw = Number(formData.get('overhead_pct')) || 10;
    const volumeRaw = formData.get('volume');
    const volume = volumeRaw ? Number(volumeRaw) : null;
    const volumeUnit = String(formData.get('volume_unit') || '').trim() || null;
    const relatedAhspCode = String(formData.get('related_ahsp_code') || '').trim() || null;

    const payload = {
      org_id: orgId,
      ahsp_code: ahspCode,
      description,
      unit,
      sda_category: (formData.get('sda_category') as string) || null,
      overhead_pct: Math.min(overheadRaw, MAX_OVERHEAD_PCT),
      smkk_pct: 0,
      regulation_ref: 'SE DJBK No. 47/SE/Dk/2026',
      notes: (formData.get('notes') as string) || null,
      version: 1,
      is_template: false,
      is_normative: false,
      is_master: false,
      parent_ahsp_id: null,
      working_owner_id: user.id,
      project_id: projectId,
      project_label: proj.name,
      volume,
      volume_unit: volumeUnit,
      related_ahsp_code: relatedAhspCode,
    };

    const { data: inserted, error } = await (adminClient.from('master_ahsp') as any)
      .insert([payload]).select('id, ahsp_code').single();
    if (error) return { ok: false, error: error.message };

    const componentsRaw = String(formData.get('components') || '[]');
    let components: any[] = [];
    try { components = JSON.parse(componentsRaw); } catch { components = []; }

    if (components.length > 0) {
      const manualComps = components.filter((c) => c.is_manual);
      const existingComps = components.filter((c) => !c.is_manual && c.hsd_id);

      const seen = new Set<string>();
      for (const c of existingComps) {
        if (seen.has(c.hsd_id)) {
          await (adminClient.from('master_ahsp') as any).delete().eq('id', inserted.id);
          return { ok: false, error: 'HSD duplikat dalam satu AHSP' };
        }
        seen.add(c.hsd_id);
      }

      const manualHsdIds: Record<number, string> = {};
      for (let i = 0; i < manualComps.length; i++) {
        const mc = manualComps[i];
        if (!mc.manual_name || !mc.manual_unit || !mc.manual_price) {
          await (adminClient.from('master_ahsp') as any).delete().eq('id', inserted.id);
          return { ok: false, error: 'Komponen manual wajib isi nama, satuan, dan harga' };
        }

        const prefix = mc.component_type === 'Upah' ? 'L' : mc.component_type === 'Bahan' ? 'M' : 'E';
        let code = String(mc.manual_code || '').trim();
        if (!code) {
          const { data: lastHsd } = await (adminClient.from('master_hsd') as any)
            .select('code').eq('org_id', orgId).eq('project_id', projectId)
            .eq('is_project_specific', true)
            .like('code', `${prefix}-%`)
            .order('code', { ascending: false }).limit(1).maybeSingle();

          let nextNum = 1;
          if (lastHsd?.code) {
            const m = lastHsd.code.match(/-(\d+)$/);
            if (m) nextNum = parseInt(m[1], 10) + 1;
          }
          code = `${prefix}-${String(nextNum).padStart(3, '0')}`;
        }

        const { data: newHsd, error: hsdErr } = await (adminClient.from('master_hsd') as any)
          .insert([{
            org_id: orgId,
            project_id: projectId,
            code,
            name: mc.manual_name,
            unit: mc.manual_unit,
            category: mc.component_type,
            base_price: Number(mc.manual_price) || 0,
            actual_price: Number(mc.manual_price) || 0,
            is_project_specific: true,
            created_by: user.id,
          }])
          .select('id').single();

        if (hsdErr || !newHsd) {
          await (adminClient.from('master_ahsp') as any).delete().eq('id', inserted.id);
          return { ok: false, error: `Gagal simpan HSD manual: ${hsdErr?.message || 'unknown'}` };
        }

        manualHsdIds[i] = newHsd.id;
      }

      const rows = [
        ...manualComps.map((c, i) => ({
          ahsp_id: inserted.id,
          hsd_id: manualHsdIds[i],
          component_type: c.component_type,
          coefficient: Number(c.coefficient) || 0,
        })),
        ...existingComps.map((c) => ({
          ahsp_id: inserted.id,
          hsd_id: c.hsd_id,
          component_type: c.component_type,
          coefficient: Number(c.coefficient) || 0,
        })),
      ];

      const { error: compErr } = await (adminClient.from('ahsp_components') as any).insert(rows);
      if (compErr) {
        await (adminClient.from('master_ahsp') as any).delete().eq('id', inserted.id);
        return { ok: false, error: `Gagal simpan komponen: ${compErr.message}` };
      }
    }

    logAhspAudit({
      ahspId: inserted.id,
      action: 'CREATE',
      changedBy: user.id,
      oldValue: null,
      newValue: snapshotAhsp({ ...payload, id: inserted.id }),
    });

    revalidateAllAffectedPaths();
    return { ok: true, id: inserted.id, ahsp_code: inserted.ahsp_code };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function bulkDuplicateAHSP(
  projectId: string,
  masterAhspIds: string[]
): Promise<{ ok: boolean; count?: number; error?: string }> {
  try {
    if (!projectId || !masterAhspIds || masterAhspIds.length === 0) {
      return { ok: false, error: 'Parameter tidak valid' };
    }

    const session = await auth();
    const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();

    const { data: proj } = await (admin.from('projects') as any)
      .select('id, code, name').eq('id', projectId).single();
    if (!proj) return { ok: false, error: 'Proyek tidak ditemukan' };

    const { data: masters } = await (admin.from('master_ahsp') as any)
      .select('*')
      .in('id', masterAhspIds);

    if (!masters || masters.length === 0) {
      return { ok: false, error: 'Master AHSP tidak ditemukan' };
    }

    const { data: components } = await (admin.from('ahsp_components') as any)
      .select('*')
      .in('ahsp_id', masterAhspIds);

    const componentsByAhsp: Record<string, any[]> = {};
    (components || []).forEach((c: any) => {
      if (!componentsByAhsp[c.ahsp_id]) componentsByAhsp[c.ahsp_id] = [];
      componentsByAhsp[c.ahsp_id].push(c);
    });

    let successCount = 0;
    const errors: string[] = [];

    for (const master of masters) {
      const { data: existing } = await (admin.from('master_ahsp') as any)
        .select('id')
        .eq('parent_ahsp_id', master.id)
        .eq('project_id', projectId)
        .maybeSingle();

      if (existing) continue;

      const { data: newAhsp, error: insertErr } = await (admin.from('master_ahsp') as any)
        .insert({
          org_id: master.org_id,
          ahsp_code: master.ahsp_code,
          description: master.description,
          unit: master.unit,
          sda_category: master.sda_category,
          overhead_pct: master.overhead_pct || 0,
          smkk_pct: master.smkk_pct || 0,
          is_normative: master.is_normative,
          is_master: false,
          parent_ahsp_id: master.id,
          working_owner_id: user.id,
          project_id: projectId,
          project_label: proj.name,
          version: 1,
          regulation_version: master.regulation_version,
        })
        .select('id')
        .single();

      if (insertErr || !newAhsp) {
        errors.push('[' + master.ahsp_code + '] ' + (insertErr?.message || 'insert failed'));
        continue;
      }

      const comps = componentsByAhsp[master.id] || [];
      if (comps.length > 0) {
        const newComps = comps.map((c: any) => ({
          ahsp_id: newAhsp.id,
          component_type: c.component_type,
          hsd_id: c.hsd_id,
          coefficient: c.coefficient,
        }));
        const { error: compErr } = await (admin.from('ahsp_components') as any).insert(newComps);
        if (compErr) {
          errors.push('[' + master.ahsp_code + '] komponen: ' + compErr.message);
          await (admin.from('master_ahsp') as any).delete().eq('id', newAhsp.id);
          continue;
        }
      }

      successCount++;
    }

    revalidateAllAffectedPaths();

    if (successCount === 0 && errors.length > 0) {
      return { ok: false, count: 0, error: errors[0] };
    }

    return { ok: true, count: successCount };
  } catch (err: any) {
    console.error('[bulkDuplicateAHSP]', err);
    return { ok: false, error: err?.message || 'Unknown error' };
  }
}

export async function updateAHSPEstimated(
  ahspId: string,
  input: { estimated: boolean; estimated_from?: string | null }
) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { user, adminClient } = ctx;

    const { data: row, error: getErr } = await (adminClient.from('master_ahsp') as any)
      .select('id, is_master, project_id, estimated, estimated_from')
      .eq('id', ahspId)
      .single();

    if (getErr || !row) return { ok: false, error: 'AHSP tidak ditemukan' };
    if (row.is_master) return { ok: false, error: 'Master AHSP tidak bisa diubah dari sini' };

    let allowed = false;
    if (row.project_id) {
      const access = await assertProjectAccess(user.id, row.project_id, 'member');
      allowed = access.ok;
    }
    if (!allowed) return { ok: false, error: 'Tidak punya akses ubah AHSP ini' };

    const estimated = !!input.estimated;
    const source = estimated
      ? (input.estimated_from && input.estimated_from.trim()) || 'Manual entry'
      : null;

    const { error } = await (adminClient.from('master_ahsp') as any)
      .update({ estimated, estimated_from: source })
      .eq('id', ahspId);

    if (error) return { ok: false, error: error.message };

    logAhspAudit({
      ahspId,
      action: 'UPDATE',
      changedBy: user.id,
      oldValue: { estimated: row.estimated, estimated_from: row.estimated_from },
      newValue: { estimated, estimated_from: source },
    });

    revalidateAllAffectedPaths();
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function addManualAHSPComponent(input: {
  ahspId: string;
  component_type: 'Upah' | 'Bahan' | 'Alat';
  hsd_code: string;
  hsd_name: string;
  hsd_unit: string;
  hsd_price: number;
  coefficient: number;
}) {
  try {
    const ctx = await getOrgAndUser();
    if ('error' in ctx) return { ok: false, error: ctx.error };
    const { orgId, user, adminClient } = ctx;

    const { data: ahsp } = await (adminClient.from('master_ahsp') as any)
      .select('id, is_master, is_normative, project_id').eq('id', input.ahspId).single();
    if (!ahsp) return { ok: false, error: 'AHSP tidak ditemukan' };
    if (ahsp.is_master && ahsp.is_normative) {
      return { ok: false, error: 'AHSP master Normatif tidak boleh diubah' };
    }
    if (!ahsp.project_id) return { ok: false, error: 'AHSP tidak punya project context' };

    const access = await assertProjectAccess(user.id, ahsp.project_id, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const code = String(input.hsd_code || '').trim().toUpperCase();
    const name = String(input.hsd_name || '').trim();
    const unit = String(input.hsd_unit || '').trim() || 'unit';
    const price = Number(input.hsd_price) || 0;
    const coef = Number(input.coefficient) || 0;

    if (!code) return { ok: false, error: 'Kode HSD wajib diisi' };
    if (!name) return { ok: false, error: 'Nama HSD wajib diisi' };
    if (coef <= 0) return { ok: false, error: 'Koefisien harus > 0' };
    if (!['Upah', 'Bahan', 'Alat'].includes(input.component_type)) {
      return { ok: false, error: 'Kategori tidak valid' };
    }

    const { data: existing } = await (adminClient.from('master_hsd') as any)
      .select('id')
      .eq('org_id', orgId)
      .eq('project_id', ahsp.project_id)
      .eq('is_project_specific', true)
      .eq('code', code)
      .maybeSingle();

    let hsdId: string;
    if (existing) {
      hsdId = existing.id;
    } else {
      const { data: newHsd, error: hsdErr } = await (adminClient.from('master_hsd') as any)
        .insert([{
          org_id: orgId,
          project_id: ahsp.project_id,
          code,
          name,
          unit,
          category: input.component_type,
          base_price: price,
          actual_price: price,
          is_project_specific: true,
          created_by: user.id,
        }])
        .select('id').single();
      if (hsdErr) return { ok: false, error: hsdErr.message };
      hsdId = newHsd.id;
    }

    const { data: existingComp } = await (adminClient.from('ahsp_components') as any)
      .select('id').eq('ahsp_id', input.ahspId).eq('hsd_id', hsdId).maybeSingle();
    if (existingComp) {
      return { ok: false, error: 'HSD ini sudah dipakai di AHSP ini' };
    }

    const { error: compErr } = await (adminClient.from('ahsp_components') as any)
      .insert([{
        ahsp_id: input.ahspId,
        hsd_id: hsdId,
        component_type: input.component_type,
        coefficient: coef,
      }]);
    if (compErr) return { ok: false, error: compErr.message };

    logAhspAudit({
      ahspId: input.ahspId,
      action: 'UPDATE',
      changedBy: user.id,
      oldValue: null,
      newValue: { manual_component: { code, name, unit, price, coef, type: input.component_type } },
    });

    revalidateAllAffectedPaths();
    return { ok: true, hsd_id: hsdId, code };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}