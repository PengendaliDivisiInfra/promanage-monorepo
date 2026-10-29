'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

export interface AuditLogItem {
  id: string;
  ahsp_id: string;
  action: AuditAction;
  changed_by: string | null;
  changed_by_name: string | null;
  changed_by_email: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
  ahsp_code: string | null;
  ahsp_description: string | null;
}

export interface AuditFilter {
  from?: string;
  to?: string;
  action?: AuditAction | 'ALL';
  changedBy?: string | 'ALL';
  searchAhspCode?: string;
  cursor?: string | null;   // created_at ISO of last item
  limit?: number;
}

export interface AuditPage {
  items: AuditLogItem[];
  nextCursor: string | null;
}

export async function getAhspAuditLog(filter: AuditFilter = {}): Promise<AuditPage> {
  const supabase = createAdminClient();
  const limit = Math.min(Math.max(filter.limit ?? 50, 1), 200);

  let q = supabase
    .from('ahsp_audit_log')
    .select(`
      id, ahsp_id, action, changed_by, old_value, new_value, created_at,
      master_ahsp:ahsp_id ( ahsp_code, description )
    `)
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (filter.from) q = q.gte('created_at', filter.from);
  if (filter.to) q = q.lte('created_at', filter.to);
  if (filter.action && filter.action !== 'ALL') q = q.eq('action', filter.action);
  if (filter.changedBy && filter.changedBy !== 'ALL') q = q.eq('changed_by', filter.changedBy);
  if (filter.cursor) q = q.lt('created_at', filter.cursor);

  const { data, error } = await q;
  if (error) {
    console.error('[audit] query failed:', error.message);
    return { items: [], nextCursor: null };
  }

  const rows = (data ?? []) as any[];

  // Fetch actor profiles (batch)
  const actorIds = Array.from(new Set(rows.map((r) => r.changed_by).filter(Boolean)));
  const profileMap: Record<string, { name: string | null; email: string | null }> = {};
  if (actorIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', actorIds);
    (profiles ?? []).forEach((p: any) => {
      profileMap[p.id] = { name: p.full_name ?? null, email: p.email ?? null };
    });
  }

  const hasMore = rows.length > limit;
  const trimmed = hasMore ? rows.slice(0, limit) : rows;

  const items: AuditLogItem[] = trimmed.map((r) => {
    const actor = r.changed_by ? profileMap[r.changed_by] : null;
    const ahsp = r.master_ahsp ?? {};
    return {
      id: r.id,
      ahsp_id: r.ahsp_id,
      action: r.action,
      changed_by: r.changed_by,
      changed_by_name: actor?.name ?? null,
      changed_by_email: actor?.email ?? null,
      old_value: r.old_value,
      new_value: r.new_value,
      created_at: r.created_at,
      ahsp_code: ahsp.ahsp_code ?? null,
      ahsp_description: ahsp.description ?? null,
    };
  });

  const nextCursor = hasMore && trimmed.length > 0
    ? trimmed[trimmed.length - 1].created_at
    : null;

  return { items, nextCursor };
}

export async function listAuditActors(): Promise<Array<{ id: string; name: string; email: string }>> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('ahsp_audit_log')
    .select('changed_by')
    .not('changed_by', 'is', null)
    .limit(1000);

  if (error || !data) return [];
  const ids = Array.from(new Set((data as any[]).map((r) => r.changed_by))).filter(Boolean);
  if (ids.length === 0) return [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', ids);

  return (profiles ?? []).map((p: any) => ({
    id: p.id,
    name: p.full_name ?? '(no name)',
    email: p.email ?? '',
  }));
}