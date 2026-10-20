'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { buildWbsPerformanceData } from '@/lib/ipmr/build-wbs-performance';
import {
  classifyThreshold,
  type MetricType,
  type VarianceTrigger,
  type VarianceNarrative,
  type NarrativeSaveInput,
  type ReportBlockStatus,
} from '@/lib/ipmr/types-narrative';

// ============================================================
// Helper: get current month key
// ============================================================
function currentMonthKey(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

// ============================================================
// Build variance triggers dari data WBS Performance
// ============================================================
export async function getVarianceTriggers(
  projectId: string,
  monthKey?: string
): Promise<VarianceTrigger[]> {
  const mk = monthKey || currentMonthKey();
  const data = await buildWbsPerformanceData(projectId);
  if (!data) return [];

  const triggers: VarianceTrigger[] = [];

  // Project-level
  if (data.totals.spi_valid && data.totals.spi !== null) {
    const cls = classifyThreshold(data.totals.spi);
    if (cls) {
      triggers.push({
        wbs_code: '_PROJECT_',
        wbs_name: 'Project Total',
        metric_type: 'spi',
        metric_value: data.totals.spi,
        threshold_type: cls.threshold_type,
        severity: cls.severity,
        metric_label: 'SPI',
        threshold_label: 'Total proyek',
      });
    }
  }
  if (data.totals.cpi_valid && data.totals.cpi !== null) {
    const cls = classifyThreshold(data.totals.cpi);
    if (cls) {
      triggers.push({
        wbs_code: '_PROJECT_',
        wbs_name: 'Project Total',
        metric_type: 'cpi',
        metric_value: data.totals.cpi,
        threshold_type: cls.threshold_type,
        severity: cls.severity,
        metric_label: 'CPI',
        threshold_label: 'Total proyek',
      });
    }
  }

  // Per leaf WBS
  const leafRows = data.rows.filter((r) => !r.is_summary);

  leafRows.forEach((row) => {
    if (row.spi !== null) {
      const cls = classifyThreshold(row.spi);
      if (cls) {
        triggers.push({
          wbs_code: row.wbs || row.id,
          wbs_name: row.name,
          metric_type: 'spi',
          metric_value: row.spi,
          threshold_type: cls.threshold_type,
          severity: cls.severity,
          metric_label: 'SPI',
          threshold_label: 'WBS ' + (row.wbs || '-'),
        });
      }
    }
    if (row.cpi !== null) {
      const cls = classifyThreshold(row.cpi);
      if (cls) {
        triggers.push({
          wbs_code: row.wbs || row.id,
          wbs_name: row.name,
          metric_type: 'cpi',
          metric_value: row.cpi,
          threshold_type: cls.threshold_type,
          severity: cls.severity,
          metric_label: 'CPI',
          threshold_label: 'WBS ' + (row.wbs || '-'),
        });
      }
    }
  });

  // Sort: critical first, then warning
  triggers.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return a.wbs_code.localeCompare(b.wbs_code);
  });

  return triggers;
}

// ============================================================
// Get saved narratives for month
// ============================================================
export async function getNarrativesForMonth(
  projectId: string,
  monthKey?: string
): Promise<VarianceNarrative[]> {
  const mk = monthKey || currentMonthKey();
  try {
    const admin = createAdminClient();
    const { data, error } = await (admin.from('variance_narratives') as any)
      .select('*')
      .eq('project_id', projectId)
      .eq('month_key', mk);
    if (error || !data) return [];
    return data as VarianceNarrative[];
  } catch (err) {
    console.error('[getNarrativesForMonth]', err);
    return [];
  }
}

