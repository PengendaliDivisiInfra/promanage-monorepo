'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProfile } from '@/lib/supabase/queries';
import {
  calculateHeadLoss,
  buildSystemCurve,
  findOperatingPoint,
} from '@/lib/pompa/head-loss';
import {
  type HeadLossInput,
  type PompaData,
  type PipaSegmen,
  type FittingItem,
  type FluidaData,
  type StaticHeadData,
} from '@/lib/pompa/types';

type ActionResult = {
  ok: boolean;
  error?: string;
  data?: any;
};

// ============================================================================
// Guard: user harus member project
// ============================================================================
async function assertProjectAccess(projectId: string): Promise<{ userId: string }> {
  const profile = await getCurrentProfile();
  if (!profile?.id) throw new Error('User tidak terautentikasi');

  const admin = createAdminClient();
  const { data: member } = await (admin.from('project_members') as any)
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', profile.id)
    .maybeSingle();

  if (!member) throw new Error('Anda tidak punya akses ke project ini');
  return { userId: profile.id };
}

// ============================================================================
// 1. LIST simulasi per project
// ============================================================================
export async function listPompaSimulasi(projectId: string): Promise<ActionResult> {
  try {
    await assertProjectAccess(projectId);
    const admin = createAdminClient();

    const { data, error } = await (admin.from('pompa_simulasi') as any)
      .select('id, nama, deskripsi, created_at, updated_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) return { ok: false, error: error.message };
    return { ok: true, data: data || [] };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 2. GET detail simulasi
// ============================================================================
export async function getPompaSimulasi(id: string): Promise<ActionResult> {
  try {
    const admin = createAdminClient();
    const { data } = await (admin.from('pompa_simulasi') as any)
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!data) return { ok: false, error: 'Simulasi tidak ditemukan' };
    await assertProjectAccess(data.project_id);
    return { ok: true, data };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 3. HITUNG head loss (preview, tidak simpan)
// ============================================================================
export async function hitungHeadLoss(
  input: HeadLossInput
): Promise<ActionResult> {
  try {
    const result = calculateHeadLoss(input);
    return { ok: true, data: result };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 4. BUILD system curve + operating point
// ============================================================================
export async function buildCurveAndOperatingPoint(
  input: Omit<HeadLossInput, 'debit'>,
  qMax: number = 200,
  nPoints: number = 20
): Promise<ActionResult> {
  try {
    const systemCurve = buildSystemCurve(input, qMax, nPoints);
    const operatingPoint = findOperatingPoint(systemCurve, input.pompa);

    return {
      ok: true,
      data: { systemCurve, operatingPoint },
    };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 5. UPSERT simulasi
// ============================================================================
export async function upsertPompaSimulasi(
  id: string | null,
  projectId: string,
  payload: {
    nama: string;
    deskripsi?: string;
    pompa: PompaData;
    pipa: PipaSegmen[];
    fitting: FittingItem[];
    fluida: FluidaData;
    static_head: StaticHeadData;
    hasil?: any;
  }
): Promise<ActionResult> {
  try {
    const { userId } = await assertProjectAccess(projectId);
    const admin = createAdminClient();

    const row: any = {
      project_id: projectId,
      nama: payload.nama,
      deskripsi: payload.deskripsi || null,
      pompa_data: payload.pompa,
      pipa_data: payload.pipa,
      fitting_data: payload.fitting,
      fluida_data: payload.fluida,
      static_head: payload.static_head,
      hasil: payload.hasil || null,
      created_by: userId,
    };

    if (id) {
      const { error } = await (admin.from('pompa_simulasi') as any)
        .update(row)
        .eq('id', id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { data, error } = await (admin.from('pompa_simulasi') as any)
        .insert(row)
        .select('id')
        .single();
      if (error) return { ok: false, error: error.message };
      revalidatePath('/reports/pompa/[projectId]', 'page');
      return { ok: true, data: { id: data.id } };
    }

    revalidatePath('/reports/pompa/[projectId]', 'page');
    return { ok: true, data: { id } };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// ============================================================================
// 6. DELETE simulasi
// ============================================================================
export async function deletePompaSimulasi(id: string): Promise<ActionResult> {
  try {
    const admin = createAdminClient();
    const { data: sim } = await (admin.from('pompa_simulasi') as any)
      .select('project_id')
      .eq('id', id)
      .maybeSingle();

    if (!sim) return { ok: false, error: 'Simulasi tidak ditemukan' };
    await assertProjectAccess(sim.project_id);

    const { error } = await (admin.from('pompa_simulasi') as any)
      .delete()
      .eq('id', id);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/reports/pompa/[projectId]', 'page');
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}