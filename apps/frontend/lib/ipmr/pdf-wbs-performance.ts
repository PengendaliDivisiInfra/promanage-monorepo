import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { WbsPerformanceData, WbsPerformanceOptions } from './types';

// ============================================================
// COLORS
// ============================================================
const COLORS = {
  primary: [31, 41, 55] as [number, number, number],
  header_bg: [243, 244, 246] as [number, number, number],
  border: [209, 213, 219] as [number, number, number],
  text: [17, 24, 39] as [number, number, number],
  muted: [107, 114, 128] as [number, number, number],
  accent: [37, 99, 235] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  blue_soft: [239, 246, 255] as [number, number, number],
};

function fmtRibuan(n: number): string {
  if (!isFinite(n)) return '0';
  return Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

function fmtIdx(v: number | null): string {
  if (v === null || !isFinite(v)) return '--';
  return v.toFixed(3);
}

async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// ============================================================
// Draw header halaman
// ============================================================
function drawHeader(
  doc: jsPDF,
  data: WbsPerformanceData,
  title: string,
  logoBase64: string | null
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const headerHeight = 32;

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);

  if (logoBase64) {
    try {
      doc.addImage(logoBase64, 'PNG', margin, 10, 18, 18);
    } catch {}
  }

  const textStartX = logoBase64 ? margin + 22 : margin;

  doc.setFontSize(11);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text(data.company.name || 'Nama Perusahaan', textStartX, 15);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.muted);
  const addr = data.company.address || '-';
  doc.text(addr, textStartX, 20);

  doc.setFontSize(9);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  const rightX = pageWidth - margin;
  doc.text(data.project.name, rightX, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text('[' + data.project.code + ']', rightX, 19, { align: 'right' });
  if (data.project.contract_number) {
    doc.text('Kontrak: ' + data.project.contract_number, rightX, 23, { align: 'right' });
  }

  doc.setDrawColor(...COLORS.border);
  doc.line(margin, headerHeight, pageWidth - margin, headerHeight);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text(title, pageWidth / 2, headerHeight + 6, { align: 'center' });

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.muted);
  doc.text('Periode: ' + data.meta.period_label, pageWidth / 2, headerHeight + 11, { align: 'center' });

  return headerHeight + 15;
}

// ============================================================
// Draw footer dengan page number
// ============================================================
function drawFooter(doc: jsPDF, data: WbsPerformanceData) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    const genAt = new Date(data.meta.generated_at).toLocaleString('id-ID');
    doc.text('Dicetak: ' + genAt, margin, pageHeight - 8);
    doc.text('Status: ' + data.meta.watermark.replace(/_/g, ' '), pageWidth / 2, pageHeight - 8, { align: 'center' });
    doc.text('Halaman ' + i + ' dari ' + pageCount, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
}

// ============================================================
// Watermark diagonal (semua halaman)
// ============================================================
function drawWatermark(doc: jsPDF, text: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.saveGraphicsState();
    // @ts-ignore -- jsPDF GState API
    doc.setGState(new (doc as any).GState({ opacity: 0.08 }));
    doc.setFontSize(80);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(200, 30, 30);
    doc.text(text, pageWidth / 2, pageHeight / 2, {
      align: 'center',
      angle: 45,
    });
    doc.restoreGraphicsState();
  }
}

