import { createAdminClient } from '@/lib/supabase/admin';
import type { ObsReportData, ObsReportRow } from './types-obs';
import type { WbsPerformanceTotals, WbsHealth, DataQuality, Watermark } from './types';
import {
  classifySpi,
  classifyCpi,
  classifyHealth,
  computePv,
} from './evm-utils';

const UNASSIGNED_CODE = 'ERR-99';
const UNASSIGNED_NAME = 'UNASSIGNED BUCKET (System Orphan)';

export async function buildObsReportData(
  projectId: string
): Promise<ObsReportData | null> {
  try {
    const admin = createAdminClient();

    // PERBAIKAN: Tambahkan kolom company_* pada select
    const { data: project } = await (admin.from('projects') as any)
      .select('id, name, code, location, contract_number, contract_date, contract_value, owner_name, org_id, company_name, company_address, company_phone, company_email, company_logo_url')
      .eq('id', projectId)
      .maybeSingle();

    if (!project) return null;

    const { data: tasks } = await (admin.from('tasks') as any)
      .select('id, cost, actual_cost, progress_pct, start_date, finish_date, is_summary, obs_code, obs_name, cam_name')
      .eq('project_id', projectId);

    // PERBAIKAN: Prioritas data dari projects, fallback ke organizations
    let company: any = {
      name: (project as any).company_name || null,
      address: (project as any).company_address || null,
      phone: (project as any).company_phone || null,
      email: (project as any).company_email || null,
      logo_url: (project as any).company_logo_url || null,
    };

    const orgId = (project as any).org_id;
    if (!company.name && orgId) {
      const { data: org } = await (admin.from('organizations') as any)
        .select('name, address, phone, email, logo_url')
        .eq('id', orgId)
        .maybeSingle();
      if (org) company = org;
    }

    const todayMs = Date.now();
    const taskList: any[] = tasks || [];
    const leafTasks = taskList.filter((t) => !t.is_summary);
    const totalBac = leafTasks.reduce((s, t) => s + (Number(t.cost) || 0), 0);

    interface Bucket {
      obs_code: string;
      obs_name: string;
      cam_name: string | null;
      task_count: number;
      bac: number;
      pv: number;
      ev: number;
      ac: number;
      progress_weighted_sum: number;
    }
    const buckets = new Map<string, Bucket>();

    leafTasks.forEach((t) => {
      const cost = Number(t.cost) || 0;
      const ac = Number(t.actual_cost) || 0;
      const progress = Number(t.progress_pct) || 0;
      const ev = cost * (progress / 100);
      const pv = computePv(cost, t.start_date, t.finish_date, todayMs);

      const code = (t.obs_code && String(t.obs_code).trim()) || UNASSIGNED_CODE;
      const name = (t.obs_name && String(t.obs_name).trim()) ||
        (code === UNASSIGNED_CODE ? UNASSIGNED_NAME : code);

      const b = buckets.get(code) || {
        obs_code: code,
        obs_name: name,
        cam_name: t.cam_name || null,
        task_count: 0,
        bac: 0,
        pv: 0,
        ev: 0,
        ac: 0,
        progress_weighted_sum: 0,
      };
      b.task_count += 1;
      b.bac += cost;
      b.pv += pv;
      b.ev += ev;
      b.ac += ac;
      b.progress_weighted_sum += cost * progress;
      buckets.set(code, b);
    });

    const rows: ObsReportRow[] = Array.from(buckets.values())
      .sort((a, b) => a.obs_code.localeCompare(b.obs_code))
      .map((b) => {
        const sv = b.ev - b.pv;
        const cv = b.ev - b.ac;
        const spiCls = classifySpi(b.ev, b.pv, b.bac);
        const cpiCls = classifyCpi(b.ev, b.ac);
        const progress_pct = b.bac > 0 ? (b.progress_weighted_sum / b.bac) : 0;
        const expected = b.bac > 0 ? (b.pv / b.bac) * 100 : 0;

        const health: WbsHealth = classifyHealth(
          progress_pct,
          expected,
          b.ac / Math.max(1, totalBac),
          b.pv / Math.max(1, totalBac)
        );

        return {
          obs_code: b.obs_code,
          obs_name: b.obs_name,
          cam_name: b.cam_name,
          task_count: b.task_count,
          bac: b.bac,
          pv: b.pv,
          ev: b.ev,
          ac: b.ac,
          sv,
          cv,
          spi: spiCls.valid && spiCls.value !== null ? Number((spiCls.value as number).toFixed(3)) : null,
          cpi: cpiCls.valid && cpiCls.value !== null ? Number((cpiCls.value as number).toFixed(3)) : null,
          progress_pct,
          health,
        };
      });

    const totalPv = rows.reduce((s, r) => s + r.pv, 0);
    const totalEv = rows.reduce((s, r) => s + r.ev, 0);
    const totalAc = rows.reduce((s, r) => s + r.ac, 0);

    const spiTotals = classifySpi(totalEv, totalPv, totalBac);
    const cpiTotals = classifyCpi(totalEv, totalAc);

    const pvRatio = totalBac > 0 ? totalPv / totalBac : 0;
    const acRatio = totalBac > 0 ? totalAc / totalBac : 0;

    const totals: WbsPerformanceTotals = {
      bac: totalBac,
      pv: totalPv,
      ev: totalEv,
      ac: totalAc,
      sv: totalEv - totalPv,
      cv: totalEv - totalAc,
      spi: spiTotals.valid && spiTotals.value !== null ? Number((spiTotals.value as number).toFixed(3)) : null,
      cpi: cpiTotals.valid && cpiTotals.value !== null ? Number((cpiTotals.value as number).toFixed(3)) : null,
      pv_ratio: pvRatio,
      ac_ratio: acRatio,
      spi_valid: spiTotals.valid,
      cpi_valid: cpiTotals.valid,
      spi_reason: spiTotals.reason,
      cpi_reason: cpiTotals.reason,
    };

    const avgProgress = rows.length > 0
      ? rows.reduce((s, r) => s + r.progress_pct, 0) / rows.length
      : 0;
    const health = classifyHealth(avgProgress, 100, acRatio, pvRatio);

    let dataQuality: DataQuality = 'estimate';
    if (acRatio >= 0.5) dataQuality = 'complete';
    else if (acRatio >= 0.1) dataQuality = 'partial';

    let watermark: Watermark = 'DRAFT';
    let watermarkReason: string | null = null;
    if (acRatio < 0.20) {
      watermark = 'UNVERIFIED_COST_DATA';
      watermarkReason = 'Actual cost baru ' + (acRatio * 100).toFixed(1) + '% dari BAC (minimal 20% untuk APPROVED)';
    } else if (dataQuality === 'complete') {
      watermark = 'APPROVED';
    }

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
      rows,
      totals,
      meta: {
        generated_at: new Date().toISOString(),
        period_label: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
        project_health: health,
        data_quality: dataQuality,
        watermark,
        watermark_reason: watermarkReason,
      },
    };
  } catch (err) {
    console.error('[buildObsReportData]', err);
    return null;
  }
}