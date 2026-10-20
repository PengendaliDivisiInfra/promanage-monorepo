'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentProfile } from '@/lib/supabase/queries';
import {
  calculateProduktivitas,
  validateProduktivitasInput,
  listAlatProduktivitas,
  getAlatProduktivitas,
  buildAHSPFromProduktivitas,
  buildInputFromAlat,
} from '@/lib/alat/produktivitas';
import {
  type ProduktivitasInput,
  type AlatProduktivitasRow,
} from '@/lib/alat/types';

type ActionResult = {
  ok: boolean;
  error?: string;
  data?: any;
};

async function assertOwnerOrAdmin(): Promise<{ orgId: string; userId: string }> {
  const profile = await getCurrentProfile();
  if (!profile?.org_id) throw new Error('User tidak punya organisasi');
  if (profile.role !== 'owner' && profile.role !== 'admin') {
    throw new Error('Hanya owner/admin yang boleh mengelola alat produktivitas');
  }
  return { orgId: profile.org_id, userId: profile.id };
}

// 1. LIST
export async function listAlat(): Promise<{
  ok: boolean;
  data?: AlatProduktivitasRow[];
  error?: string;
}> {
  try {
    const profile = await getCurrentProfile();
    if (!profile?.org_id) return { ok: false, error: 'User tidak punya organisasi' };
    const data = await listAlatProduktivitas(profile.org_id);
    return { ok: true, data };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// 2. HITUNG (preview)
export async function hitungProduktivitas(
  input: Partial<ProduktivitasInput>
): Promise<ActionResult> {
  try {
    const errors = validateProduktivitasInput(input);
    if (errors.length > 0) return { ok: false, error: errors.join('; ') };

    const result = calculateProduktivitas(input);
    return { ok: true, data: result };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// 3. UPSERT alat
export async function upsertAlat(
  alatId: string | null,
  payload: Partial<AlatProduktivitasRow>
): Promise<ActionResult> {
  try {
    const { orgId } = await assertOwnerOrAdmin();
    const admin = createAdminClient();

    const data: any = {
      org_id: orgId,
      kategori: payload.kategori,
      nama: payload.nama,
      deskripsi: payload.deskripsi || null,
      kapasitas_bucket: payload.kapasitas_bucket || 0,
      cycle_time_detik: payload.cycle_time_detik || 0,
      cycle_time_menit: payload.cycle_time_menit || 0,
      fill_factor_default: payload.fill_factor_default || 0.8,
      efisiensi_default: payload.efisiensi_default || 0.83,
      swell_factor_default: payload.swell_factor_default || 0.8,
      blade_height: payload.blade_height || 0,
      blade_length: payload.blade_length || 0,
      roller_width: payload.roller_width || 0,
      roller_speed: payload.roller_speed || 0,
      layer_thickness: payload.layer_thickness || 0,
      n_passes: payload.n_passes || 1,
      grader_speed: payload.grader_speed || 0,
      effective_width: payload.effective_width || 0,
      overlap_width: payload.overlap_width || 0,
      pump_debit: payload.pump_debit || 0,
      hsd_id: payload.hsd_id || null,
      catatan: payload.catatan || null,
      is_active: payload.is_active ?? true,
      display_order: payload.display_order ?? 100,
    };

    if (alatId) {
      const { error } = await (admin.from('master_alat_produktivitas') as any)
        .update(data)
        .eq('id', alatId)
        .eq('org_id', orgId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await (admin.from('master_alat_produktivitas') as any)
        .insert(data);
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath('/calculator/alat');
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// 4. DELETE
export async function deleteAlat(alatId: string): Promise<ActionResult> {
  try {
    const { orgId } = await assertOwnerOrAdmin();
    const admin = createAdminClient();

    const { error } = await (admin.from('master_alat_produktivitas') as any)
      .delete()
      .eq('id', alatId)
      .eq('org_id', orgId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/calculator/alat');
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// 5. PREVIEW AHSP
export async function previewAHSP(
  alatId: string,
  input: Partial<ProduktivitasInput>,
  opts: {
    hsd_upah_operator_id?: string;
    hsd_bahan_bakar_id?: string;
    hsd_pelumas_id?: string;
  }
): Promise<ActionResult> {
  try {
    const profile = await getCurrentProfile();
    if (!profile?.org_id) return { ok: false, error: 'User tidak punya organisasi' };

    const alat = await getAlatProduktivitas(alatId);
    if (!alat) return { ok: false, error: 'Alat tidak ditemukan' };

    const errors = validateProduktivitasInput(input);
    if (errors.length > 0) return { ok: false, error: errors.join('; ') };

    const produktivitas = calculateProduktivitas(input);
    const preview = buildAHSPFromProduktivitas({
      alat,
      produktivitas,
      hsd_upah_operator_id: opts.hsd_upah_operator_id,
      hsd_bahan_bakar_id: opts.hsd_bahan_bakar_id,
      hsd_pelumas_id: opts.hsd_pelumas_id,
    });

    return { ok: true, data: { preview, produktivitas } };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}

// 6. GET INPUT DEFAULT dari alat
export async function getInputFromAlat(alatId: string): Promise<ActionResult> {
  try {
    const alat = await getAlatProduktivitas(alatId);
    if (!alat) return { ok: false, error: 'Alat tidak ditemukan' };
    const input = buildInputFromAlat(alat);
    return { ok: true, data: input };
  } catch (e: any) {
    return { ok: false, error: e.message || 'Terjadi kesalahan' };
  }
}