// ============================================================
// Ringkasan atas: 8 kartu (BAC/PV/EV/AC + SV/CV/SPI/CPI)
// ============================================================
function drawSummaryCards(doc: jsPDF, data: WbsPerformanceData, startY: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const cardWidth = (pageWidth - 2 * margin - 3 * 4) / 4;
  const cardHeight = 16;
  const gap = 4;

  const cards = [
    { label: 'BAC', value: 'Rp ' + fmtRibuan(data.totals.bac), sub: 'Budget at Completion', color: COLORS.primary },
    { label: 'PV', value: 'Rp ' + fmtRibuan(data.totals.pv), sub: 'Planned Value', color: COLORS.primary },
    { label: 'EV', value: 'Rp ' + fmtRibuan(data.totals.ev), sub: 'Earned Value', color: COLORS.primary },
    { label: 'AC', value: 'Rp ' + fmtRibuan(data.totals.ac), sub: 'Actual Cost', color: COLORS.primary },
  ];

  cards.forEach((c, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setDrawColor(...COLORS.border);
    doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 1, 1, 'FD');

    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, startY + 4);

    doc.setFontSize(9);
    doc.setTextColor(...COLORS.primary);
    doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, startY + 10);

    doc.setFontSize(6);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, startY + 13.5);
  });

  const row2Y = startY + cardHeight + 2;
  const cards2 = [
    {
      label: 'SV',
      value: 'Rp ' + fmtRibuan(data.totals.sv),
      sub: data.totals.sv >= 0 ? 'Ahead' : 'Behind',
      color: data.totals.sv >= 0 ? COLORS.emerald : COLORS.red,
    },
    {
      label: 'CV',
      value: 'Rp ' + fmtRibuan(data.totals.cv),
      sub: data.totals.cv >= 0 ? 'Under budget' : 'Over budget',
      color: data.totals.cv >= 0 ? COLORS.emerald : COLORS.red,
    },
    {
      label: 'SPI',
      value: fmtIdx(data.totals.spi),
      sub: data.totals.spi_valid ? 'Schedule Perf. Index' : (data.totals.spi_reason || 'not valid'),
      color: !data.totals.spi_valid
        ? COLORS.muted
        : (data.totals.spi as number) >= 0.95
        ? COLORS.emerald
        : COLORS.red,
    },
    {
      label: 'CPI',
      value: fmtIdx(data.totals.cpi),
      sub: data.totals.cpi_valid ? 'Cost Perf. Index' : (data.totals.cpi_reason || 'not valid'),
      color: !data.totals.cpi_valid
        ? COLORS.muted
        : (data.totals.cpi as number) >= 0.95 && (data.totals.cpi as number) <= 1.05
        ? COLORS.emerald
        : COLORS.amber,
    },
  ];

  cards2.forEach((c, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setDrawColor(...COLORS.border);
    doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, row2Y, cardWidth, cardHeight, 1, 1, 'FD');

    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, row2Y + 4);

    doc.setFontSize(9);
    doc.setTextColor(...c.color);
    doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, row2Y + 10);

    doc.setFontSize(6);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, row2Y + 13.5);
  });

  return row2Y + cardHeight + 4;
}

// ============================================================
// Tabel WBS Performance
// ============================================================
function drawWbsTable(doc: jsPDF, data: WbsPerformanceData, startY: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  const head = [[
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
  ]];

  const body = data.rows.map((r) => {
    const indent = '  '.repeat(Math.max(0, r.outline_level - 1));
    return [
      r.wbs || '-',
      indent + r.name,
      fmtRibuan(r.bac),
      fmtRibuan(r.pv),
      fmtRibuan(r.ev),
      fmtRibuan(r.ac),
      fmtRibuan(r.sv),
      fmtRibuan(r.cv),
      fmtIdx(r.spi),
      fmtIdx(r.cpi),
    ];
  });

  // Totals row
  body.push([
    '',
    'TOTAL',
    fmtRibuan(data.totals.bac),
    fmtRibuan(data.totals.pv),
    fmtRibuan(data.totals.ev),
    fmtRibuan(data.totals.ac),
    fmtRibuan(data.totals.sv),
    fmtRibuan(data.totals.cv),
    fmtIdx(data.totals.spi),
    fmtIdx(data.totals.cpi),
  ]);

  const summaryRowIndices = data.rows
    .map((r, i) => (r.is_summary ? i : -1))
    .filter((i) => i >= 0);
  const totalRowIndex = body.length - 1;

  autoTable(doc, {
    startY,
    margin: { left: margin, right: margin },
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 7,
      cellPadding: 1.5,
      textColor: COLORS.text,
      lineColor: COLORS.border,
      lineWidth: 0.1,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'left' },
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 22, halign: 'right' },
      3: { cellWidth: 22, halign: 'right' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 20, halign: 'right' },
      7: { cellWidth: 20, halign: 'right' },
      8: { cellWidth: 12, halign: 'right' },
      9: { cellWidth: 12, halign: 'right' },
    },
    didParseCell: (hookData) => {
      // Highlight summary rows
      if (hookData.section === 'body') {
        if (summaryRowIndices.includes(hookData.row.index)) {
          hookData.cell.styles.fillColor = COLORS.blue_soft;
          hookData.cell.styles.fontStyle = 'bold';
        }
        if (hookData.row.index === totalRowIndex) {
          hookData.cell.styles.fillColor = [229, 231, 235];
          hookData.cell.styles.fontStyle = 'bold';
          hookData.cell.styles.fontSize = 7.5;
        }
      }
    },
  });

  // @ts-ignore -- autotable returns lastAutoTable property
  return (doc as any).lastAutoTable.finalY + 4;
}

