import { createAdminClient } from '@/lib/supabase/admin';
import { buildWbsPerformanceData } from './build-wbs-performance';
import {
  classifyThreshold,
  type VarianceTrigger,
  type VarianceNarrative,
  type NarrativeReportData,
} from './types-narrative';
import type { WbsPerformanceMeta, DataQuality, Watermark } from './types';

function currentMonthKey(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

export async function buildNarrativeReportData(
  projectId: string,
  monthKey?: string
): Promise<NarrativeReportData | null> {
  try {
    const mk = monthKey || currentMonthKey();

    const perf = await buildWbsPerformanceData(projectId);
    if (!perf) return null;

    // Build triggers
    const triggers: VarianceTrigger[] = [];

    if (perf.totals.spi_valid && perf.totals.spi !== null) {
      const cls = classifyThreshold(perf.totals.spi);
      if (cls) {
        triggers.push({
          wbs_code: '_PROJECT_',
          wbs_name: 'Project Total',
          metric_type: 'spi',
          metric_value: perf.totals.spi,
          threshold_type: cls.threshold_type,
          severity: cls.severity,
          metric_label: 'SPI',
          threshold_label: 'Total proyek',
        });
      }
    }
    if (perf.totals.cpi_valid && perf.totals.cpi !== null) {
      const cls = classifyThreshold(perf.totals.cpi);
      if (cls) {
        triggers.push({
          wbs_code: '_PROJECT_',
          wbs_name: 'Project Total',
          metric_type: 'cpi',
          metric_value: perf.totals.cpi,
          threshold_type: cls.threshold_type,
          severity: cls.severity,
          metric_label: 'CPI',
          threshold_label: 'Total proyek',
        });
      }
    }
    perf.rows.filter((r) => !r.is_summary).forEach((row) => {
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

    triggers.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
      return a.wbs_code.localeCompare(b.wbs_code);
    });

    // Load narratives
    const admin = createAdminClient();
    let narratives: VarianceNarrative[] = [];
    try {
      const { data } = await (admin.from('variance_narratives') as any)
        .select('*')
        .eq('project_id', projectId)
        .eq('month_key', mk);
      narratives = (data || []) as VarianceNarrative[];
    } catch { /* table might not exist yet -> graceful */ }

    // Watermark logic (reuse dari WBS)
    const pvRatio = perf.totals.pv_ratio;
    const acRatio = perf.totals.ac_ratio;

    let dataQuality: DataQuality = 'estimate';
    if (acRatio >= 0.5) dataQuality = 'complete';
    else if (acRatio >= 0.1) dataQuality = 'partial';

    let watermark: Watermark = 'DRAFT';
    let watermarkReason: string | null = null;
    if (acRatio < 0.20) {
      watermark = 'UNVERIFIED_COST_DATA';
      watermarkReason = 'Actual cost baru ' + (acRatio * 100).toFixed(1) + '% dari BAC (minimal 20% untuk status APPROVED)';
    } else if (dataQuality === 'complete' && narratives.length > 0 && narratives.every((n) => n.status !== 'draft')) {
      watermark = 'APPROVED';
    }

    return {
      project: perf.project,
      company: perf.company,
      month_key: mk,
      summary: {
        bac: perf.totals.bac,
        pv: perf.totals.pv,
        ev: perf.totals.ev,
        ac: perf.totals.ac,
        sv: perf.totals.sv,
        cv: perf.totals.cv,
        spi: perf.totals.spi,
        cpi: perf.totals.cpi,
        spi_valid: perf.totals.spi_valid,
        cpi_valid: perf.totals.cpi_valid,
        spi_reason: perf.totals.spi_reason,
        cpi_reason: perf.totals.cpi_reason,
        health: perf.meta.project_health,
      },
      triggers,
      narratives,
      meta: {
        generated_at: new Date().toISOString(),
        period_label: mk,
        project_health: perf.meta.project_health,
        data_quality: dataQuality,
        watermark,
        watermark_reason: watermarkReason,
      } as WbsPerformanceMeta,
    };
  } catch (err) {
    console.error('[buildNarrativeReportData]', err);
    return null;
  }
}