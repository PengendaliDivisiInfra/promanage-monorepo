'use client';

import ExcelJS from 'exceljs';
import type { WbsPerformanceData } from './types';

// ============================================================
// XLSX Generator -- Format 1 IPMR (WBS Performance)
// Auditor-friendly: formula live di cell (bukan pre-computed)
// ============================================================

function fmtRibuan(n: number): string {
  if (!isFinite(n)) return '0';
  return Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

const COLORS = {
  primary: 'FF1F2937',
  headerBg: 'FFF3F4F6',
  border: 'FFD1D5DB',
  text: 'FF111827',
  muted: 'FF6B7280',
  summaryBg: 'FFEFF6FF',
  totalBg: 'FFE5E7EB',
  emerald: 'FF059669',
  red: 'FFDC2626',
  amber: 'FFD97706',
  blue: 'FF2563EB',
  watermark: 'FFFECACA',
};

export async function generateWbsPerformanceXlsx(
  data: WbsPerformanceData
): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ProManage IPMR Generator';
  wb.created = new Date();

  // ============================================================
  // Sheet 1: Format 1 WBS Performance
  // ============================================================
  const ws = wb.addWorksheet('Format 1 - WBS', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9, // A4
    },
  });

  // ---- Kolom widths ----
  ws.columns = [
    { width: 12 }, // A WBS
    { width: 52 }, // B Uraian
    { width: 16 }, // C BAC
    { width: 16 }, // D PV
    { width: 16 }, // E EV
    { width: 16 }, // F AC
    { width: 16 }, // G SV
    { width: 16 }, // H CV
    { width: 10 }, // I SPI
    { width: 10 }, // J CPI
  ];

  // ---- Header rows ----
  const titleRow = ws.addRow(['LAPORAN KINERJA WBS (IPMR FORMAT 1)']);
  ws.mergeCells('A1:J1');
  titleRow.height = 22;
  titleRow.getCell(1).font = { bold: true, size: 14, color: { argb: COLORS.primary } };
  titleRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  const metaRow = ws.addRow([
    '',
    data.project.name + ' [' + data.project.code + ']',
    '',
    '',
    '',
    '',
    '',
    '',
    'Periode:',
    data.meta.period_label,
  ]);
  ws.mergeCells('B2:G2');
  metaRow.height = 16;
  metaRow.getCell(2).font = { size: 10, color: { argb: COLORS.muted } };
  metaRow.getCell(9).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  metaRow.getCell(9).alignment = { horizontal: 'right' };
  metaRow.getCell(10).font = { size: 10, color: { argb: COLORS.muted } };

  const statusRow = ws.addRow([
    '',
    'Status: ' + data.meta.watermark.replace(/_/g, ' '),
    '',
    '',
    '',
    '',
    '',
    '',
    'Generated:',
    new Date(data.meta.generated_at).toLocaleString('id-ID'),
  ]);
  ws.mergeCells('B3:G3');
  statusRow.height = 16;
  statusRow.getCell(2).font = { bold: true, size: 10, color: { argb: COLORS.amber } };
  statusRow.getCell(9).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  statusRow.getCell(9).alignment = { horizontal: 'right' };
  statusRow.getCell(10).font = { size: 9, color: { argb: COLORS.muted } };

  ws.addRow([]); // blank spacer

  // ---- Header tabel ----
  const headerRow = ws.addRow([
    'WBS',
    'Uraian Pekerjaan',
    'BAC',
    'PV',
    'EV',
    'AC',
    'SV',
    'CV',
    'SPI',
    'CPI',
  ]);
  headerRow.height = 20;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });

  // ---- Data rows dengan FORMULA LIVE ----
  const dataStartRow = ws.rowCount + 1;

  data.rows.forEach((r) => {
    const indent = '  '.repeat(Math.max(0, r.outline_level - 1));
    const rowNumber = ws.rowCount + 1;

    const row = ws.addRow([
      r.wbs || '-',
      indent + r.name,
      r.bac,
      r.pv,
      r.ev,
      r.ac,
      { formula: 'E' + rowNumber + '-D' + rowNumber }, // SV = EV - PV
      { formula: 'E' + rowNumber + '-F' + rowNumber }, // CV = EV - AC
      { formula: 'IF(D' + rowNumber + '=0,"--",E' + rowNumber + '/D' + rowNumber + ')' }, // SPI
      { formula: 'IF(F' + rowNumber + '=0,"--",E' + rowNumber + '/F' + rowNumber + ')' }, // CPI
    ]);
    row.height = 16;

    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
      cell.font = { size: 9, color: { argb: COLORS.text } };
      if (colNumber >= 3 && colNumber <= 8) {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right' };
      } else if (colNumber === 9 || colNumber === 10) {
        cell.numFmt = '0.000';
        cell.alignment = { horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', wrapText: true };
      }

      // Highlight summary rows
      if (r.is_summary) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.summaryBg } };
        cell.font = { size: 9, color: { argb: COLORS.text }, bold: true };
      }

      // Status warna per SPI/CPI
      if (colNumber === 9 && r.spi !== null) {
        const color = r.spi >= 0.95 && r.spi <= 1.05 ? COLORS.emerald : r.spi >= 0.85 ? COLORS.amber : COLORS.red;
        cell.font = { size: 9, color: { argb: color }, bold: true };
      }
      if (colNumber === 10 && r.cpi !== null) {
        const color = r.cpi >= 0.95 && r.cpi <= 1.05 ? COLORS.emerald : cpiColorForXlsx(r.cpi);
        cell.font = { size: 9, color: { argb: color }, bold: true };
      }
      if (colNumber === 7 && r.sv < 0) cell.font = { size: 9, color: { argb: COLORS.red } };
      if (colNumber === 7 && r.sv > 0) cell.font = { size: 9, color: { argb: COLORS.emerald } };
      if (colNumber === 8 && r.cv < 0) cell.font = { size: 9, color: { argb: COLORS.red } };
      if (colNumber === 8 && r.cv > 0) cell.font = { size: 9, color: { argb: COLORS.emerald } };
    });
  });

  const dataEndRow = ws.rowCount;

  // ---- TOTAL row dengan SUM formula ----
  const totalRowNum = ws.rowCount + 1;
  const totalRow = ws.addRow([
    '',
    'TOTAL',
    { formula: 'SUM(C' + dataStartRow + ':C' + dataEndRow + ')' },
    { formula: 'SUM(D' + dataStartRow + ':D' + dataEndRow + ')' },
    { formula: 'SUM(E' + dataStartRow + ':E' + dataEndRow + ')' },
    { formula: 'SUM(F' + dataStartRow + ':F' + dataEndRow + ')' },
    { formula: 'E' + totalRowNum + '-D' + totalRowNum },
    { formula: 'E' + totalRowNum + '-F' + totalRowNum },
    { formula: 'IF(D' + totalRowNum + '=0,"--",E' + totalRowNum + '/D' + totalRowNum + ')' },
    { formula: 'IF(F' + totalRowNum + '=0,"--",E' + totalRowNum + '/F' + totalRowNum + ')' },
  ]);
  totalRow.height = 18;
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { size: 10, bold: true, color: { argb: COLORS.primary } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.totalBg } };
    cell.border = {
      top: { style: 'medium', color: { argb: COLORS.primary } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
    if (colNumber >= 3 && colNumber <= 8) {
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right' };
    } else if (colNumber === 9 || colNumber === 10) {
      cell.numFmt = '0.000';
      cell.alignment = { horizontal: 'right' };
    }
  });

  // ---- Watermark text di baris atas kalau bukan APPROVED ----
  if (data.meta.watermark !== 'APPROVED') {
    const watermarkCell = ws.getCell('A1');
    // Tambahan: tampilkan status besar
    const noteRow = ws.addRow([]);
    const noteRowNum = ws.rowCount + 1;
    const note = ws.addRow([
      '',
      'CATATAN: ' + (data.meta.watermark_reason || 'Status: ' + data.meta.watermark),
    ]);
    ws.mergeCells('B' + noteRowNum + ':J' + noteRowNum);
    note.height = 20;
    note.getCell(2).font = { italic: true, size: 9, color: { argb: COLORS.red } };
    note.getCell(2).alignment = { vertical: 'middle', wrapText: true };
  }

  // ============================================================
  // Sheet 2: Metadata & Audit Info
  // ============================================================
  const meta = wb.addWorksheet('Metadata');
  meta.columns = [{ width: 28 }, { width: 60 }];

  meta.addRow(['ProManage IPMR Report']).font = { bold: true, size: 14 };
  meta.addRow([]);

  const metaPairs: [string, string][] = [
    ['Format', 'IPMR Format 1 -- WBS Performance Report'],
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
    ['', ''],
    ['BAC', 'Rp ' + fmtRibuan(data.totals.bac)],
    ['PV', 'Rp ' + fmtRibuan(data.totals.pv)],
    ['EV', 'Rp ' + fmtRibuan(data.totals.ev)],
    ['AC', 'Rp ' + fmtRibuan(data.totals.ac)],
    ['SV', 'Rp ' + fmtRibuan(data.totals.sv) + ' (' + (data.totals.sv >= 0 ? 'Ahead' : 'Behind') + ')'],
    ['CV', 'Rp ' + fmtRibuan(data.totals.cv) + ' (' + (data.totals.cv >= 0 ? 'Under' : 'Over') + ' budget)'],
    ['SPI', data.totals.spi !== null ? data.totals.spi.toFixed(3) : 'not valid -- ' + (data.totals.spi_reason || '-')],
    ['CPI', data.totals.cpi !== null ? data.totals.cpi.toFixed(3) : 'not valid -- ' + (data.totals.cpi_reason || '-')],
  ];

  metaPairs.forEach(([k, v]) => {
    const row = meta.addRow([k, v]);
    row.getCell(1).font = { bold: true, size: 10 };
    row.getCell(2).font = { size: 10 };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  });

  // ============================================================
  // Serialize
  // ============================================================
  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function cpiColorForXlsx(cpi: number): string {
  if (cpi > 1.5) return COLORS.amber;
  if (cpi >= 0.85) return COLORS.amber;
  return COLORS.red;
}

export async function downloadWbsPerformanceXlsx(
  data: WbsPerformanceData,
  filename?: string
): Promise<void> {
  const blob = await generateWbsPerformanceXlsx(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F1-' + data.project.code + '-' + Date.now() + '.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}