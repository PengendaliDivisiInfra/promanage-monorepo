'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { diffBaselineSlots } from './baseline-compare';
import type {
  BaselineChangeRow,
  BaselineChangeSaveInput,
  BaselineChangeSummary,
  RebaselineDiffPreview,
} from '@/lib/ipmr/types-baseline-log';

// ============================================================
// List baseline change log untuk project
// ============================================================
export async function listBaselineChangeLog(projectId: string): Promise<BaselineChangeRow[]> {
  try {
    const admin = createAdminClient();
    const { data } = await (admin.from('baseline_change_log') as any)
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    return (data || []) as BaselineChangeRow[];
  } catch (err) {
    console.error('[listBaselineChangeLog]', err);
    return [];
  }
}

// ============================================================
// Preview diff antara dua slot -- untuk modal apply rebaseline
// ============================================================
export async function getRebaselineDiffPreview(
  projectId: string,
  fromSlot: number,
  toSlot: number
): Promise<RebaselineDiffPreview | null> {
  try {
    const admin = createAdminClient();

    // Ambil nama slot
    const { data: slots } = await (admin.from('baseline_slots') as any)
      .select('slot, name')
      .eq('project_id', projectId)
      .in('slot', [fromSlot, toSlot]);

    const fromSlotRow = (slots || []).find((s: any) => s.slot === fromSlot);
    const toSlotRow = (slots || []).find((s: any) => s.slot === toSlot);

    const fromName = fromSlotRow?.name || ('Slot #' + fromSlot);
    const toName = toSlotRow?.name || ('Slot #' + toSlot);

    // Reuse existing diff
    const diff = await diffBaselineSlots(fromSlot, toSlot);

    if (!diff) {
      return {
        from_slot: fromSlot,
        to_slot: toSlot,
        from_slot_name: fromName,
        to_slot_name: toName,
        summary: {
          task_count_total: 0,
          task_count_changed_cost: 0,
          task_count_changed_date: 0,
          task_count_added: 0,
          task_count_removed: 0,
          delta_total_cost: 0,
          delta_avg_duration_days: 0,
          from_slot_label: fromName,
          to_slot_label: toName,
        },
        rows: [],
      };
    }

    // Defensive: diff shape mungkin BaselineVarianceRow[]
    const rows = (diff || []).map((r: any) => ({
      task_id: String(r.task_id || r.id || ''),
      wbs: String(r.wbs || ''),
      name: String(r.name || ''),
      change_kind: (r.change_kind || (r.variance_days !== 0 ? 'date' : 'unchanged')) as any,
      old_start: r.old_start || r.baseline_start || null,
      new_start: r.new_start || r.current_start || null,
      old_finish: r.old_finish || r.baseline_finish || null,
      new_finish: r.new_finish || r.current_finish || null,
      old_cost: r.old_cost ?? null,
      new_cost: r.new_cost ?? null,
      delta_cost: Number(r.delta_cost || 0),
      delta_days: Number(r.variance_days || r.delta_days || 0),
    }));

    const changedCost = rows.filter((r) => Math.abs(r.delta_cost) > 0).length;
    const changedDate = rows.filter((r) => Math.abs(r.delta_days) > 0).length;
    const deltaTotalCost = rows.reduce((s, r) => s + r.delta_cost, 0);
    const avgDeltaDays = changedDate > 0
      ? rows.reduce((s, r) => s + r.delta_days, 0) / changedDate
      : 0;

    return {
      from_slot: fromSlot,
      to_slot: toSlot,
      from_slot_name: fromName,
      to_slot_name: toName,
      summary: {
        task_count_total: rows.length,
        task_count_changed_cost: changedCost,
        task_count_changed_date: changedDate,
        task_count_added: 0,
        task_count_removed: 0,
        delta_total_cost: deltaTotalCost,
        delta_avg_duration_days: avgDeltaDays,
        from_slot_label: fromName,
        to_slot_label: toName,
      },
      rows,
    };
  } catch (err) {
    console.error('[getRebaselineDiffPreview]', err);
    return null;
  }
}

// ============================================================
// Simpan baseline change log (dipanggil dari modal Apply Re-baseline)
// ============================================================
export async function saveBaselineChangeLog(
  input: BaselineChangeSaveInput
): Promise<{ ok: boolean; error?: string; id?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Unauthorized' };

    // SECURITY (Fix Review #7): butuh Project Owner / Super Admin
    const access = await assertProjectAccess(user.id, input.project_id, 'owner');
    if (!access.ok) {
      return { ok: false, error: 'Hanya Project Owner / Super Admin yang dapat menyimpan log.' };
    }

    if (!input.sk_number || !input.sk_number.trim()) {
      return { ok: false, error: 'Nomor SK/Adendum wajib diisi' };
    }
    if (!input.reason || !input.reason.trim()) {
      return { ok: false, error: 'Alasan perubahan wajib diisi' };
    }

    // Compute summary server-side
    const preview = await getRebaselineDiffPreview(input.project_id, input.from_slot, input.to_slot);
    const summary: BaselineChangeSummary = preview?.summary || {
      task_count_total: 0,
      task_count_changed_cost: 0,
      task_count_changed_date: 0,
      task_count_added: 0,
      task_count_removed: 0,
      delta_total_cost: 0,
      delta_avg_duration_days: 0,
      from_slot_label: 'Slot #' + input.from_slot,
      to_slot_label: 'Slot #' + input.to_slot,
    };

    const admin = createAdminClient();
    const { data, error } = await (admin.from('baseline_change_log') as any)
      .insert({
        project_id: input.project_id,
        from_slot: input.from_slot,
        to_slot: input.to_slot,
        change_type: input.change_type,
        sk_number: input.sk_number.trim(),
        sk_date: input.sk_date || null,
        reason: input.reason.trim(),
        approver_name: input.approver_name || null,
        approved_at: input.approved_at || null,
        summary,
        notes: input.notes || null,
        created_by: user.id,
      })
      .select('id')
      .single();

    if (error) return { ok: false, error: error.message };

    revalidatePath('/reports/ipmr/' + input.project_id + '/baseline-log');
    revalidatePath('/baseline');
    return { ok: true, id: data?.id };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}

// ============================================================
// Delete entry (hanya untuk koreksi kesalahan input)
// ============================================================
export async function deleteBaselineChangeLog(
  projectId: string,
  entryId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Unauthorized' };

    // SECURITY (Fix Review #7): delete juga butuh owner
    const access = await assertProjectAccess(user.id, projectId, 'owner');
    if (!access.ok) {
      return { ok: false, error: 'Hanya Project Owner / Super Admin yang dapat menghapus log.' };
    }

    const admin = createAdminClient();
    const { error } = await (admin.from('baseline_change_log') as any)
      .delete()
      .eq('id', entryId)
      .eq('project_id', projectId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/reports/ipmr/' + projectId + '/baseline-log');
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}