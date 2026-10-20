'use client';

import ExcelJS from 'exceljs';
import type { ObsReportData } from './types-obs';

function fmtRibuan(n: number): string {
  if (!isFinite(n)) return '0';
  return Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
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
};

export async function generateObsReportXlsx(data: ObsReportData): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ProManage IPMR Generator';
  wb.created = new Date();

  const ws = wb.addWorksheet('Format 2 - OBS', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: {
      orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9,
    },
  });

  ws.columns = [
    { width: 16 }, // A OBS
    { width: 40 }, // B Nama
    { width: 8 },  // C Tasks
    { width: 16 }, // D BAC
    { width: 16 }, // E PV
    { width: 16 }, // F EV
    { width: 16 }, // G AC
    { width: 16 }, // H SV
    { width: 16 }, // I CV
    { width: 10 }, // J SPI
    { width: 10 }, // K CPI
  ];

  const titleRow = ws.addRow(['LAPORAN KINERJA OBS (IPMR FORMAT 2)']);
  ws.mergeCells('A1:K1');
  titleRow.height = 22;
  titleRow.getCell(1).font = { bold: true, size: 14, color: { argb: COLORS.primary } };
  titleRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  const metaRow = ws.addRow([
    '', data.project.name + ' [' + data.project.code + ']',
    '', '', '', '', '', '', '',
    'Periode:', data.meta.period_label,
  ]);
  ws.mergeCells('B2:I2');
  metaRow.height = 16;
  metaRow.getCell(2).font = { size: 10, color: { argb: COLORS.muted } };
  metaRow.getCell(10).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  metaRow.getCell(10).alignment = { horizontal: 'right' };
  metaRow.getCell(11).font = { size: 10, color: { argb: COLORS.muted } };

  const statusRow = ws.addRow([
    '', 'Status: ' + data.meta.watermark.replace(/_/g, ' '),
    '', '', '', '', '', '', '',
    'Generated:', new Date(data.meta.generated_at).toLocaleString('id-ID'),
  ]);
  ws.mergeCells('B3:I3');
  statusRow.height = 16;
  statusRow.getCell(2).font = { bold: true, size: 10, color: { argb: COLORS.amber } };
  statusRow.getCell(10).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  statusRow.getCell(10).alignment = { horizontal: 'right' };
  statusRow.getCell(11).font = { size: 9, color: { argb: COLORS.muted } };

  ws.addRow([]);

  const headerRow = ws.addRow([
    'OBS Code', 'Divisi / Fungsi', 'Tasks', 'BAC', 'PV', 'EV', 'AC', 'SV', 'CV', 'SPI', 'CPI',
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

  const dataStartRow = ws.rowCount + 1;

  data.rows.forEach((r) => {
    const rowNumber = ws.rowCount + 1;
    const row = ws.addRow([
      r.obs_code,
      r.obs_name,
      r.task_count,
      r.bac, r.pv, r.ev, r.ac,
      { formula: 'F' + rowNumber + '-E' + rowNumber }, // SV = EV - PV
      { formula: 'F' + rowNumber + '-G' + rowNumber }, // CV = EV - AC
      { formula: 'IF(E' + rowNumber + '=0,"--",F' + rowNumber + '/E' + rowNumber + ')' }, // SPI
      { formula: 'IF(G' + rowNumber + '=0,"--",F' + rowNumber + '/G' + rowNumber + ')' }, // CPI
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
      if (colNumber === 3) {
        cell.alignment = { horizontal: 'center' };
      } else if (colNumber >= 4 && colNumber <= 9) {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right' };
      } else if (colNumber === 10 || colNumber === 11) {
        cell.numFmt = '0.000';
        cell.alignment = { horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', wrapText: true };
      }

      if (colNumber === 10 && r.spi !== null) {
        const color = r.spi >= 0.95 && r.spi <= 1.05 ? COLORS.emerald : r.spi >= 0.85 ? COLORS.amber : COLORS.red;
        cell.font = { size: 9, color: { argb: color }, bold: true };
      }
      if (colNumber === 11 && r.cpi !== null) {
        const color = r.cpi >= 0.95 && r.cpi <= 1.05 ? COLORS.emerald : r.cpi >= 0.85 ? COLORS.amber : COLORS.red;
        cell.font = { size: 9, color: { argb: color }, bold: true };
      }
      if (colNumber === 8 && r.sv < 0) cell.font = { size: 9, color: { argb: COLORS.red } };
      if (colNumber === 8 && r.sv > 0) cell.font = { size: 9, color: { argb: COLORS.emerald } };
      if (colNumber === 9 && r.cv < 0) cell.font = { size: 9, color: { argb: COLORS.red } };
      if (colNumber === 9 && r.cv > 0) cell.font = { size: 9, color: { argb: COLORS.emerald } };
    });
  });

  const dataEndRow = ws.rowCount;
  const totalRowNum = ws.rowCount + 1;
  const totalRow = ws.addRow([
    '', 'TOTAL',
    { formula: 'SUM(C' + dataStartRow + ':C' + dataEndRow + ')' },
    { formula: 'SUM(D' + dataStartRow + ':D' + dataEndRow + ')' },
    { formula: 'SUM(E' + dataStartRow + ':E' + dataEndRow + ')' },
    { formula: 'SUM(F' + dataStartRow + ':F' + dataEndRow + ')' },
    { formula: 'SUM(G' + dataStartRow + ':G' + dataEndRow + ')' },
    { formula: 'F' + totalRowNum + '-E' + totalRowNum },
    { formula: 'F' + totalRowNum + '-G' + totalRowNum },
    { formula: 'IF(E' + totalRowNum + '=0,"--",F' + totalRowNum + '/E' + totalRowNum + ')' },
    { formula: 'IF(G' + totalRowNum + '=0,"--",F' + totalRowNum + '/G' + totalRowNum + ')' },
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
    if (colNumber === 3) {
      cell.alignment = { horizontal: 'center' };
    } else if (colNumber >= 4 && colNumber <= 9) {
      cell.numFmt = '#,##0';
      cell.alignment = { horizontal: 'right' };
    } else if (colNumber === 10 || colNumber === 11) {
      cell.numFmt = '0.000';
      cell.alignment = { horizontal: 'right' };
    }
  });

  if (data.meta.watermark !== 'APPROVED') {
    const noteRowNum = ws.rowCount + 1;
    const note = ws.addRow([
      '', 'CATATAN: ' + (data.meta.watermark_reason || 'Status: ' + data.meta.watermark),
    ]);
    ws.mergeCells('B' + noteRowNum + ':K' + noteRowNum);
    note.height = 20;
    note.getCell(2).font = { italic: true, size: 9, color: { argb: COLORS.red } };
    note.getCell(2).alignment = { vertical: 'middle', wrapText: true };
  }

  // Metadata
  const meta = wb.addWorksheet('Metadata');
  meta.columns = [{ width: 28 }, { width: 60 }];
  meta.addRow(['ProManage IPMR Report']).font = { bold: true, size: 14 };
  meta.addRow([]);
  const metaPairs: [string, string][] = [
    ['Format', 'IPMR Format 2 -- OBS / Functional Report'],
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
    ['SV', 'Rp ' + fmtRibuan(data.totals.sv)],
    ['CV', 'Rp ' + fmtRibuan(data.totals.cv)],
    ['SPI', data.totals.spi !== null ? data.totals.spi.toFixed(3) : 'not valid'],
    ['CPI', data.totals.cpi !== null ? data.totals.cpi.toFixed(3) : 'not valid'],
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

export async function downloadObsReportXlsx(
  data: ObsReportData,
  filename?: string
): Promise<void> {
  const blob = await generateObsReportXlsx(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F2-' + data.project.code + '-' + Date.now() + '.xlsx';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}