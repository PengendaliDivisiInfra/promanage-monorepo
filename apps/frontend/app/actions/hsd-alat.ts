'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProfile } from '@/lib/supabase/queries';
import {
  calculateHsdAlat,
  validateHsdAlatParams,
  batchRecalculateHsdAlat,
  getHsdAlatDetail,
} from '@/lib/ahsp/hsd-alat';
import {
  type HsdAlatParams,
  DEFAULT_HSD_ALAT_PARAMS,
} from '@/lib/ahsp/hsd-alat-types';

type ActionResult = {
  ok: boolean;
  error?: string;
  data?: any;
};

// ============================================================================
// Guard: pastikan user owner/admin di org-nya
// ============================================================================
async function assertOwnerOrAdmin(): Promise<{ orgId: string; userId: string }> {
  const profile = await getCurrentProfile();
  if (!profile?.org_id) throw new Error('User tidak punya organisasi');
  if (profile.role !== 'owner' && profile.role !== 'admin') {
    throw new Error('Hanya owner/admin yang boleh mengubah parameter HSD alat');
  }
  return { orgId: profile.org_id, userId: profile.id };
}

// ============================================================================
// 1. UPSERT - simpan/update parameter HSD alat
// ============================================================================
export async function upsertHsdAlatParams(
  hsdId: string,
  params: Partial<HsdAlatParams>
): Promise<ActionResult> {
  try {
    const { orgId } = await assertOwnerOrAdmin();
    const admin = createAdminClient();

    const { data: hsd } = await (admin.from('master_hsd') as any)
      .select('id, org_id, category, code')
      .eq('id', hsdId)
      .maybeSingle();

    if (!hsd) return { ok: false, error: 'HSD tidak ditemukan' };
    if (hsd.org_id !== orgId) return { ok: false, error: 'HSD bukan milik organisasi Anda' };
    if (hsd.category !== 'Alat') return { ok: false, error: 'HSD ini bukan kategori Alat' };

    const errors = validateHsdAlatParams(params);
    if (errors.length > 0) return { ok: false, error: errors.join('; ') };

    const result = calculateHsdAlat(params);

    const payload = {
      hsd_id: hsdId,
      ...DEFAULT_HSD_ALAT_PARAMS,
      ...params,
      calculated_hsd: result.calculated_hsd,
      last_calculated_at: new Date().toISOString(),
    };

    const existing = await getHsdAlatDetail(hsdId);

    if (existing) {
      const { error } = await (admin.from('hsd_alat_detail') as any)
        .update(payload)
        .eq('hsd_id', hsdId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await (admin.from('hsd_alat_detail') as any)
        .insert(payload);
      if (error) return { ok: false, error: error.message };
    }

    const { error: syncErr } = await (admin.from('master_hsd') as any)
      .update({ actual_price: result.calculated_hsd })
      .eq('id', hsdId);

    if (syncErr) {
      console.warn('[upsertHsdAlatParams] sync master_hsd failed:', syncErr.message);
    }

    revalidatePath('/settings/projects/[id]/hsd', 'page');
    revalidatePath('/calculator');

    return { ok: true, data: result };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 2. BATCH RECALCULATE
// ============================================================================
export async function recalculateAllHsdAlat(): Promise<{
  ok: boolean;
  processed?: number;
  skipped?: number;
  errors?: string[];
  error?: string;
}> {
  try {
    const { orgId } = await assertOwnerOrAdmin();
    const result = await batchRecalculateHsdAlat(orgId);

    revalidatePath('/settings/projects/[id]/hsd', 'page');
    revalidatePath('/calculator');

    return result;
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 3. UPSERT PROJECT OVERRIDE
// ============================================================================
export async function upsertProjectAlatOverride(
  projectId: string,
  hsdId: string,
  params: Partial<HsdAlatParams>,
  notes?: string
): Promise<ActionResult> {
  try {
    const { userId } = await assertOwnerOrAdmin();
    const admin = createAdminClient();

    const { data: member } = await (admin.from('project_members') as any)
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!member || !['owner', 'admin'].includes(member.role)) {
      return { ok: false, error: 'Anda tidak punya akses ke project ini' };
    }

    const errors = validateHsdAlatParams(params);
    if (errors.length > 0) return { ok: false, error: errors.join('; ') };

    const masterDetail = await getHsdAlatDetail(hsdId);
    const merged = {
      ...DEFAULT_HSD_ALAT_PARAMS,
      ...(masterDetail || {}),
      ...params,
    };
    const result = calculateHsdAlat(merged);

    const { error } = await (admin.from('project_hsd_alat_overrides') as any)
      .upsert(
        {
          project_id: projectId,
          hsd_id: hsdId,
          override_params: params,
          override_calculated_hsd: result.calculated_hsd,
          notes: notes || null,
          created_by: userId,
        },
        { onConflict: 'project_id,hsd_id' }
      );

    if (error) return { ok: false, error: error.message };

    revalidatePath('/settings/projects/[id]/hsd', 'page');
    revalidatePath('/calculator');

    return { ok: true, data: result };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 4. DELETE PROJECT OVERRIDE
// ============================================================================
export async function deleteProjectAlatOverride(
  projectId: string,
  hsdId: string
): Promise<ActionResult> {
  try {
    const { userId } = await assertOwnerOrAdmin();
    const admin = createAdminClient();

    const { data: member } = await (admin.from('project_members') as any)
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!member || member.role !== 'owner') {
      return { ok: false, error: 'Hanya owner project yang boleh reset override' };
    }

    const { error } = await (admin.from('project_hsd_alat_overrides') as any)
      .delete()
      .eq('project_id', projectId)
      .eq('hsd_id', hsdId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/settings/projects/[id]/hsd', 'page');
    revalidatePath('/calculator');

    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}