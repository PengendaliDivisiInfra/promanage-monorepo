import { createAdminClient } from '@/lib/supabase/admin';
import type {
  BaselineChangeLogData,
  BaselineChangeRow,
} from './types-baseline-log';
import type { WbsPerformanceMeta, DataQuality, Watermark } from './types';

export async function buildBaselineChangeLogData(
  projectId: string
): Promise<BaselineChangeLogData | null> {
  try {
    const admin = createAdminClient();

    const { data: project } = await (admin.from('projects') as any)
      .select('id, name, code, location, contract_number, contract_date, contract_value, owner_name, org_id')
      .eq('id', projectId)
      .maybeSingle();

    if (!project) return null;

    let company: any = { name: null, address: null, phone: null, email: null, logo_url: null };
    const orgId = (project as any).org_id;
    if (orgId) {
      const { data: org } = await (admin.from('organizations') as any)
        .select('name, address, phone, email, logo_url')
        .eq('id', orgId)
        .maybeSingle();
      if (org) company = org;
    }

    let changes: BaselineChangeRow[] = [];
    try {
      const { data } = await (admin.from('baseline_change_log') as any)
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      changes = (data || []) as BaselineChangeRow[];
    } catch { /* table might not exist yet */ }

    const dataQuality: DataQuality = changes.length > 0 ? 'complete' : 'estimate';
    const watermark: Watermark = changes.length > 0 ? 'APPROVED' : 'DRAFT';
    const watermarkReason = changes.length === 0
      ? 'Belum ada catatan perubahan baseline. Wajib diisi saat re-baseline.'
      : null;

    return {
      project: {
        id: project.id,
        name: project.name,
        code: project.code || '-',
        location: project.location || null,
        contract_number: project.contract_number || null,
        contract_date: project.contract_date || null,
        contract_value: project.contract_value || null,
        owner_name: project.owner_name || null,
      },
      company,
      changes,
      meta: {
        generated_at: new Date().toISOString(),
        period_label: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
        project_health: 'on_track',
        data_quality: dataQuality,
        watermark,
        watermark_reason: watermarkReason,
      } as WbsPerformanceMeta,
    };
  } catch (err) {
    console.error('[buildBaselineChangeLogData]', err);
    return null;
  }
}