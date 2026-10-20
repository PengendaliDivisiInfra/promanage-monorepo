'use client';

import ExcelJS from 'exceljs';
import type { BaselineChangeLogData } from './types-baseline-log';
import { changeTypeLabel } from './types-baseline-log';

function fmtRp(n: number | null): string {
  if (n === null || !isFinite(n)) return '--';
  return 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

const COLORS = {
  primary: 'FF1F2937',
  border: 'FFD1D5DB',
  text: 'FF111827',
  muted: 'FF6B7280',
  emerald: 'FF059669',
  red: 'FFDC2626',
  amber: 'FFD97706',
};

export async function generateBaselineLogXlsx(data: BaselineChangeLogData): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ProManage IPMR Generator';
  wb.created = new Date();

  const ws = wb.addWorksheet('Format 3 - Baseline Log', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  ws.columns = [
    { width: 6 }, { width: 14 }, { width: 30 }, { width: 22 },
    { width: 18 }, { width: 18 }, { width: 50 }, { width: 24 }, { width: 16 },
  ];

  const t = ws.addRow(['BASELINE CHANGE LOG (IPMR FORMAT 3)']);
  ws.mergeCells('A1:I1');
  t.height = 22;
  t.getCell(1).font = { bold: true, size: 14, color: { argb: COLORS.primary } };
  t.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

  const m = ws.addRow(['', data.project.name + ' [' + data.project.code + ']', '', '', '', '', '', 'Periode:', data.meta.period_label]);
  ws.mergeCells('B2:G2');
  m.getCell(2).font = { size: 10, color: { argb: COLORS.muted } };
  m.getCell(8).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  m.getCell(8).alignment = { horizontal: 'right' };
  m.getCell(9).font = { size: 10, color: { argb: COLORS.muted } };

  const s = ws.addRow(['', 'Status: ' + data.meta.watermark.replace(/_/g, ' '), '', '', '', '', '', 'Total Entri:', String(data.changes.length)]);
  ws.mergeCells('B3:G3');
  s.getCell(2).font = { bold: true, size: 10, color: { argb: COLORS.amber } };
  s.getCell(8).font = { bold: true, size: 9, color: { argb: COLORS.muted } };
  s.getCell(8).alignment = { horizontal: 'right' };
  s.getCell(9).font = { size: 10, color: { argb: COLORS.muted } };
  ws.addRow([]);

  const header = ws.addRow(['#', 'Tanggal', 'SK / Adendum', 'Tipe', 'From Slot', 'To Slot', 'Alasan Perubahan', 'Approver', 'Delta Cost']);
  header.height = 20;
  header.eachCell((c) => {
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

  data.changes.forEach((c, i) => {
    const row = ws.addRow([
      i + 1,
      c.created_at ? new Date(c.created_at).toLocaleDateString('id-ID') : '-',
      c.sk_number + (c.sk_date ? ' (' + c.sk_date + ')' : ''),
      changeTypeLabel(c.change_type),
      '#' + c.from_slot,
      '#' + c.to_slot,
      c.reason,
      c.approver_name || '-',
      c.summary?.delta_total_cost || 0,
    ]);
    row.height = 30;
    row.eachCell((cell, col) => {
      cell.border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
      cell.font = { size: 9, color: { argb: COLORS.text } };
      cell.alignment = { vertical: 'top', wrapText: true };
      if (col === 1 || col === 5 || col === 6) cell.alignment = { horizontal: 'center', vertical: 'top' };
      if (col === 9) {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'top' };
        const v = Number(cell.value || 0);
        cell.font = { size: 9, bold: true, color: { argb: v >= 0 ? COLORS.emerald : COLORS.red } };
      }
    });
  });

  // Total row (live formula)
  const dataStart = 6;
  const dataEnd = ws.rowCount;
  const totalRow = ws.addRow(['', '', '', '', '', '', 'TOTAL', '', { formula: 'SUM(I' + dataStart + ':I' + dataEnd + ')' }]);
  totalRow.eachCell((cell, col) => {
    cell.font = { size: 10, bold: true, color: { argb: COLORS.primary } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } };
    cell.border = {
      top: { style: 'medium', color: { argb: COLORS.primary } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
    if (col === 7) cell.alignment = { horizontal: 'right' };
    if (col === 9) { cell.numFmt = '#,##0'; cell.alignment = { horizontal: 'right' }; }
  });

  // Metadata sheet
  const meta = wb.addWorksheet('Metadata');
  meta.columns = [{ width: 28 }, { width: 60 }];
  meta.addRow(['ProManage IPMR Report']).font = { bold: true, size: 14 };
  meta.addRow([]);
  const pairs: [string, string][] = [
    ['Format', 'IPMR Format 3 -- Baseline Change Log'],
    ['Standar', 'NDIA / ANSI-EIA-748 / PMBOK 7th Ed.'],
    ['Project', data.project.name],
    ['Project Code', data.project.code],
    ['Periode', data.meta.period_label],
    ['Generated At', new Date(data.meta.generated_at).toLocaleString('id-ID')],
    ['Watermark', data.meta.watermark.replace(/_/g, ' ')],
    ['Jumlah Entri', String(data.changes.length)],
  ];
  pairs.forEach(([k, v]) => {
    const row = meta.addRow([k, v]);
    row.getCell(1).font = { bold: true, size: 10 };
    row.getCell(2).font = { size: 10 };
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function downloadBaselineLogXlsx(data: BaselineChangeLogData, filename?: string): Promise<void> {
  const blob = await generateBaselineLogXlsx(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F3-' + data.project.code + '-' + Date.now() + '.xlsx';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}