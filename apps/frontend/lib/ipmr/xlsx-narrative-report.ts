'use client';

import ExcelJS from 'exceljs';
import type { NarrativeReportData, VarianceNarrative } from './types-narrative';

function fmtRp(n: number | null): string {
  if (n === null || !isFinite(n)) return '--';
  return 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

const COLORS = {
  primary: 'FF1F2937',
  border: 'FFD1D5DB',
  text: 'FF111827',
  muted: 'FF6B7280',
  totalBg: 'FFE5E7EB',
  emerald: 'FF059669',
  red: 'FFDC2626',
  amber: 'FFD97706',
  headerBg: 'FFF3F4F6',
};

export async function generateNarrativeReportXlsx(data: NarrativeReportData): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ProManage IPMR Generator';
  wb.created = new Date();

  // ============================================================
  // Sheet 1: Variance Summary
  // ============================================================
  const ws1 = wb.addWorksheet('Variance Summary', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws1.columns = [
    { width: 14 }, { width: 40 }, { width: 10 }, { width: 12 }, { width: 45 }, { width: 14 },
  ];

  const t1 = ws1.addRow(['NARRATIVE & VARIANCE ANALYSIS (IPMR FORMAT 4)']);
  ws1.mergeCells('A1:F1');
  t1.height = 22;
  t1.getCell(1).font = { bold: true, size: 14, color: { argb: COLORS.primary } };
  t1.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  const m1 = ws1.addRow(['', data.project.name + ' [' + data.project.code + ']', '', '', 'Periode:', data.month_key]);
  ws1.mergeCells('B2:D2');
  m1.getCell(2).font = { size: 10, color: { argb: COLORS.muted } };
  m1.getCell(5).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  m1.getCell(5).alignment = { horizontal: 'right' };
  m1.getCell(6).font = { size: 10, color: { argb: COLORS.muted } };

  const s1 = ws1.addRow(['', 'Status: ' + data.meta.watermark.replace(/_/g, ' '), '', '', 'Triggers:', data.triggers.length]);
  ws1.mergeCells('B3:D3');
  s1.getCell(2).font = { bold: true, size: 10, color: { argb: COLORS.amber } };
  s1.getCell(5).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  s1.getCell(5).alignment = { horizontal: 'right' };
  s1.getCell(6).font = { size: 10, color: { argb: COLORS.muted } };
  ws1.addRow([]);

  const header1 = ws1.addRow(['WBS', 'Uraian', 'Metric', 'Nilai', 'Threshold', 'Severity']);
  header1.height = 20;
  header1.eachCell((c) => {
    c.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });

  data.triggers.forEach((t) => {
    const r = ws1.addRow([
      t.wbs_code,
      t.wbs_name,
      t.metric_label,
      t.metric_value,
      t.threshold_label,
      t.severity.toUpperCase(),
    ]);
    r.eachCell((c, i) => {
      c.font = { size: 9 };
      c.border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
      if (i === 4) { c.numFmt = '0.000'; c.alignment = { horizontal: 'right' }; }
      if (i === 6) {
        c.font = { size: 9, bold: true, color: { argb: t.severity === 'critical' ? COLORS.red : COLORS.amber } };
        c.alignment = { horizontal: 'center' };
      }
    });
  });

  // ============================================================
  // Sheet 2: Narratives (form untuk auditor -- live)
  // ============================================================
  const ws2 = wb.addWorksheet('Narratives', {
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws2.columns = [
    { width: 14 }, { width: 24 }, { width: 10 }, { width: 12 },
    { width: 45 }, { width: 45 }, { width: 16 }, { width: 22 }, { width: 12 },
  ];

  const t2 = ws2.addRow(['NARRATIVE DETAIL -- Analisis Penyebab & Rencana Perbaikan']);
  ws2.mergeCells('A1:I1');
  t2.height = 20;
  t2.getCell(1).font = { bold: true, size: 12, color: { argb: COLORS.primary } };
  t2.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  ws2.addRow([]);
  const header2 = ws2.addRow([
    'WBS', 'Uraian', 'Metric', 'Nilai',
    'Root Cause', 'Corrective Action',
    'Target Selesai', 'PIC', 'Status',
  ]);
  header2.eachCell((c) => {
    c.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });

  const narrativeMap = new Map<string, VarianceNarrative>();
  data.narratives.forEach((n) => {
    narrativeMap.set(n.wbs_code + '|' + n.metric_type, n);
  });

  data.triggers.forEach((t) => {
    const n = narrativeMap.get(t.wbs_code + '|' + t.metric_type);
    const r = ws2.addRow([
      t.wbs_code,
      t.wbs_name,
      t.metric_label,
      t.metric_value,
      n?.root_cause || '(belum diisi)',
      n?.corrective_action || '(belum diisi)',
      n?.target_resolution_date || '-',
      n?.responsible_party || '-',
      n?.status || 'draft',
    ]);
    r.height = 40;
    r.eachCell((c, i) => {
      c.font = { size: 9 };
      c.alignment = { vertical: 'top', wrapText: true };
      if (i === 4) { c.numFmt = '0.000'; c.alignment = { horizontal: 'right', vertical: 'top' }; }
      c.border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
      if (i === 5 || i === 6) {
        const val = String(c.value || '');
        if (val === '(belum diisi)') c.font = { size: 9, italic: true, color: { argb: COLORS.red } };
      }
      if (i === 9) {
        c.font = { size: 9, bold: true, color: { argb: n?.status === 'submitted' ? COLORS.emerald : COLORS.amber } };
        c.alignment = { horizontal: 'center', vertical: 'top' };
      }
    });
  });

  // ============================================================
  // Sheet 3: Executive Summary
  // ============================================================
  const ws3 = wb.addWorksheet('Executive Summary', {
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws3.columns = [{ width: 28 }, { width: 26 }, { width: 40 }];

  const t3 = ws3.addRow(['EXECUTIVE SUMMARY']);
  ws3.mergeCells('A1:C1');
  t3.getCell(1).font = { bold: true, size: 12, color: { argb: COLORS.primary } };
  t3.getCell(1).alignment = { horizontal: 'center' };
  ws3.addRow([]);

  const s = data.summary;
  const sRows: [string, string, string][] = [
    ['BAC', fmtRp(s.bac), 'Budget at Completion'],
    ['EV', fmtRp(s.ev), 'Earned Value'],
    ['AC', fmtRp(s.ac), 'Actual Cost'],
    ['SV', fmtRp(s.sv), s.sv >= 0 ? 'Ahead' : 'Behind'],
    ['CV', fmtRp(s.cv), s.cv >= 0 ? 'Under budget' : 'Over budget'],
    ['SPI', s.spi !== null ? s.spi.toFixed(3) : 'not valid', s.spi_reason || ''],
    ['CPI', s.cpi !== null ? s.cpi.toFixed(3) : 'not valid', s.cpi_reason || ''],
    ['Project Health', s.health.replace(/_/g, ' '), ''],
    ['Total Triggers', String(data.triggers.length), 'Variance melewati threshold'],
    ['Narratives Filled', String(data.narratives.filter((n) => n.root_cause && n.corrective_action).length), ''],
  ];

  sRows.forEach(([k, v, d]) => {
    const r = ws3.addRow([k, v, d]);
    r.getCell(1).font = { bold: true, size: 10 };
    r.getCell(2).font = { size: 10 };
    r.getCell(3).font = { size: 9, color: { argb: COLORS.muted } };
    r.eachCell((c) => {
      c.border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
    });
  });

  // ============================================================
  // Sheet 4: Metadata
  // ============================================================
  const meta = wb.addWorksheet('Metadata');
  meta.columns = [{ width: 28 }, { width: 60 }];
  meta.addRow(['ProManage IPMR Report']).font = { bold: true, size: 14 };
  meta.addRow([]);
  const metaPairs: [string, string][] = [
    ['Format', 'IPMR Format 4 -- Narrative & Variance Analysis'],
    ['Standar', 'NDIA / ANSI-EIA-748 / PMBOK 7th Ed.'],
    ['Project', data.project.name],
    ['Project Code', data.project.code],
    ['Periode', data.month_key],
    ['Generated At', new Date(data.meta.generated_at).toLocaleString('id-ID')],
    ['Watermark', data.meta.watermark.replace(/_/g, ' ')],
    ['Watermark Reason', data.meta.watermark_reason || '-'],
    ['Data Quality', data.meta.data_quality],
    ['Project Health', data.meta.project_health.replace(/_/g, ' ')],
    ['Threshold (Low)', '< 0.90 warning | < 0.85 critical'],
    ['Threshold (High)', '> 1.10 warning | > 1.15 critical'],
  ];
  metaPairs.forEach(([k, v]) => {
    const row = meta.addRow([k, v]);
    row.getCell(1).font = { bold: true, size: 10 };
    row.getCell(2).font = { size: 10 };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function downloadNarrativeReportXlsx(
  data: NarrativeReportData,
  filename?: string
): Promise<void> {
  const blob = await generateNarrativeReportXlsx(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F4-' + data.project.code + '-' + data.month_key + '.xlsx';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}