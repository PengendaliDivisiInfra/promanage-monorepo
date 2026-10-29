'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { getProjectHSDBook, getProjectUnitConversions } from '@/lib/ahsp/project-hsd';

// ============================================================
// GET HSD BOOK per project
// ============================================================
export async function getHSDBook(projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return null;
  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return null;
  return getProjectHSDBook(projectId);
}

// ============================================================
// UPSERT HSD OVERRIDE (satu per satu)
// ============================================================
export async function upsertHSDOverride(
  projectId: string,
  hsdId: string,
  basePrice: number,
  actualPrice: number,
  notes?: string,
) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();
    const { error } = await (admin.from('project_hsd_overrides') as any)
      .upsert([{
        project_id: projectId,
        hsd_id: hsdId,
        override_base_price: Number(basePrice) || 0,
        override_actual_price: Number(actualPrice) || 0,
        notes: notes || null,
        updated_at: new Date().toISOString(),
      }], { onConflict: 'project_id,hsd_id' });

    if (error) return { ok: false, error: error.message };

    revalidatePath(`/settings/projects/${projectId}/hsd`);
    revalidatePath('/calculator');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// BULK UPDATE (banyak HSD sekaligus — dari import CSV)
// ============================================================
export async function bulkUpsertHSDOverrides(
  projectId: string,
  rows: Array<{ code: string; base_price: number; actual_price: number }>,
) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();

    // Map kode HSD → id
    const codes = rows.map(r => r.code);
    const { data: hsdList } = await (admin.from('master_hsd') as any)
      .select('id, code').in('code', codes);

    const codeToId: Record<string, string> = {};
    (hsdList || []).forEach((h: any) => { codeToId[h.code] = h.id; });

    const payload = rows
      .filter(r => codeToId[r.code])
      .map(r => ({
        project_id: projectId,
        hsd_id: codeToId[r.code],
        override_base_price: Number(r.base_price) || 0,
        override_actual_price: Number(r.actual_price) || 0,
        updated_at: new Date().toISOString(),
      }));

    if (payload.length === 0) return { ok: false, error: 'Tidak ada kode HSD yang match' };

    const CHUNK = 200;
    for (let i = 0; i < payload.length; i += CHUNK) {
      const chunk = payload.slice(i, i + CHUNK);
      const { error } = await (admin.from('project_hsd_overrides') as any)
        .upsert(chunk, { onConflict: 'project_id,hsd_id' });
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath(`/settings/projects/${projectId}/hsd`);
    return { ok: true, updated: payload.length };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// UPSERT DENSITY OVERRIDE per project
// ============================================================
export async function upsertDensityOverride(
  projectId: string,
  fromUnit: string,
  toUnit: string,
  factor: number,
  materialType: string | null,
  notes?: string,
) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'member');
    if (!access.ok) return { ok: false, error: access.error };

    const admin = createAdminClient();
    const { error } = await (admin.from('project_unit_conversion_overrides') as any)
      .upsert([{
        project_id: projectId,
        from_unit: fromUnit,
        to_unit: toUnit,
        factor: Number(factor),
        material_type: materialType || null,
        notes: notes || null,
        updated_at: new Date().toISOString(),
      }], { onConflict: 'project_id,from_unit,to_unit,material_type' });

    if (error) return { ok: false, error: error.message };

    revalidatePath(`/settings/projects/${projectId}/units`);
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ============================================================
// GET CONVERSIONS (untuk UI density config)
// ============================================================
export async function getConversions(projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return null;
  const access = await assertProjectAccess(user.id, projectId, 'viewer');
  if (!access.ok) return null;
  return getProjectUnitConversions(projectId);
}