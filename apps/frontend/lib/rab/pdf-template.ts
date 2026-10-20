// ============================================================
// PDF Template — Layout jsPDF untuk RAB (Plan + Actual)
// ============================================================
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { RabData, RabItem, ResourceItem, PdfOptions } from './types';

const COLORS = {
  primary: [31, 41, 55] as [number, number, number],
  header_bg: [243, 244, 246] as [number, number, number],
  border: [209, 213, 219] as [number, number, number],
  text: [17, 24, 39] as [number, number, number],
  muted: [107, 114, 128] as [number, number, number],
  accent: [37, 99, 235] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
};

function formatCurrency(n: number): string {
  if (!isFinite(n)) return 'Rp 0';
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

function formatNumber(n: number, decimals = 2): string {
  if (!isFinite(n)) return '0';
  return n.toLocaleString('id-ID', { maximumFractionDigits: decimals });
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

async function drawHeader(doc: jsPDF, data: RabData, title: string, logoBase64: string | null): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const headerHeight = 32;

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);

  if (logoBase64) {
    try { doc.addImage(logoBase64, 'PNG', margin, 10, 18, 18); } catch { /* skip */ }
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
  const contact = [data.company.phone, data.company.email].filter(Boolean).join(' · ');
  doc.text(addr, textStartX, 20);
  if (contact) doc.text(contact, textStartX, 24);

  doc.setFontSize(9);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  const rightX = pageWidth - margin;
  doc.text(data.project.name, rightX, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text(`[${data.project.code}]`, rightX, 19, { align: 'right' });
  if (data.project.location) doc.text(data.project.location, rightX, 23, { align: 'right' });
  if (data.project.contract_number) doc.text(`Kontrak: ${data.project.contract_number}`, rightX, 27, { align: 'right' });

  doc.setDrawColor(...COLORS.border);
  doc.line(margin, headerHeight, pageWidth - margin, headerHeight);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text(title, pageWidth / 2, headerHeight + 6, { align: 'center' });

  return headerHeight + 12;
}

function drawFooter(doc: jsPDF, data: RabData) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text(`Dicetak: ${new Date(data.generated_at).toLocaleString('id-ID')}`, margin, pageHeight - 8);
    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }
}

async function drawCover(doc: jsPDF, data: RabData, logoBase64: string | null) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const cx = pageWidth / 2;

  if (logoBase64) {
    try { doc.addImage(logoBase64, 'PNG', cx - 20, 30, 40, 40); } catch { /* skip */ }
  }

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text(data.company.name || 'Nama Perusahaan', cx, 90, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.muted);
  if (data.company.address) doc.text(data.company.address, cx, 98, { align: 'center' });
  const contact = [data.company.phone, data.company.email].filter(Boolean).join(' · ');
  if (contact) doc.text(contact, cx, 104, { align: 'center' });

  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(1);
  doc.line(60, 120, pageWidth - 60, 120);

  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('RENCANA ANGGARAN BIAYA', cx, 140, { align: 'center' });
  doc.text('(RAB)', cx, 152, { align: 'center' });

  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.muted);
  doc.text('Sesuai SE DJBK No. 47/SE/Dk/2026', cx, 162, { align: 'center' });

  const boxY = 180;
  const boxWidth = 140;
  const boxX = cx - boxWidth / 2;

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.setFillColor(...COLORS.header_bg);
  doc.rect(boxX, boxY, boxWidth, 60, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(...COLORS.muted);
  doc.text('PROYEK', boxX + 5, boxY + 8);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  const projName = doc.splitTextToSize(data.project.name, boxWidth - 10);
  doc.text(projName, boxX + 5, boxY + 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.muted);
  let infoY = boxY + 16 + projName.length * 6 + 2;

  const infos = [
    ['Kode', data.project.code],
    ['Lokasi', data.project.location || '-'],
    ['No. Kontrak', data.project.contract_number || '-'],
    ['Tanggal Kontrak', data.project.contract_date || '-'],
    ['Pemilik', data.project.owner_name || '-'],
  ];
  for (const [label, value] of infos) {
    doc.text(`${label}: ${value}`, boxX + 5, infoY);
    infoY += 5;
  }

  doc.setFontSize(9);
  doc.setTextColor(...COLORS.muted);
  doc.text('TOTAL RAB (Plan)', cx, boxY + 75, { align: 'center' });

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.accent);
  doc.text(formatCurrency(data.grand_total), cx, boxY + 87, { align: 'center' });

  // "Disusun" di paling bawah halaman (hindari overlap)
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.muted);
  doc.text(
    'Disusun: ' + new Date(data.generated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    cx,
    pageHeight - 15,
    { align: 'center' }
  );
}

