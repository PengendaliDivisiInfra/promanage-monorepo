'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';

export type IndirectCategory =
  | 'gaji'
  | 'smkk'
  | 'mess'
  | 'asuransi'
  | 'mobilisasi'
  | 'bank_jaminan'
  | 'lainnya';

const ALLOWED_CATEGORIES: ReadonlySet<IndirectCategory> = new Set([
  'gaji',
  'smkk',
  'mess',
  'asuransi',
  'mobilisasi',
  'bank_jaminan',
  'lainnya',
]);

export type IndirectCost = {
  id: string;
  project_id: string;
  category: IndirectCategory;
  label: string | null;
  amount: number;
  notes: string | null;
  created_at: string;
};

function revalidateAllAffectedPaths() {
  revalidatePath('/reports/financial');
  revalidatePath('/dashboard');
  revalidatePath('/reports/portfolio');
}

async function getAuthenticatedUserId(): Promise<string | null> {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;
  return user?.id ?? null;
}

export async function listIndirectCosts(projectId: string): Promise<IndirectCost[]> {
  const userId = await getAuthenticatedUserId();
  if (!userId) throw new Error('Unauthorized');

  const access = await assertProjectAccess(userId, projectId, 'viewer');
  if (!access.ok) throw new Error(access.error);

  const sb = createAdminClient();
  const { data, error } = await (sb as any)
    .from('project_indirect_costs')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[listIndirectCosts]', error);
    throw new Error('Gagal memuat data biaya tidak langsung.');
  }
  return (data || []) as IndirectCost[];
}

export async function createIndirectCost(input: {
  projectId: string;
  category: IndirectCategory;
  label?: string;
  amount: number;
  notes?: string;
}) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Unauthorized' };

  const access = await assertProjectAccess(userId, input.projectId, 'member');
  if (!access.ok) return { ok: false, error: access.error };

  if (!ALLOWED_CATEGORIES.has(input.category)) {
    return { ok: false, error: 'Kategori biaya tidak valid.' };
  }
  if (!Number.isFinite(input.amount) || input.amount < 0) {
    return { ok: false, error: 'Nominal biaya harus berupa angka >= 0.' };
  }

  const sb = createAdminClient();
  const { error } = await (sb as any).from('project_indirect_costs').insert({
    project_id: input.projectId,
    category: input.category,
    label: input.label?.trim() || null,
    amount: input.amount,
    notes: input.notes?.trim() || null,
  });

  if (error) {
    console.error('[createIndirectCost]', error);
    return { ok: false, error: 'Gagal menyimpan biaya tidak langsung.' };
  }

  revalidateAllAffectedPaths();
  return { ok: true };
}

export async function deleteIndirectCost(id: string) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Unauthorized' };

  const sb = createAdminClient();
  const { data: existing, error: fetchErr } = await (sb as any)
    .from('project_indirect_costs')
    .select('id, project_id')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, error: 'Data biaya tidak ditemukan.' };
  }

  const access = await assertProjectAccess(userId, existing.project_id, 'member');
  if (!access.ok) return { ok: false, error: access.error };

  const { error } = await (sb as any)
    .from('project_indirect_costs')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[deleteIndirectCost]', error);
    return { ok: false, error: 'Gagal menghapus biaya tidak langsung.' };
  }

  revalidateAllAffectedPaths();
  return { ok: true };
}

export async function updateContingencyPct(projectId: string, pct: number) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return { ok: false, error: 'Unauthorized' };

  // Perubahan contingency di level proyek dibatasi untuk Project Owner (PM) / Super Admin
  const access = await assertProjectAccess(userId, projectId, 'owner');
  if (!access.ok) return { ok: false, error: access.error };

  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    return { ok: false, error: 'Persentase contingency harus antara 0% sampai 100%.' };
  }

  const sb = createAdminClient();
  const { error } = await (sb as any)
    .from('projects')
    .update({ contingency_pct: pct })
    .eq('id', projectId);

  if (error) {
    console.error('[updateContingencyPct]', error);
    return { ok: false, error: 'Gagal memperbarui contingency.' };
  }

  revalidateAllAffectedPaths();
  return { ok: true };
}