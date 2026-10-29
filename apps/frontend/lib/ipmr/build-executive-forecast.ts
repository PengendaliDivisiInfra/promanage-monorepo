import { createAdminClient } from '@/lib/supabase/admin';
import type { ExecutiveForecastData, EacVariant, ProjectionRow } from './types-forecast';
import type { DataQuality, Watermark } from './types';
import {
  classifySpi,
  classifyCpi,
  classifyHealth,
  computePv,
  monthKey,
  monthLabel,
} from './evm-utils';

const PROJECTION_MONTHS = 6;

export async function buildExecutiveForecastData(
  projectId: string
): Promise<ExecutiveForecastData | null> {
  try {
    const admin = createAdminClient();

    // PERBAIKAN: Tambahkan kolom company_* pada select
    const { data: project } = await (admin.from('projects') as any)
      .select('id, name, code, location, contract_number, contract_date, contract_value, owner_name, org_id, project_start, project_finish, company_name, company_address, company_phone, company_email, company_logo_url')
      .eq('id', projectId)
      .maybeSingle();

    if (!project) return null;

    const { data: tasks } = await (admin.from('tasks') as any)
      .select('id, cost, actual_cost, progress_pct, start_date, finish_date, is_summary')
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

    const bac = leafTasks.reduce((s, t) => s + (Number(t.cost) || 0), 0);
    const ev = leafTasks.reduce(
      (s, t) => s + ((Number(t.cost) || 0) * ((Number(t.progress_pct) || 0) / 100)),
      0
    );
    const ac = leafTasks.reduce((s, t) => s + (Number(t.actual_cost) || 0), 0);
    const pv = leafTasks.reduce(
      (s, t) => s + computePv(Number(t.cost) || 0, t.start_date, t.finish_date, todayMs),
      0
    );

    const spiCls = classifySpi(ev, pv, bac);
    const cpiCls = classifyCpi(ev, ac);
    const spi = spiCls.valid ? spiCls.value : null;
    const cpi = cpiCls.valid ? cpiCls.value : null;

    const variants: EacVariant[] = [];

    const eacCpi = cpi && cpi > 0 ? bac / cpi : null;
    variants.push({
      method: 'cpi',
      label: 'BAC / CPI',
      formula: 'EAC = BAC / CPI',
      eac: eacCpi,
      etc: eacCpi !== null ? eacCpi - ac : null,
      vac: eacCpi !== null ? bac - eacCpi : null,
      description: 'Variance biaya berlanjut dengan laju CPI saat ini (metode paling umum).',
    });

    const eacAtypical = ac + (bac - ev);
    variants.push({
      method: 'atypical',
      label: 'AC + (BAC - EV)',
      formula: 'EAC = AC + (BAC - EV)',
      eac: eacAtypical,
      etc: eacAtypical - ac,
      vac: bac - eacAtypical,
      description: 'Variance satu kali (one-time), sisa pekerjaan dikerjakan sesuai budget.',
    });

    const composite = cpi && spi && cpi > 0 && spi > 0
      ? ac + (bac - ev) / (cpi * spi)
      : null;
    variants.push({
      method: 'composite',
      label: 'AC + (BAC - EV) / (CPI x SPI)',
      formula: 'EAC = AC + (BAC - EV) / (CPI x SPI)',
      eac: composite,
      etc: composite !== null ? composite - ac : null,
      vac: composite !== null ? bac - composite : null,
      description: 'Variance biaya dan jadwal keduanya berlanjut (paling konservatif).',
    });

    const primary = variants[0];
    const eacPrimary = primary.eac;
    const etcPrimary = primary.etc;
    const vacPrimary = primary.vac;

    const tcpiBac = bac - ac > 0 ? (bac - ev) / (bac - ac) : null;

    const eacForTcpi = eacPrimary !== null
      ? eacPrimary
      : (ac + (bac - ev));
    const tcpiEac = eacForTcpi - ac > 0
      ? (bac - ev) / (eacForTcpi - ac)
      : null;

    const tcpiScheduleAdjusted = (bac - ac > 0 && spi && spi > 0)
      ? (bac - ev) / ((bac - ac) * spi)
      : null;

    const projections: ProjectionRow[] = [];

    const startD = project.project_start ? new Date(project.project_start) : null;
    const finishD = project.project_finish ? new Date(project.project_finish) : null;
    const totalMonths = (startD && finishD)
      ? Math.max(1, Math.ceil(
          (finishD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24 * 30)
        ))
      : 12;

    const monthlyPlannedEv = bac / totalMonths;

    const now = new Date();
    const nowKey = monthKey(now);

    const { data: snaps } = await (admin.from('evm_snapshots') as any)
      .select('month_key, ev, pv, ac')
      .eq('project_id', projectId)
      .order('month_key', { ascending: true });

    const snapshotMap = new Map<string, { ev: number; pv: number; ac: number }>();
    (snaps || []).forEach((s: any) => {
      snapshotMap.set(s.month_key, {
        ev: Number(s.ev) || 0,
        pv: Number(s.pv) || 0,
        ac: Number(s.ac) || 0,
      });
    });

    if (startD) {
      const cursor = new Date(startD.getFullYear(), startD.getMonth(), 1);
      const nowMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      while (cursor <= nowMonth) {
        const k = monthKey(cursor);
        const isCurrentMonth = k === nowKey;
        const snap = snapshotMap.get(k);

        const plannedCum = Math.min(
          bac,
          monthlyPlannedEv * (projections.length + 1)
        );

        if (snap) {
          projections.push({
            month_key: k,
            month_label: monthLabel(k),
            is_actual: true,
            planned_cum_ev: plannedCum,
            planned_cum_ac: plannedCum,
            actual_or_forecast_cum_ev: snap.ev,
            actual_or_forecast_cum_ac: snap.ac,
          });
        } else if (isCurrentMonth) {
          projections.push({
            month_key: k,
            month_label: monthLabel(k),
            is_actual: true,
            planned_cum_ev: plannedCum,
            planned_cum_ac: plannedCum,
            actual_or_forecast_cum_ev: ev,
            actual_or_forecast_cum_ac: ac,
          });
        }
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }

    const spiForCast = spi && spi > 0 ? spi : 1;
    const cpiForCast = cpi && cpi > 0 ? cpi : 1;

    const futureStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    let cumEv = ev;
    let cumAc = ac;
    for (let i = 0; i < PROJECTION_MONTHS; i++) {
      const d = new Date(futureStart.getFullYear(), futureStart.getMonth() + i, 1);
      const k = monthKey(d);
      cumEv = Math.min(bac, cumEv + monthlyPlannedEv * spiForCast);
      cumAc = cumAc + (monthlyPlannedEv * spiForCast) / cpiForCast;
      projections.push({
        month_key: k,
        month_label: monthLabel(k),
        is_actual: false,
        planned_cum_ev: Math.min(bac, monthlyPlannedEv * (projections.length + 1)),
        planned_cum_ac: Math.min(bac, monthlyPlannedEv * (projections.length + 1)),
        actual_or_forecast_cum_ev: cumEv,
        actual_or_forecast_cum_ac: cumAc,
      });
    }

    const pvRatio = bac > 0 ? pv / bac : 0;
    const acRatio = bac > 0 ? ac / bac : 0;
    const health = classifyHealth(pvRatio * 100, 100, acRatio, pvRatio);

    let dataQuality: DataQuality = 'estimate';
    if (acRatio >= 0.5) dataQuality = 'complete';
    else if (acRatio >= 0.1) dataQuality = 'partial';

    let watermark: Watermark = 'DRAFT';
    let watermarkReason: string | null = null;
    if (acRatio < 0.20) {
      watermark = 'UNVERIFIED_COST_DATA';
      watermarkReason = 'Actual cost baru ' + (acRatio * 100).toFixed(1) + '% dari BAC.';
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
      current: {
        bac, pv, ev, ac,
        sv: ev - pv,
        cv: ev - ac,
        spi: spi !== null ? Number(spi.toFixed(3)) : null,
        cpi: cpi !== null ? Number(cpi.toFixed(3)) : null,
        spi_valid: spiCls.valid,
        cpi_valid: cpiCls.valid,
        spi_reason: spiCls.reason,
        cpi_reason: cpiCls.reason,
        tcpi_bac: tcpiBac !== null ? Number(tcpiBac.toFixed(3)) : null,
        tcpi_eac: tcpiEac !== null ? Number(tcpiEac.toFixed(3)) : null,
        tcpi_schedule_adjusted: tcpiScheduleAdjusted !== null ? Number(tcpiScheduleAdjusted.toFixed(3)) : null,
        eac_primary: eacPrimary,
        eac_primary_method: primary.label,
        etc_primary: etcPrimary,
        vac_primary: vacPrimary,
      },
      variants,
      projections,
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
    console.error('[buildExecutiveForecastData]', err);
    return null;
  }
}