async function drawRabTable(doc: jsPDF, data: RabData, logoBase64: string | null, startY: number): Promise<number> {
  const rows = data.items.map((item) => {
    const indent = '  '.repeat(item.outline_level);
    const subtotalRab = item.subtotal;
    const subtotalRap = item.subtotal_actual || item.subtotal;
    const variance = subtotalRab - subtotalRap;
    let varLabel = '';
    // VAR (%) = (Cost - Actual) / Cost x 100
    // Positive = HEMAT (favorable/hijau), Negative = BOROS (unfavorable/merah)
    if (!item.is_summary) {
      const varPct = subtotalRab > 0 ? (variance / subtotalRab) * 100 : 0;
      if (Math.abs(varPct) < 0.01) {
        varLabel = '-';
      } else {
        const sign = varPct > 0 ? '+' : '';
        varLabel = `${sign}${varPct.toFixed(2)}%`;
      }
    }
    return [
      item.wbs_code,
      indent + item.task_name,
      item.is_summary ? '-' : (item.unit || item.volume_unit || '-'),
      item.is_summary ? '-' : formatNumber(item.volume),
      item.is_summary ? '-' : formatCurrency(item.unit_price),
      item.is_summary ? '-' : formatCurrency(item.unit_price_actual || item.unit_price),
      formatCurrency(subtotalRab),
      formatCurrency(subtotalRap),
      varLabel,
    ];
  });

  autoTable(doc, {
    startY,
    head: [['WBS', 'Uraian Pekerjaan', 'Sat.', 'Volume', 'Harsat RAB', 'Harsat RAP', 'Jumlah RAB', 'Jumlah RAP', 'VAR']],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: COLORS.text,
      lineColor: COLORS.border,
      lineWidth: 0.1,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 7,
    },
    columnStyles: {
      0: { cellWidth: 12, fontStyle: 'bold' },
      1: { cellWidth: 'auto', cellPadding: 2 },
      2: { cellWidth: 8, halign: 'center' },
      3: { cellWidth: 12, halign: 'right' },
      4: { cellWidth: 18, halign: 'right' },
      5: { cellWidth: 18, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 22, halign: 'right' },
      8: { cellWidth: 18, halign: 'right' },
    },
    didParseCell: (dataCell) => {
      if (dataCell.section === 'body') {
        const rowIdx = dataCell.row.index;
        const item = data.items[rowIdx];

        if (item?.is_summary) {
          dataCell.cell.styles.fontStyle = 'bold';
          dataCell.cell.styles.fillColor = COLORS.header_bg;
        }

        // Color VAR column (index 8)
        if (dataCell.column.index === 8) {
          const subRab = Number(item?.subtotal) || 0;
          const subRap = Number(item?.subtotal_actual || item?.subtotal) || 0;
          const varPct = subRab > 0 ? ((subRab - subRap) / subRab) * 100 : 0;
          if (Math.abs(varPct) < 0.01) {
            dataCell.cell.styles.textColor = COLORS.muted;
          } else if (varPct > 0) {
            dataCell.cell.styles.textColor = COLORS.emerald;
            dataCell.cell.styles.fontStyle = 'bold';
          } else {
            dataCell.cell.styles.textColor = COLORS.red;
            dataCell.cell.styles.fontStyle = 'bold';
          }
        }
      }
    },
    margin: { left: 15, right: 15, bottom: 18 },
  });

  // Summary box
  const finalY = (doc as any).lastAutoTable.finalY + 8;
  const pageWidth = doc.internal.pageSize.getWidth();
  const boxWidth = 100;
  const boxX = pageWidth - 10 - boxWidth;

  let y = finalY;

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);

  // Header komparasi
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Deskripsi', boxX, y);
  doc.text('RAB (Plan)', boxX + 50, y, { align: 'right' });
  doc.text('RAP (Actual)', pageWidth - 10, y, { align: 'right' });
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);
  const lines: Array<[string, number, number, boolean]> = [
    ['Total Pekerjaan', data.total_rab, data.total_actual, false],
    [`Overhead (${data.overhead_pct}%)`, data.total_overhead, data.total_actual_overhead, false],
  ];

  for (const [label, rab, rap] of lines) {
    doc.text(label, boxX, y);
    doc.text(formatCurrency(rab), boxX + 50, y, { align: 'right' });
    doc.text(formatCurrency(rap), pageWidth - 10, y, { align: 'right' });
    y += 4;
  }

  doc.line(boxX, y, pageWidth - 10, y);
  y += 3;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.accent);
  doc.text('GRAND TOTAL', boxX, y + 3);
  doc.text(formatCurrency(data.grand_total), boxX + 50, y + 3, { align: 'right' });
  doc.setTextColor(...COLORS.emerald);
  doc.text(formatCurrency(data.grand_total_actual), pageWidth - 10, y + 3, { align: 'right' });

  y += 10;

  // Variance
  const variance = data.total_rab - data.total_actual;
  const varColor = variance >= 0 ? COLORS.emerald : COLORS.red;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...varColor);
  doc.text(`Variance: ${variance >= 0 ? '' : '+'}${formatCurrency(Math.abs(variance))} (${data.variance_pct >= 0 ? '-' : '+'}${Math.abs(data.variance_pct).toFixed(2)}%)`, pageWidth - 10, y, { align: 'right' });

  // Return Y position after summary box (untuk posisi signature)
  return y + 5;
}

