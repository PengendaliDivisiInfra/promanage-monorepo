import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { NarrativeReportData, NarrativeReportOptions, VarianceNarrative } from './types-narrative';

const COLORS = {
  primary: [31, 41, 55] as [number, number, number],
  border: [209, 213, 219] as [number, number, number],
  text: [17, 24, 39] as [number, number, number],
  muted: [107, 114, 128] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  blue_soft: [239, 246, 255] as [number, number, number],
};

function fmtRp(n: number | null): string {
  if (n === null || !isFinite(n)) return '--';
  return 'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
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
  } catch { return null; }
}

function drawHeader(doc: jsPDF, data: NarrativeReportData, title: string, logo: string | null): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const headerHeight = 32;
  if (logo) { try { doc.addImage(logo, 'PNG', margin, 10, 18, 18); } catch {} }
  const textStartX = logo ? margin + 22 : margin;

  doc.setFontSize(11); doc.setTextColor(...COLORS.primary); doc.setFont('helvetica', 'bold');
  doc.text(data.company.name || 'Nama Perusahaan', textStartX, 15);
  doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COLORS.muted);
  doc.text(data.company.address || '-', textStartX, 20);

  doc.setFontSize(9); doc.setTextColor(...COLORS.primary); doc.setFont('helvetica', 'bold');
  const rightX = pageWidth - margin;
  doc.text(data.project.name, rightX, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...COLORS.muted);
  doc.text('[' + data.project.code + ']', rightX, 19, { align: 'right' });
  if (data.project.contract_number) {
    doc.text('Kontrak: ' + data.project.contract_number, rightX, 23, { align: 'right' });
  }
  doc.setDrawColor(...COLORS.border);
  doc.line(margin, headerHeight, pageWidth - margin, headerHeight);

  doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.primary);
  doc.text(title, pageWidth / 2, headerHeight + 6, { align: 'center' });
  doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COLORS.muted);
  doc.text('Periode: ' + data.meta.period_label, pageWidth / 2, headerHeight + 11, { align: 'center' });
  return headerHeight + 15;
}

function drawFooter(doc: jsPDF, data: NarrativeReportData) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    const genAt = new Date(data.meta.generated_at).toLocaleString('id-ID');
    doc.text('Dicetak: ' + genAt, margin, pageHeight - 8);
    doc.text('Status: ' + data.meta.watermark.replace(/_/g, ' '), pageWidth / 2, pageHeight - 8, { align: 'center' });
    doc.text('Halaman ' + i + ' dari ' + pageCount, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
}

function drawWatermark(doc: jsPDF, text: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.saveGraphicsState();
    // @ts-ignore
    doc.setGState(new (doc as any).GState({ opacity: 0.08 }));
    doc.setFontSize(80); doc.setFont('helvetica', 'bold'); doc.setTextColor(200, 30, 30);
    doc.text(text, pageWidth / 2, pageHeight / 2, { align: 'center', angle: 45 });
    doc.restoreGraphicsState();
  }
}

