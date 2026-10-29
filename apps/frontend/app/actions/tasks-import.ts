'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import type { ImportRow } from '@/lib/tasks-io';

export interface BulkImportResult {
  ok: boolean;
  error?: string;
  total?: number;
  inserted?: number;
  updated?: number;
  failed?: number;
  errors?: { task_code: string; message: string }[];
}

export async function bulkImportTasks(
  projectId: string,
  rows: ImportRow[]
): Promise<BulkImportResult> {
  if (!rows.length) return { ok: false, error: 'Tidak ada baris untuk di-import' };

  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false, error: 'Not authenticated' };

  const payload = rows.map((r) => ({
    project_id: projectId,
    task_code: r.task_code,
    wbs: r.wbs || null,
    outline_level: r.outline_level || 1,
    name: r.name,
    duration_days: r.duration_days || 0,
    start_date: r.start_date || null,
    finish_date: r.finish_date || null,
    progress_pct: r.progress_pct || 0,
    priority: r.priority || 'medium',
    tags: r.tags || [],
    assignee: r.assignee || null,
    cost: r.cost || 0,
    actual_cost: r.actual_cost || 0,
    is_milestone: r.is_milestone || false,
    notes: r.notes || null,
  }));

  const BATCH_SIZE = 100;
  let inserted = 0;
  let failed = 0;
  const errors: { task_code: string; message: string }[] = [];

  for (let i = 0; i < payload.length; i += BATCH_SIZE) {
    const batch = payload.slice(i, i + BATCH_SIZE);

    const { data, error } = await supabase
      .from('tasks')
      .upsert(batch, { onConflict: 'project_id,task_code', ignoreDuplicates: false })
      .select('id, task_code');

    if (error) {
      console.error(`[bulkImportTasks] Batch ${i / BATCH_SIZE + 1} error:`, error.message);
      failed += batch.length;
      batch.forEach((b) => errors.push({ task_code: b.task_code, message: error.message }));
    } else {
      inserted += data.length;
    }
  }

  revalidatePath('/tasks');

  return {
    ok: true,
    total: rows.length,
    inserted,
    updated: 0,
    failed,
    errors: errors.slice(0, 10),
  };
}