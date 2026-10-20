import { createAdminClient } from '@/lib/supabase/admin';

type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

interface LogInput {
  ahspId: string;
  action: AuditAction;
  changedBy: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
}

/**
 * Fire-and-forget audit logger untuk AHSP.
 * Pakai admin client (konsisten dengan ahsp.ts).
 * Tidak throw — audit failure tidak boleh block main action.
 */
export function logAhspAudit(input: LogInput): void {
  const admin = createAdminClient();
  void admin
    .from('ahsp_audit_log')
    .insert({
      ahsp_id: input.ahspId,
      action: input.action,
      changed_by: input.changedBy,
      old_value: input.oldValue ?? null,
      new_value: input.newValue ?? null,
    })
    .then(({ error }: { error: { message: string } | null }) => {
      if (error) console.error('[audit] log failed:', error.message);
    });
}

/**
 * Batch logger untuk import bulk (1 insert call untuk N rows).
 */
export function logAhspAuditBatch(items: LogInput[]): void {
  if (items.length === 0) return;
  const admin = createAdminClient();
  void admin
    .from('ahsp_audit_log')
    .insert(
      items.map((i) => ({
        ahsp_id: i.ahspId,
        action: i.action,
        changed_by: i.changedBy,
        old_value: i.oldValue ?? null,
        new_value: i.newValue ?? null,
      }))
    )
    .then(({ error }: { error: { message: string } | null }) => {
      if (error) console.error('[audit] batch log failed:', error.message);
    });
}

/** Snapshot field penting saja — biar diff di UI readable. */
export function snapshotAhsp(row: Record<string, unknown>): Record<string, unknown> {
  return {
    ahsp_code: row.ahsp_code,
    description: row.description,
    unit: row.unit,
    sda_category: row.sda_category,
    overhead_pct: row.overhead_pct,
    smkk_pct: row.smkk_pct,
    is_master: row.is_master,
    is_normative: row.is_normative,
    project_id: row.project_id,
  };
}