function drawSummaryCards(doc: jsPDF, data: NarrativeReportData, startY: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const cardWidth = (pageWidth - 2 * margin - 3 * 4) / 4;
  const cardHeight = 16;
  const gap = 4;
  const s = data.summary;

  const row1 = [
    { label: 'BAC', value: fmtRp(s.bac), sub: 'Budget at Completion', color: COLORS.primary },
    { label: 'EV', value: fmtRp(s.ev), sub: 'Earned Value', color: COLORS.primary },
    { label: 'AC', value: fmtRp(s.ac), sub: 'Actual Cost', color: COLORS.primary },
    { label: 'SV', value: fmtRp(s.sv), sub: s.sv >= 0 ? 'Ahead' : 'Behind', color: s.sv >= 0 ? COLORS.emerald : COLORS.red },
  ];
  row1.forEach((c, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setDrawColor(...COLORS.border); doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 1, 1, 'FD');
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, startY + 4);
    doc.setFontSize(9); doc.setTextColor(...c.color); doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, startY + 10);
    doc.setFontSize(6); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, startY + 13.5);
  });
  const row2Y = startY + cardHeight + 2;
  const row2 = [
    { label: 'CV', value: fmtRp(s.cv), sub: s.cv >= 0 ? 'Under budget' : 'Over budget', color: s.cv >= 0 ? COLORS.emerald : COLORS.red },
    { label: 'SPI', value: fmtIdx(s.spi), sub: s.spi_valid ? 'Schedule Perf. Index' : (s.spi_reason || 'not valid'), color: !s.spi_valid ? COLORS.muted : ((s.spi as number) >= 0.95 ? COLORS.emerald : COLORS.red) },
    { label: 'CPI', value: fmtIdx(s.cpi), sub: s.cpi_valid ? 'Cost Perf. Index' : (s.cpi_reason || 'not valid'), color: !s.cpi_valid ? COLORS.muted : ((s.cpi as number) >= 0.95 && (s.cpi as number) <= 1.05 ? COLORS.emerald : COLORS.amber) },
    { label: 'Triggers', value: String(data.triggers.length), sub: 'Narasi wajib diisi', color: data.triggers.length > 0 ? COLORS.amber : COLORS.emerald },
  ];
  row2.forEach((c, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setDrawColor(...COLORS.border); doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, row2Y, cardWidth, cardHeight, 1, 1, 'FD');
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, row2Y + 4);
    doc.setFontSize(9); doc.setTextColor(...c.color); doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, row2Y + 10);
    doc.setFontSize(6); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, row2Y + 13.5);
  });
  return row2Y + cardHeight + 4;
}

function drawVarianceTable(doc: jsPDF, data: NarrativeReportData, startY: number): number {
  const margin = 12;
  doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.primary);
  doc.text('Ringkasan Variance Terdeteksi', margin, startY);

  const head = [['WBS', 'Uraian', 'Metric', 'Nilai', 'Threshold', 'Severity']];
  const body = data.triggers.map((t) => [
    t.wbs_code,
    t.wbs_name,
    t.metric_label,
    t.metric_value !== null ? t.metric_value.toFixed(3) : '--',
    t.threshold_label,
    t.severity === 'critical' ? 'CRITICAL' : 'WARNING',
  ]);

  autoTable(doc, {
    startY: startY + 3,
    margin: { left: margin, right: margin },
    head, body, theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.5, textColor: COLORS.text, lineColor: COLORS.border, lineWidth: 0.1 },
    headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 20, halign: 'left' },
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 18, halign: 'right' },
      4: { cellWidth: 55, halign: 'left' },
      5: { cellWidth: 22, halign: 'center' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 5) {
        const val = String(hookData.cell.raw);
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.textColor = val === 'CRITICAL' ? COLORS.red : COLORS.amber;
      }
    },
  });
  // @ts-ignore
  return (doc as any).lastAutoTable.finalY + 6;
}

function drawNarrativeSection(doc: jsPDF, data: NarrativeReportData, startY: number): number {
  const margin = 12;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;

  doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.primary);
  doc.text('Analisis Penyebab & Rencana Perbaikan (Narrative)', margin, y);
  y += 5;

  const narrativeMap = new Map<string, VarianceNarrative>();
  data.narratives.forEach((n) => {
    narrativeMap.set(n.wbs_code + '|' + n.metric_type, n);
  });

  data.triggers.forEach((t, idx) => {
    if (y > pageHeight - 60) {
      doc.addPage();
      y = drawHeader(doc, data, 'NARRATIVE (LANJUTAN)', null) + 5;
    }

    const n = narrativeMap.get(t.wbs_code + '|' + t.metric_type);

    // Header box
    doc.setDrawColor(...(t.severity === 'critical' ? COLORS.red : COLORS.amber));
    doc.setLineWidth(0.6);
    doc.line(margin, y, margin + 3, y);
    doc.setLineWidth(0.1);

    doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.primary);
    doc.text((idx + 1) + '. [' + t.metric_label + ' = ' + (t.metric_value !== null ? t.metric_value.toFixed(3) : '--') + '] ' + t.wbs_name, margin + 5, y + 1);
    y += 4;

    doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COLORS.muted);
    doc.text('WBS: ' + t.wbs_code + ' | Severity: ' + t.severity.toUpperCase() + ' | ' + t.threshold_label, margin + 5, y + 1);
    y += 6;

    if (n && n.root_cause && n.root_cause.trim()) {
      doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.text);
      doc.text('Root Cause:', margin + 5, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      const causeLines = doc.splitTextToSize(n.root_cause, pageWidth - 2 * margin - 10);
      doc.text(causeLines, margin + 5, y);
      y += causeLines.length * 4 + 2;
    } else {
      doc.setFontSize(8); doc.setFont('helvetica', 'italic'); doc.setTextColor(...COLORS.red);
      doc.text('(Belum diisi)', margin + 5, y);
      y += 6;
    }

    if (n && n.corrective_action && n.corrective_action.trim()) {
      doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.text);
      doc.text('Corrective Action:', margin + 5, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      const actionLines = doc.splitTextToSize(n.corrective_action, pageWidth - 2 * margin - 10);
      doc.text(actionLines, margin + 5, y);
      y += actionLines.length * 4 + 2;
    }

    if (n) {
      const meta: string[] = [];
      if (n.target_resolution_date) meta.push('Target selesai: ' + n.target_resolution_date);
      if (n.responsible_party) meta.push('PIC: ' + n.responsible_party);
      if (meta.length > 0) {
        doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COLORS.muted);
        doc.text(meta.join(' | '), margin + 5, y);
        y += 4;
      }
    }

    y += 4;
  });

  return y;
}