function drawResourceSection(doc: jsPDF, title: string, items: any[], total: number, startY: number, pageWidth: number): number {
  if (items.length === 0) return startY;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text(title, 12, startY);

  const rows = items.map((r: any) => {
    const subtotalRab = r.subtotal;
    const subtotalRap = r.subtotal_actual || r.subtotal;
    const variance = subtotalRab - subtotalRap;
    let varLabel = '-';
    const varPct = subtotalRab > 0 ? (variance / subtotalRab) * 100 : 0;
    if (Math.abs(varPct) >= 0.01) {
      const sign = varPct > 0 ? '+' : '';
      varLabel = `${sign}${varPct.toFixed(2)}%`;
    }
    return [
      r.hsd_code,
      r.hsd_name,
      r.unit,
      formatNumber(r.total_qty),
      formatCurrency(r.unit_price),
      formatCurrency(r.unit_price_actual || r.unit_price),
      formatCurrency(subtotalRab),
      formatCurrency(subtotalRap),
      varLabel,
    ];
  });

  autoTable(doc, {
    startY: startY + 3,
    head: [['Kode', 'Nama', 'Sat.', 'Total', 'Harsat RAB', 'Harsat RAP', 'Subtotal RAB', 'Subtotal RAP', 'VAR']],
    body: rows,
    foot: [[
      '', '', '', '', '', 'TOTAL',
      formatCurrency(total),
      formatCurrency(items.reduce((s: number, r: any) => s + (r.subtotal_actual || 0), 0)),
      (() => {
        const varTotal = total - items.reduce((s: number, r: any) => s + (r.subtotal_actual || 0), 0);
        if (Math.abs(varTotal) < 1) return '-';
        const sign = varTotal > 0 ? '-' : '+';
        return `${sign}${formatCurrency(Math.abs(varTotal))}`;
      })(),
    ]],
    theme: 'striped',
    styles: { fontSize: 7, cellPadding: 1.5 },
    headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
    footStyles: { fillColor: COLORS.header_bg, textColor: COLORS.primary, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 16 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 10, halign: 'center' },
      3: { cellWidth: 16, halign: 'right' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 22, halign: 'right' },
      8: { cellWidth: 22, halign: 'right' },
    },
    margin: { left: 15, right: 15, bottom: 18 },
  });

  return (doc as any).lastAutoTable.finalY + 10;
}