// ============================================================
// Save one narrative (upsert)
// ============================================================
export async function saveNarrative(
  input: NarrativeSaveInput
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Unauthorized' };

  // GUARD: Project Owner (PM) atau Super Admin. Project Member/Viewer read-only.
  const access = await assertProjectAccess(user.id, input.project_id, 'owner');
  if (!access.ok) {
    return { ok: false, error: 'Hanya Project Owner / Super Admin yang dapat mengedit narasi.' };
  }

  if (!input.root_cause || !input.root_cause.trim()) {
    return { ok: false, error: 'Root cause wajib diisi' };
  }
  if (!input.corrective_action || !input.corrective_action.trim()) {
    return { ok: false, error: 'Corrective action wajib diisi' };
  }

  // Validasi: target selesai wajib diisi (mandatory sesuai review audit)
  if (!input.target_resolution_date || !String(input.target_resolution_date).trim()) {
    return { ok: false, error: 'Target selesai wajib diisi' };
  }
  // Validasi: target selesai tidak boleh masa lalu
  if (input.target_resolution_date) {
    const target = new Date(input.target_resolution_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (target < today) {
      return { ok: false, error: 'Target selesai tidak boleh tanggal masa lalu' };
    }
  }

  const admin = createAdminClient();
  const payload = {
    project_id: input.project_id,
    month_key: input.month_key,
    wbs_code: input.wbs_code,
    wbs_name: input.wbs_name,
    metric_type: input.metric_type,
    metric_value: input.metric_value,
    threshold_type: input.threshold_type,
    severity: input.severity,
    root_cause: input.root_cause.trim(),
    corrective_action: input.corrective_action.trim(),
    target_resolution_date: input.target_resolution_date || null,
    responsible_party: input.responsible_party || null,
    created_by: user.id,
    updated_at: new Date().toISOString(),
  };

  try {
    const { error } = await (admin.from('variance_narratives') as any)
      .upsert(payload, { onConflict: 'project_id,month_key,wbs_code,metric_type' });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}

// ============================================================
// Check report block status
// ============================================================
export async function getReportBlockStatus(
  projectId: string,
  monthKey?: string
): Promise<ReportBlockStatus> {
  const mk = monthKey || currentMonthKey();
  const triggers = await getVarianceTriggers(projectId, mk);
  const narratives = await getNarrativesForMonth(projectId, mk);

  const narrativeMap = new Map<string, VarianceNarrative>();
  narratives.forEach((n) => {
    narrativeMap.set(n.wbs_code + '|' + n.metric_type, n);
  });

  const unfilled: ReportBlockStatus['unfilled'] = [];
  triggers.forEach((t) => {
    const n = narrativeMap.get(t.wbs_code + '|' + t.metric_type);
    const filled = !!(n && n.root_cause && n.root_cause.trim() && n.corrective_action && n.corrective_action.trim());
    if (!filled) {
      unfilled.push({
        wbs_code: t.wbs_code,
        wbs_name: t.wbs_name,
        metric_type: t.metric_type,
        metric_value: t.metric_value,
        severity: t.severity,
        message: 'Varians ' + t.metric_label + ' (' + (t.metric_value !== null ? t.metric_value.toFixed(3) : '-') + ') pada ' + t.wbs_name + ' memerlukan analisis penyebab.',
      });
    }
  });

  const is_submitted = narratives.length > 0 && narratives.every((n) => n.status === 'submitted' || n.status === 'approved');
  const all_filled = unfilled.length === 0;
  const can_export = all_filled && is_submitted && triggers.length > 0;

  return {
    can_export,
    is_submitted,
    total_triggers: triggers.length,
    filled_count: triggers.length - unfilled.length,
    unfilled,
  };
}

// ============================================================
// Submit narrative report -- lock monthly
// ============================================================
export async function submitNarrativeReport(
  projectId: string,
  monthKey?: string
): Promise<{ ok: boolean; error?: string; blocked?: ReportBlockStatus }> {
  const mk = monthKey || currentMonthKey();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Unauthorized' };

  // GUARD: submit hanya Project Owner (PM) atau Super Admin.
  const access = await assertProjectAccess(user.id, projectId, 'owner');
  if (!access.ok) {
    return { ok: false, error: 'Hanya Project Owner / Super Admin yang dapat submit laporan.' };
  }

  const status = await getReportBlockStatus(projectId, mk);
  if (!status.can_export) {
    const unfilledMsg = status.unfilled.length > 0
      ? 'Ada ' + status.unfilled.length + ' variance yang belum diisi narasinya.'
      : 'Semua narasi sudah diisi. Klik Submit untuk mengunci laporan.';
    return { ok: false, error: unfilledMsg, blocked: status };
  }

  const admin = createAdminClient();
  try {
    const { error } = await (admin.from('variance_narratives') as any)
      .update({
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        submitted_by: user.id,
      })
      .eq('project_id', projectId)
      .eq('month_key', mk);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}

// ============================================================
// Force unlock (hanya untuk super admin / owner)
// ============================================================
export async function unlockNarrativeReport(
  projectId: string,
  monthKey?: string
): Promise<{ ok: boolean; error?: string }> {
  const mk = monthKey || currentMonthKey();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Unauthorized' };

  const admin = createAdminClient();
  try {
    const { error } = await (admin.from('variance_narratives') as any)
      .update({ status: 'draft', submitted_at: null, submitted_by: null })
      .eq('project_id', projectId)
      .eq('month_key', mk);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'unknown' };
  }
}