function drawSignature(doc: jsPDF, data: NarrativeReportData, startY: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const y = Math.max(startY, doc.internal.pageSize.getHeight() - 55);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COLORS.text);
  doc.text('Disusun oleh,', margin + 20, y);
  doc.text('Diperiksa oleh,', pageWidth / 2 - 30, y);
  doc.text('Disetujui oleh,', pageWidth - margin - 60, y);

  const lineY = y + 25;
  doc.setDrawColor(...COLORS.border);
  doc.line(margin + 5, lineY, margin + 55, lineY);
  doc.line(pageWidth / 2 - 45, lineY, pageWidth / 2 + 5, lineY);
  doc.line(pageWidth - margin - 75, lineY, pageWidth - margin - 15, lineY);

  doc.setFontSize(7); doc.setTextColor(...COLORS.muted);
  doc.text('Project Manager', margin + 20, lineY + 3);
  doc.text('QC / Cost Control', pageWidth / 2 - 30, lineY + 3);
  doc.text(data.project.owner_name || 'Owner / Direksi', pageWidth - margin - 65, lineY + 3);
}

export async function generateNarrativeReportPdf(
  data: NarrativeReportData,
  options: NarrativeReportOptions = { include_signature: true, orientation: 'portrait' }
): Promise<Blob> {
  const doc = new jsPDF({ orientation: options.orientation, unit: 'mm', format: 'a4' });
  const logo = data.company.logo_url ? await loadImageAsBase64(data.company.logo_url) : null;

  const startY = drawHeader(doc, data, 'NARRATIVE & VARIANCE ANALYSIS (IPMR FORMAT 4)', logo);
  const afterCards = drawSummaryCards(doc, data, startY);
  const afterVariance = drawVarianceTable(doc, data, afterCards + 2);
  const endY = drawNarrativeSection(doc, data, afterVariance + 2);

  if (options.include_signature) {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (endY + 55 < pageHeight - 15) {
      drawSignature(doc, data, endY + 5);
    } else {
      doc.addPage();
      const newY = drawHeader(doc, data, 'LEMBAR PENGESAHAN', logo);
      drawSignature(doc, data, newY + 10);
    }
  }

  if (data.meta.watermark !== 'APPROVED') {
    drawWatermark(doc, data.meta.watermark.replace(/_/g, ' '));
  }
  drawFooter(doc, data);
  return doc.output('blob');
}

export async function downloadNarrativeReportPdf(
  data: NarrativeReportData,
  filename?: string,
  options?: NarrativeReportOptions
): Promise<void> {
  const blob = await generateNarrativeReportPdf(data, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F4-' + data.project.code + '-' + data.month_key + '.pdf';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function printNarrativeReportPdf(
  data: NarrativeReportData,
  options?: NarrativeReportOptions
): Promise<void> {
  const blob = await generateNarrativeReportPdf(data, options);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}