function drawSignature(doc: jsPDF, data: RabData, startY: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const colWidth = (pageWidth - 2 * margin) / 3;
  const blockHeight = 45;

  // Auto page break kalau tidak cukup
  let y = startY + 10;
  if (y + blockHeight > pageHeight - 20) {
    doc.addPage();
    y = 30;
  }

  // Divider line di atas
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.line(margin, y - 5, pageWidth - margin, y - 5);

  const signatures = [
    { label: 'Disusun Oleh', role: 'Pelaksana' },
    { label: 'Diperiksa Oleh', role: 'Pengawas' },
    { label: 'Disetujui Oleh', role: 'Pemilik Pekerjaan' },
  ];

  const centerY = y + 5;

  for (let i = 0; i < signatures.length; i++) {
    const sig = signatures[i];
    const xStart = margin + i * colWidth;
    const xCenter = xStart + colWidth / 2;

    // Label (Disusun Oleh)
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.text);
    doc.text(sig.label, xCenter, centerY, { align: 'center' });

    // Space untuk tanda tangan (35mm)
    const lineY = centerY + 35;

    // Signature line (lebih tebal)
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(xStart + 8, lineY, xStart + colWidth - 8, lineY);

    // Role label di bawah line
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(sig.role, xCenter, lineY + 5, { align: 'center' });

    // Reset untuk kolom berikutnya
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.text);
  }
}

export async function generateRabPdf(
  data: RabData,
  options: PdfOptions = { include_cover: true, include_rab: true, include_resources: true, include_signature: true, orientation: 'portrait' }
): Promise<Blob> {
  const doc = new jsPDF({ orientation: options.orientation || 'portrait', unit: 'mm', format: 'a4' });

  const logoBase64 = data.company.logo_url ? await loadImageAsBase64(data.company.logo_url) : null;

  if (options.include_cover) {
    await drawCover(doc, data, logoBase64);
    doc.addPage();
  }

  if (options.include_rab) {
    const startY = await drawHeader(doc, data, 'RINCIAN ANGGARAN BIAYA', logoBase64);
    const tableEndY = await drawRabTable(doc, data, logoBase64, startY);

    if (options.include_signature) {
      const pageHeight = doc.internal.pageSize.getHeight();
      // Cek apakah masih muat signature block (butuh ~55mm)
      if (tableEndY + 55 < pageHeight - 15) {
        drawSignature(doc, data, tableEndY);
      } else {
        doc.addPage();
        const newY = await drawHeader(doc, data, 'LEMBAR PENGESAHAN', logoBase64);
        drawSignature(doc, data, newY);
      }
    }
  }

  if (options.include_resources) {
    doc.addPage();
    const startY = await drawHeader(doc, data, 'REKAPITULASI SUMBER DAYA', logoBase64);
    const pageWidth = doc.internal.pageSize.getWidth();

    let y = startY + 3;
    y = drawResourceSection(doc, 'A. TENAGA KERJA (UPAH)', data.resources.upah, data.resources.total_upah, y, pageWidth);

    if (y + 40 > doc.internal.pageSize.getHeight() - 20) {
      doc.addPage();
      y = await drawHeader(doc, data, 'REKAPITULASI SUMBER DAYA (lanj.)', logoBase64);
    }
    y = drawResourceSection(doc, 'B. BAHAN / MATERIAL', data.resources.bahan, data.resources.total_bahan, y, pageWidth);

    if (y + 40 > doc.internal.pageSize.getHeight() - 20) {
      doc.addPage();
      y = await drawHeader(doc, data, 'REKAPITULASI SUMBER DAYA (lanj.)', logoBase64);
    }
    y = drawResourceSection(doc, 'C. PERALATAN', data.resources.alat, data.resources.total_alat, y, pageWidth);
  }

  drawFooter(doc, data);
  return doc.output('blob');
}

export async function printRabPdf(data: RabData, options?: PdfOptions): Promise<void> {
  const blob = await generateRabPdf(data, options);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function downloadRabPdf(data: RabData, filename?: string, options?: PdfOptions): Promise<void> {
  const blob = await generateRabPdf(data, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `RAB-${data.project.code}-${Date.now()}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}