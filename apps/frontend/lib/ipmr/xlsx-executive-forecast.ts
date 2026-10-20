'use client';

import ExcelJS from 'exceljs';
import type { ExecutiveForecastData } from './types-forecast';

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
  headerLight: 'FFF3F4F6',
};

export async function generateExecutiveForecastXlsx(data: ExecutiveForecastData): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ProManage IPMR Generator';
  wb.created = new Date();

  const cur = data.current;

  // ============================================================
  // Sheet 1: Executive Summary
  // ============================================================
  const ws1 = wb.addWorksheet('Executive Summary', {
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws1.columns = [{ width: 32 }, { width: 26 }, { width: 42 }];

  const title1 = ws1.addRow(['IPMR FORMAT 5 - EXECUTIVE FORECASTING SUMMARY']);
  ws1.mergeCells('A1:C1');
  title1.height = 22;
  title1.getCell(1).font = { bold: true, size: 13, color: { argb: COLORS.primary } };
  title1.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  ws1.addRow([]);
  const info: [string, string][] = [
    ['Project', data.project.name + ' [' + data.project.code + ']'],
    ['Lokasi', data.project.location || '-'],
    ['Kontrak', data.project.contract_number || '-'],
    ['Owner', data.project.owner_name || '-'],
    ['Periode', data.meta.period_label],
    ['Watermark', data.meta.watermark.replace(/_/g, ' ')],
  ];
  info.forEach(([k, v]) => {
    const r = ws1.addRow([k, v, '']);
    r.getCell(1).font = { bold: true, size: 10, color: { argb: COLORS.muted } };
    r.getCell(2).font = { size: 10, color: { argb: COLORS.text } };
    ws1.mergeCells('B' + r.number + ':C' + r.number);
  });

  ws1.addRow([]);
  const sHead = ws1.addRow(['Metrik', 'Nilai', 'Keterangan']);
  sHead.eachCell((c) => {
    c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });

  const metrics: [string, string, string][] = [
    ['BAC', fmtRp(cur.bac), 'Budget at Completion'],
    ['PV', fmtRp(cur.pv), 'Planned Value'],
    ['EV', fmtRp(cur.ev), 'Earned Value'],
    ['AC', fmtRp(cur.ac), 'Actual Cost'],
    ['SV', fmtRp(cur.sv), cur.sv >= 0 ? 'Ahead' : 'Behind'],
    ['CV', fmtRp(cur.cv), cur.cv >= 0 ? 'Under budget' : 'Over budget'],
    ['SPI', cur.spi !== null ? cur.spi.toFixed(3) : 'not valid', cur.spi_reason || ''],
    ['CPI', cur.cpi !== null ? cur.cpi.toFixed(3) : 'not valid', cur.cpi_reason || ''],
    ['EAC (primary)', fmtRp(cur.eac_primary), cur.eac_primary_method],
    ['ETC (primary)', fmtRp(cur.etc_primary), 'Estimate to Complete'],
    ['VAC (primary)', fmtRp(cur.vac_primary), (cur.vac_primary !== null && cur.vac_primary >= 0) ? 'Under' : 'Over'],
    ['TCPI (BAC)', cur.tcpi_bac !== null ? cur.tcpi_bac.toFixed(3) : '--', 'To-complete perf. index terhadap BAC'],
    ['TCPI (EAC)', cur.tcpi_eac !== null ? cur.tcpi_eac.toFixed(3) : '--', 'To-complete perf. index terhadap EAC'],
  ];
  metrics.forEach(([k, v, d]) => {
    const r = ws1.addRow([k, v, d]);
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
  // Sheet 2: EAC Variants (live formulas)
  // ============================================================
  const ws2 = wb.addWorksheet('EAC Variants', {
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws2.columns = [
    { width: 40 }, { width: 42 }, { width: 22 }, { width: 22 }, { width: 22 },
  ];

  const title2 = ws2.addRow(['EAC VARIANTS (PMI / ANSI-EIA-748)']);
  ws2.mergeCells('A1:E1');
  title2.height = 20;
  title2.getCell(1).font = { bold: true, size: 12, color: { argb: COLORS.primary } };
  title2.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  // Note baris untuk formula live
  const noteRow = ws2.addRow([
    'Live inputs: BAC, EV, AC, CPI, SPI (edit cell C3:C5 untuk re-kalkulasi)',
  ]);
  ws2.mergeCells('A2:E2');
  noteRow.getCell(1).font = { italic: true, size: 9, color: { argb: COLORS.muted } };

  // Basis values untuk formula
  const baseRow = ws2.addRow(['Input', 'BAC', 'EV', 'AC', 'CPI']);
  baseRow.eachCell((c) => { c.font = { bold: true, size: 9, color: { argb: COLORS.muted } }; });
  const valRow = ws2.addRow(['Value', cur.bac, cur.ev, cur.ac, cur.cpi ?? 0]);
  valRow.eachCell((c, i) => {
    c.font = { size: 9 };
    if (i >= 2) { c.numFmt = '#,##0'; }
    c.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });
  const BAC_REF = 'B5';
  const EV_REF = 'C5';
  const AC_REF = 'D5';
  const CPI_REF = 'E5';

  ws2.addRow([]);
  const vHead = ws2.addRow(['Metode', 'Formula', 'EAC', 'ETC', 'VAC']);
  vHead.eachCell((c) => {
    c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });

  // EAC = BAC / CPI
  const r1 = ws2.addRow([
    'BAC / CPI (typical)',
    'EAC = ' + BAC_REF + ' / ' + CPI_REF,
    { formula: 'IF(' + CPI_REF + '=0,"--",' + BAC_REF + '/' + CPI_REF + ')' },
    { formula: 'IF(' + CPI_REF + '=0,"--",' + BAC_REF + '/' + CPI_REF + '-' + AC_REF + ')' },
    { formula: 'IF(' + CPI_REF + '=0,"--",' + BAC_REF + '-' + BAC_REF + '/' + CPI_REF + ')' },
  ]);

  // EAC = AC + (BAC - EV)
  const r2 = ws2.addRow([
    'AC + (BAC - EV) (atypical)',
    'EAC = ' + AC_REF + ' + (' + BAC_REF + ' - ' + EV_REF + ')',
    { formula: AC_REF + '+(' + BAC_REF + '-' + EV_REF + ')' },
    { formula: '(' + BAC_REF + '-' + EV_REF + ')' },
    { formula: BAC_REF + '-' + AC_REF + '-(' + BAC_REF + '-' + EV_REF + ')' },
  ]);

  // EAC = AC + (BAC - EV) / (CPI * SPI) -- pakai SPI dari current
  const SPI_REF = cur.spi ?? 1;
  const r3 = ws2.addRow([
    'AC + (BAC - EV)/(CPI x SPI) (composite)',
    'EAC = ' + AC_REF + ' + (' + BAC_REF + ' - ' + EV_REF + ')/(' + CPI_REF + ' x ' + SPI_REF.toFixed(3) + ')',
    { formula: AC_REF + '+(' + BAC_REF + '-' + EV_REF + ')/(' + CPI_REF + '*' + SPI_REF.toFixed(3) + ')' },
    { formula: '(' + BAC_REF + '-' + EV_REF + ')/(' + CPI_REF + '*' + SPI_REF.toFixed(3) + ')' },
    { formula: BAC_REF + '-' + AC_REF + '-(' + BAC_REF + '-' + EV_REF + ')/(' + CPI_REF + '*' + SPI_REF.toFixed(3) + ')' },
  ]);

  [r1, r2, r3].forEach((row) => {
    row.eachCell((c, i) => {
      c.font = { size: 10 };
      if (i >= 3) { c.numFmt = '#,##0'; c.alignment = { horizontal: 'right' }; }
      c.border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
    });
  });

  // ============================================================
  // Sheet 3: Proyeksi 6 Bulan
  // ============================================================
  const ws3 = wb.addWorksheet('Proyeksi 6 Bulan', {
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws3.columns = [
    { width: 18 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 },
  ];
  const title3 = ws3.addRow(['PROYEKSI 6 BULAN KE DEPAN']);
  ws3.mergeCells('A1:F1');
  title3.height = 20;
  title3.getCell(1).font = { bold: true, size: 12, color: { argb: COLORS.primary } };
  title3.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  ws3.addRow([]);
  const pHead = ws3.addRow(['Bulan', 'Status', 'Plan EV', 'Plan AC', 'Forecast EV', 'Forecast AC']);
  pHead.eachCell((c) => {
    c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });

  data.projections.forEach((p) => {
    const r = ws3.addRow([
      p.month_label,
      p.is_actual ? 'Actual' : 'Forecast',
      p.planned_cum_ev,
      p.planned_cum_ac,
      p.actual_or_forecast_cum_ev,
      p.actual_or_forecast_cum_ac,
    ]);
    r.eachCell((c, i) => {
      c.font = { size: 10 };
      if (i >= 3) { c.numFmt = '#,##0'; c.alignment = { horizontal: 'right' }; }
      if (i === 2) {
        c.font = { size: 10, bold: true, color: { argb: p.is_actual ? COLORS.emerald : COLORS.amber } };
      }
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
    ['Format', 'IPMR Format 5 -- Executive Forecasting Summary'],
    ['Standar', 'NDIA / ANSI-EIA-748 / PMBOK 7th Ed.'],
    ['Project', data.project.name],
    ['Project Code', data.project.code],
    ['Lokasi', data.project.location || '-'],
    ['Kontrak', data.project.contract_number || '-'],
    ['Owner', data.project.owner_name || '-'],
    ['', ''],
    ['Periode', data.meta.period_label],
    ['Generated At', new Date(data.meta.generated_at).toLocaleString('id-ID')],
    ['Watermark', data.meta.watermark.replace(/_/g, ' ')],
    ['Watermark Reason', data.meta.watermark_reason || '-'],
    ['Data Quality', data.meta.data_quality],
    ['Project Health', data.meta.project_health.replace(/_/g, ' ')],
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

export async function downloadExecutiveForecastXlsx(
  data: ExecutiveForecastData,
  filename?: string
): Promise<void> {
  const blob = await generateExecutiveForecastXlsx(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F5-' + data.project.code + '-' + Date.now() + '.xlsx';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}