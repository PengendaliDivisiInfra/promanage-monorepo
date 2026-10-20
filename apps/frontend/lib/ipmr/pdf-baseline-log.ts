import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BaselineChangeLogData } from './types-baseline-log';
import { changeTypeLabel } from './types-baseline-log';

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

async function loadLogo(url: string): Promise<string | null> {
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

function drawHeader(doc: jsPDF, data: BaselineChangeLogData, title: string, logo: string | null): number {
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

function drawFooter(doc: jsPDF, data: BaselineChangeLogData) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    doc.text('Dicetak: ' + new Date(data.meta.generated_at).toLocaleString('id-ID'), margin, pageHeight - 8);
    doc.text('Status: ' + data.meta.watermark.replace(/_/g, ' '), pageWidth / 2, pageHeight - 8, { align: 'center' });
    doc.text('Halaman ' + i + ' dari ' + pageCount, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
}

function drawWatermark(doc: jsPDF, text: string) {
  const pageCount = doc.getNumberOfPages();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.saveGraphicsState();
    // @ts-ignore
    doc.setGState(new (doc as any).GState({ opacity: 0.08 }));
    doc.setFontSize(80); doc.setFont('helvetica', 'bold'); doc.setTextColor(200, 30, 30);
    doc.text(text, pw / 2, ph / 2, { align: 'center', angle: 45 });
    doc.restoreGraphicsState();
  }
}

function drawSummary(doc: jsPDF, data: BaselineChangeLogData, startY: number): number {
  const pw = doc.internal.pageSize.getWidth();
  const margin = 12;
  const cardW = (pw - 2 * margin - 3 * 4) / 4;
  const cardH = 16;
  const gap = 4;

  const totalDeltaCost = data.changes.reduce((s, c) => s + (c.summary?.delta_total_cost || 0), 0);
  const totalChangedCost = data.changes.reduce((s, c) => s + (c.summary?.task_count_changed_cost || 0), 0);
  const totalChangedDate = data.changes.reduce((s, c) => s + (c.summary?.task_count_changed_date || 0), 0);

  const cards = [
    { label: 'Total Perubahan', value: String(data.changes.length), sub: 'Entri log', color: COLORS.primary },
    { label: 'Task Ubah Cost', value: String(totalChangedCost), sub: 'Kumulatif', color: COLORS.amber },
    { label: 'Task Ubah Tanggal', value: String(totalChangedDate), sub: 'Kumulatif', color: COLORS.amber },
    { label: 'Delta Cost', value: fmtRp(totalDeltaCost), sub: 'Kumulatif', color: totalDeltaCost >= 0 ? COLORS.emerald : COLORS.red },
  ];
  cards.forEach((c, i) => {
    const x = margin + i * (cardW + gap);
    doc.setDrawColor(...COLORS.border); doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, startY, cardW, cardH, 1, 1, 'FD');
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, startY + 4);
    doc.setFontSize(9); doc.setTextColor(...c.color); doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, startY + 10);
    doc.setFontSize(6); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, startY + 13.5);
  });
  return startY + cardH + 4;
}

function drawTable(doc: jsPDF, data: BaselineChangeLogData, startY: number): number {
  const margin = 12;
  const head = [['#', 'Tanggal', 'SK/Adendum', 'Tipe', 'Slot (from->to)', 'Delta Cost', 'Alasan', 'Approver']];
  const body = data.changes.map((c, i) => [
    String(i + 1),
    c.created_at ? new Date(c.created_at).toLocaleDateString('id-ID') : '-',
    c.sk_number + (c.sk_date ? ' (' + c.sk_date + ')' : ''),
    changeTypeLabel(c.change_type),
    '#' + c.from_slot + ' -> #' + c.to_slot,
    fmtRp(c.summary?.delta_total_cost || 0),
    c.reason,
    c.approver_name || '-',
  ]);

  autoTable(doc, {
    startY: startY + 1,
    margin: { left: margin, right: margin },
    head, body, theme: 'grid',
    styles: { fontSize: 6.5, cellPadding: 1.3, textColor: COLORS.text, lineColor: COLORS.border, lineWidth: 0.1, overflow: 'linebreak' },
    headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 6.5, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 20 },
      2: { cellWidth: 32 },
      3: { cellWidth: 24 },
      4: { cellWidth: 22, halign: 'center' },
      5: { cellWidth: 26, halign: 'right' },
      6: { cellWidth: 'auto' },
      7: { cellWidth: 26 },
    },
  });
  // @ts-ignore
  return (doc as any).lastAutoTable.finalY + 4;
}

function drawSignature(doc: jsPDF, data: BaselineChangeLogData, startY: number) {
  const pw = doc.internal.pageSize.getWidth();
  const margin = 12;
  const y = Math.max(startY, doc.internal.pageSize.getHeight() - 55);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COLORS.text);
  doc.text('Disusun oleh,', margin + 20, y);
  doc.text('Diperiksa oleh,', pw / 2 - 30, y);
  doc.text('Disetujui oleh,', pw - margin - 60, y);
  const lineY = y + 25;
  doc.setDrawColor(...COLORS.border);
  doc.line(margin + 5, lineY, margin + 55, lineY);
  doc.line(pw / 2 - 45, lineY, pw / 2 + 5, lineY);
  doc.line(pw - margin - 75, lineY, pw - margin - 15, lineY);
  doc.setFontSize(7); doc.setTextColor(...COLORS.muted);
  doc.text('Cost Control', margin + 20, lineY + 3);
  doc.text('Project Manager', pw / 2 - 30, lineY + 3);
  doc.text(data.project.owner_name || 'Owner / Direksi', pw - margin - 65, lineY + 3);
}

export async function generateBaselineLogPdf(data: BaselineChangeLogData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const logo = data.company.logo_url ? await loadLogo(data.company.logo_url) : null;
  const startY = drawHeader(doc, data, 'BASELINE CHANGE LOG (IPMR FORMAT 3)', logo);
  const afterSummary = drawSummary(doc, data, startY);
  const endY = drawTable(doc, data, afterSummary + 2);
  const pageHeight = doc.internal.pageSize.getHeight();
  if (endY + 55 < pageHeight - 15) {
    drawSignature(doc, data, endY + 5);
  } else {
    doc.addPage();
    const newY = drawHeader(doc, data, 'LEMBAR PENGESAHAN', logo);
    drawSignature(doc, data, newY + 10);
  }
  if (data.meta.watermark !== 'APPROVED') drawWatermark(doc, data.meta.watermark.replace(/_/g, ' '));
  drawFooter(doc, data);
  return doc.output('blob');
}

export async function downloadBaselineLogPdf(data: BaselineChangeLogData, filename?: string): Promise<void> {
  const blob = await generateBaselineLogPdf(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F3-' + data.project.code + '-' + Date.now() + '.pdf';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function printBaselineLogPdf(data: BaselineChangeLogData): Promise<void> {
  const blob = await generateBaselineLogPdf(data);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}