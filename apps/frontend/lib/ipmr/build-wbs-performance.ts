import { createAdminClient } from '@/lib/supabase/admin';
import type {
  WbsPerformanceData,
  WbsPerformanceRow,
  WbsPerformanceTotals,
  WbsHealth,
  DataQuality,
  Watermark,
} from './types';

const SPI_MIN_PV_RATIO = 0.05;
const CPI_MIN_AC_RATIO = 0.20;
const CPI_OUTLIER_HIGH = 1.5;
const CPI_OUTLIER_LOW = 0.33;

function classifySpi(ev: number, pv: number, bac: number): {
  valid: boolean;
  value: number | null;
  reason: string | null;
} {
  if (bac === 0) return { valid: false, value: null, reason: 'no_budget' };
  if (pv === 0) return { valid: false, value: null, reason: 'no_planned_value' };
  const ratio = pv / bac;
  if (ratio < SPI_MIN_PV_RATIO) {
    return { valid: false, value: null, reason: 'early_stage' };
  }
  return { valid: true, value: ev / pv, reason: null };
}

function classifyCpi(ev: number, ac: number): {
  valid: boolean;
  value: number | null;
  reason: string | null;
} {
  if (ac === 0) return { valid: false, value: null, reason: 'no_actual_cost' };
  if (ev === 0) return { valid: false, value: null, reason: 'no_earned_value' };
  const ratio = ac / ev;
  if (ratio < CPI_MIN_AC_RATIO) {
    return { valid: false, value: null, reason: 'insufficient_actual_cost' };
  }
  const raw = ev / ac;
  if (raw > CPI_OUTLIER_HIGH || raw < CPI_OUTLIER_LOW) {
    return { valid: true, value: raw, reason: 'outlier' };
  }
  return { valid: true, value: raw, reason: null };
}

function classifyHealth(
  progress: number,
  expected: number,
  acRatio: number,
  pvRatio: number
): WbsHealth {
  if (pvRatio < 0.05 || acRatio < 0.05) return 'not_started';
  if (expected <= 10 && progress <= 5) return 'not_started';
  if (progress < expected - 15) return 'critical';
  if (progress < expected - 5) return 'behind';
  return 'on_track';
}

function computePv(
  cost: number,
  startDate: string | null,
  finishDate: string | null,
  todayMs: number
): number {
  if (!startDate || !finishDate) return 0;
  const s = new Date(startDate).getTime();
  const f = new Date(finishDate).getTime();
  if (todayMs >= f) return cost;
  if (todayMs > s) {
    const total = f - s;
    const elapsed = todayMs - s;
    return cost * (elapsed / Math.max(1, total));
  }
  return 0;
}

export async function buildWbsPerformanceData(
  projectId: string
): Promise<WbsPerformanceData | null> {
  try {
    const admin = createAdminClient();

    // PERBAIKAN: Tambahkan kolom company_* pada select
    const { data: project } = await (admin.from('projects') as any)
      .select('id, name, code, location, contract_number, contract_date, contract_value, owner_name, org_id, company_name, company_address, company_phone, company_email, company_logo_url')
      .eq('id', projectId)
      .maybeSingle();

    if (!project) return null;

    const { data: tasks } = await (admin.from('tasks') as any)
      .select('id, wbs, wbs_description, name, outline_level, is_summary, cost, actual_cost, progress_pct, start_date, finish_date')
      .eq('project_id', projectId)
      .order('wbs', { ascending: true });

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

    const rows: WbsPerformanceRow[] = taskList.map((t) => {
      const cost = Number(t.cost) || 0;
      const ac = Number(t.actual_cost) || 0;
      const progress = Number(t.progress_pct) || 0;

      const ev = cost * (progress / 100);
      const pv = computePv(cost, t.start_date, t.finish_date, todayMs);

      const sv = ev - pv;
      const cv = ev - ac;

      const spiCls = classifySpi(ev, pv, totalBac);
      const cpiCls = classifyCpi(ev, ac);

      let expected = 0;
      if (t.start_date && t.finish_date) {
        const s = new Date(t.start_date).getTime();
        const f = new Date(t.finish_date).getTime();
        if (f > s && todayMs > s) {
          const total = f - s;
          const elapsed = todayMs - s;
          expected = Math.max(0, Math.min(100, (elapsed / total) * 100));
        } else if (todayMs >= f) {
          expected = 100;
        }
      }

      const health = classifyHealth(
        progress,
        expected,
        ac / Math.max(1, totalBac),
        pv / Math.max(1, totalBac)
      );

      return {
        id: t.id,
        wbs: t.wbs || null,
        wbs_description: t.wbs_description || null,
        name: t.name || 'Task',
        outline_level: Number(t.outline_level) || 1,
        is_summary: !!t.is_summary,
        bac: cost,
        pv,
        ev,
        ac,
        sv,
        cv,
        spi: spiCls.valid && spiCls.value !== null ? Number((spiCls.value as number).toFixed(3)) : null,
        cpi: cpiCls.valid && cpiCls.value !== null ? Number((cpiCls.value as number).toFixed(3)) : null,
        progress_pct: progress,
        health,
      };
    });

    const leafRows = rows.filter((r) => !r.is_summary);
    const totalPv = leafRows.reduce((s, r) => s + r.pv, 0);
    const totalEv = leafRows.reduce((s, r) => s + r.ev, 0);
    const totalAc = leafRows.reduce((s, r) => s + r.ac, 0);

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

    const totalProgress = rows.length > 0 ? rows.reduce((s, r) => s + r.progress_pct, 0) / rows.length : 0;
    const health = classifyHealth(totalProgress, 100, acRatio, pvRatio);

    let dataQuality: DataQuality = 'estimate';
    if (acRatio >= 0.5) dataQuality = 'complete';
    else if (acRatio >= 0.1) dataQuality = 'partial';

    let watermark: Watermark = 'DRAFT';
    let watermarkReason: string | null = null;
    if (acRatio < 0.20) {
      watermark = 'UNVERIFIED_COST_DATA';
      watermarkReason = 'Actual cost baru ' + (acRatio * 100).toFixed(1) + '% dari BAC (minimal 20% untuk status APPROVED)';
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
    console.error('[buildWbsPerformanceData]', err);
    return null;
  }
}