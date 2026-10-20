import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ExecutiveForecastData, ExecutiveForecastOptions } from './types-forecast';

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

function drawHeader(doc: jsPDF, data: ExecutiveForecastData, title: string, logo: string | null): number {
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

function drawFooter(doc: jsPDF, data: ExecutiveForecastData) {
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

function drawSummaryCards(doc: jsPDF, data: ExecutiveForecastData, startY: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const cardWidth = (pageWidth - 2 * margin - 3 * 4) / 4;
  const cardHeight = 18;
  const gap = 4;
  const cur = data.current;

  const row1 = [
    { label: 'BAC', value: fmtRp(cur.bac), sub: 'Budget at Completion', color: COLORS.primary },
    { label: 'EAC', value: fmtRp(cur.eac_primary), sub: 'Estimate at Completion (' + cur.eac_primary_method + ')', color: COLORS.amber },
    { label: 'ETC', value: fmtRp(cur.etc_primary), sub: 'Estimate to Complete', color: COLORS.primary },
    { label: 'VAC', value: fmtRp(cur.vac_primary), sub: (cur.vac_primary !== null && cur.vac_primary >= 0) ? 'Under budget' : 'Over budget', color: (cur.vac_primary !== null && cur.vac_primary >= 0) ? COLORS.emerald : COLORS.red },
  ];
  row1.forEach((c, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setDrawColor(...COLORS.border); doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 1, 1, 'FD');
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, startY + 4);
    doc.setFontSize(9); doc.setTextColor(...c.color); doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, startY + 11);
    doc.setFontSize(6); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, startY + 15.5);
  });

  const row2Y = startY + cardHeight + 2;
  const row2 = [
    { label: 'CPI', value: fmtIdx(cur.cpi), sub: cur.cpi_valid ? 'Cost Perf. Index' : (cur.cpi_reason || 'not valid'), color: !cur.cpi_valid ? COLORS.muted : ((cur.cpi as number) >= 0.95 && (cur.cpi as number) <= 1.05 ? COLORS.emerald : COLORS.amber) },
    { label: 'SPI', value: fmtIdx(cur.spi), sub: cur.spi_valid ? 'Schedule Perf. Index' : (cur.spi_reason || 'not valid'), color: !cur.spi_valid ? COLORS.muted : ((cur.spi as number) >= 0.95 ? COLORS.emerald : COLORS.red) },
    { label: 'TCPI (BAC)', value: fmtIdx(cur.tcpi_bac), sub: 'To-complete perf. index', color: COLORS.primary },
    { label: 'TCPI (EAC)', value: fmtIdx(cur.tcpi_eac), sub: 'TCPI terhadap EAC', color: COLORS.primary },
  ];
  row2.forEach((c, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.setDrawColor(...COLORS.border); doc.setFillColor(252, 252, 252);
    doc.roundedRect(x, row2Y, cardWidth, cardHeight, 1, 1, 'FD');
    doc.setFontSize(7); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'bold');
    doc.text(c.label, x + 2, row2Y + 4);
    doc.setFontSize(9); doc.setTextColor(...c.color); doc.setFont('helvetica', 'bold');
    doc.text(c.value, x + 2, row2Y + 11);
    doc.setFontSize(6); doc.setTextColor(...COLORS.muted); doc.setFont('helvetica', 'normal');
    doc.text(c.sub, x + 2, row2Y + 15.5);
  });

  return row2Y + cardHeight + 4;
}

function drawVariantsTable(doc: jsPDF, data: ExecutiveForecastData, startY: number): number {
  const margin = 12;
  doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.primary);
  doc.text('EAC Variants (PMI / ANSI-EIA-748)', margin, startY);
  const tableY = startY + 3;

  const head = [['Metode', 'Formula', 'EAC', 'ETC', 'VAC']];
  const body = data.variants.map((v) => [
    v.label,
    v.formula,
    fmtRp(v.eac),
    fmtRp(v.etc),
    fmtRp(v.vac),
  ]);

  autoTable(doc, {
    startY: tableY,
    margin: { left: margin, right: margin },
    head, body, theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.5, textColor: COLORS.text, lineColor: COLORS.border, lineWidth: 0.1 },
    headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 50, halign: 'left' },
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 30, halign: 'right' },
      3: { cellWidth: 30, halign: 'right' },
      4: { cellWidth: 30, halign: 'right' },
    },
  });

  // @ts-ignore
  return (doc as any).lastAutoTable.finalY + 6;
}

function drawProjectionTable(doc: jsPDF, data: ExecutiveForecastData, startY: number): number {
  const margin = 12;
  doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(...COLORS.primary);
  doc.text('Proyeksi 6 Bulan ke Depan', margin, startY);
  const tableY = startY + 3;

  const head = [['Bulan', 'Status', 'Plan EV', 'Plan AC', 'Forecast EV', 'Forecast AC']];
  const body = data.projections.map((p) => [
    p.month_label,
    p.is_actual ? 'Actual' : 'Forecast',
    fmtRp(p.planned_cum_ev),
    fmtRp(p.planned_cum_ac),
    fmtRp(p.actual_or_forecast_cum_ev),
    fmtRp(p.actual_or_forecast_cum_ac),
  ]);

  autoTable(doc, {
    startY: tableY,
    margin: { left: margin, right: margin },
    head, body, theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.5, textColor: COLORS.text, lineColor: COLORS.border, lineWidth: 0.1 },
    headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7, halign: 'center' },
    columnStyles: {
      0: { cellWidth: 22, halign: 'left' },
      1: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 'auto', halign: 'right' },
      3: { cellWidth: 'auto', halign: 'right' },
      4: { cellWidth: 'auto', halign: 'right' },
      5: { cellWidth: 'auto', halign: 'right' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 1) {
        const val = String(hookData.cell.raw);
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.textColor = val === 'Actual' ? COLORS.emerald : COLORS.amber;
      }
    },
  });

  // @ts-ignore
  return (doc as any).lastAutoTable.finalY + 4;
}

function drawSignature(doc: jsPDF, data: ExecutiveForecastData, startY: number) {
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
  doc.text('Cost Control', margin + 20, lineY + 3);
  doc.text('Project Manager', pageWidth / 2 - 30, lineY + 3);
  doc.text(data.project.owner_name || 'Owner / Direksi', pageWidth - margin - 65, lineY + 3);
}

export async function generateExecutiveForecastPdf(
  data: ExecutiveForecastData,
  options: ExecutiveForecastOptions = { include_signature: true, orientation: 'landscape' }
): Promise<Blob> {
  const doc = new jsPDF({ orientation: options.orientation, unit: 'mm', format: 'a4' });
  const logo = data.company.logo_url ? await loadImageAsBase64(data.company.logo_url) : null;

  const startY = drawHeader(doc, data, 'EXECUTIVE FORECASTING SUMMARY (IPMR FORMAT 5)', logo);
  const afterCards = drawSummaryCards(doc, data, startY);
  const afterVariants = drawVariantsTable(doc, data, afterCards + 2);
  const endY = drawProjectionTable(doc, data, afterVariants + 2);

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

export async function downloadExecutiveForecastPdf(
  data: ExecutiveForecastData,
  filename?: string,
  options?: ExecutiveForecastOptions
): Promise<void> {
  const blob = await generateExecutiveForecastPdf(data, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'IPMR-F5-' + data.project.code + '-' + Date.now() + '.pdf';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function printExecutiveForecastPdf(
  data: ExecutiveForecastData,
  options?: ExecutiveForecastOptions
): Promise<void> {
  const blob = await generateExecutiveForecastPdf(data, options);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}