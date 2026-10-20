'use client';

import jsPDF from 'jspdf';

type ExportOptions = {
  fileName: string;
  projectName: string;
  projectCode?: string | null;
  orientation?: 'landscape' | 'portrait';
};

// Dynamic import html2canvas-pro (client only)
async function captureElement(el: HTMLElement) {
  const mod = await import('html2canvas-pro');
  const html2canvas = mod.default;

  // Ambil dimensi aktual element (bukan viewport)
  const rect = el.getBoundingClientRect();
  const w = Math.ceil(rect.width);
  const h = Math.ceil(rect.height);

  console.log('[html2canvas] capture dims:', {
    offsetW: el.offsetWidth,
    offsetH: el.offsetHeight,
    scrollW: el.scrollWidth,
    scrollH: el.scrollHeight,
    rectW: w,
    rectH: h,
  });

  return html2canvas(el, {
    backgroundColor: '#ffffff',
    scale: 2,
    logging: false,
    useCORS: true,
    // Force capture dimensions to element size (bukan viewport)
    width: w,
    height: h,
    windowWidth: w,
    windowHeight: h,
    scrollX: 0,
    scrollY: 0,
  });
}

// ============================================================
// EXPORT PNG — screenshot element
// ============================================================
export async function exportGanttPng(el: HTMLElement, opts: ExportOptions) {
  const canvas = await captureElement(el);
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = opts.fileName + '.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// ============================================================
// EXPORT PDF — A3 landscape
// ============================================================
export async function exportGanttPdf(el: HTMLElement, opts: ExportOptions) {
  const canvas = await captureElement(el);
  const imgData = canvas.toDataURL('image/png');

  const pdf = new jsPDF({
    orientation: opts.orientation || 'landscape',
    unit: 'mm',
    format: 'a3',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;

  // Header
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text('GANTT CHART', pageW / 2, margin + 6, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(opts.projectName, pageW / 2, margin + 12, { align: 'center' });
  if (opts.projectCode) {
    pdf.setFontSize(8);
    pdf.text('[' + opts.projectCode + ']', pageW / 2, margin + 16, { align: 'center' });
  }

  // Image
  const availW = pageW - margin * 2;
  const availH = pageH - margin * 2 - 24;
  const imgRatio = canvas.width / canvas.height;
  const availRatio = availW / availH;

  let w = availW;
  let h = availH;
  if (imgRatio > availRatio) {
    h = availW / imgRatio;
  } else {
    w = availH * imgRatio;
  }

  pdf.addImage(imgData, 'PNG', margin, margin + 22, w, h);

  // Footer
  pdf.setFontSize(7);
  pdf.setTextColor(120);
  pdf.text(
    'Dicetak: ' + new Date().toLocaleString('id-ID'),
    margin,
    pageH - 4,
  );
  pdf.text('ProManage', pageW - margin, pageH - 4, { align: 'right' });

  pdf.save(opts.fileName + '.pdf');
}