// ============================================================
// Signature block
// ============================================================
function drawSignature(doc: jsPDF, data: WbsPerformanceData, startY: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const y = Math.max(startY, doc.internal.pageSize.getHeight() - 55);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);
  doc.text('Disusun oleh,', margin + 20, y);
  doc.text('Diperiksa oleh,', pageWidth / 2 - 30, y);
  doc.text('Disetujui oleh,', pageWidth - margin - 60, y);

  const lineY = y + 25;
  doc.setDrawColor(...COLORS.border);
  doc.line(margin + 5, lineY, margin + 55, lineY);
  doc.line(pageWidth / 2 - 45, lineY, pageWidth / 2 + 5, lineY);
  doc.line(pageWidth - margin - 75, lineY, pageWidth - margin - 15, lineY);

  doc.setFontSize(7);
  doc.setTextColor(...COLORS.muted);
  doc.text('Site Engineer', margin + 20, lineY + 3);
  doc.text('Project Manager', pageWidth / 2 - 30, lineY + 3);
  doc.text(data.project.owner_name || 'Owner / Direksi', pageWidth - margin - 65, lineY + 3);
}

// ============================================================
// Generate PDF
// ============================================================
export async function generateWbsPerformancePdf(
  data: WbsPerformanceData,
  options: WbsPerformanceOptions = {
    include_cover: true,
    include_signature: true,
    orientation: 'landscape',
  }
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: options.orientation,
    unit: 'mm',
    format: 'a4',
  });

  const logoBase64 = data.company.logo_url
    ? await loadImageAsBase64(data.company.logo_url)
    : null;

  // ---- Header + summary + table ----
  const startY = drawHeader(doc, data, 'LAPORAN KINERJA WBS (IPMR FORMAT 1)', logoBase64);
  const afterCards = drawSummaryCards(doc, data, startY);
  const endY = drawWbsTable(doc, data, afterCards + 2);

  // ---- Signature ----
  if (options.include_signature) {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (endY + 55 < pageHeight - 15) {
      drawSignature(doc, data, endY + 5);
    } else {
      doc.addPage();
      const newY = drawHeader(doc, data, 'LEMBAR PENGESAHAN', logoBase64);
      drawSignature(doc, data, newY + 10);
    }
  }

  // ---- Watermark (kalau bukan APPROVED) ----
  if (data.meta.watermark !== 'APPROVED') {
    drawWatermark(doc, data.meta.watermark.replace(/_/g, ' '));
  }

  // ---- Footer ----
  drawFooter(doc, data);

  return doc.output('blob');
}

export async function downloadWbsPerformancePdf(
  data: WbsPerformanceData,
  filename?: string,
  options?: WbsPerformanceOptions
): Promise<void> {
  const blob = await generateWbsPerformancePdf(data, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F1-' + data.project.code + '-' + Date.now() + '.pdf';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function printWbsPerformancePdf(
  data: WbsPerformanceData,
  options?: WbsPerformanceOptions
): Promise<void> {
  const blob = await generateWbsPerformancePdf(data, options);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}