import { PDFDocument } from 'pdf-lib';
import type { WbsPerformanceData } from './types';
import type { ObsReportData } from './types-obs';
import type { BaselineChangeLogData } from './types-baseline-log';
import type { NarrativeReportData } from './types-narrative';
import type { ExecutiveForecastData } from './types-forecast';

import { generateWbsPerformancePdf } from './pdf-wbs-performance';
import { generateObsReportPdf } from './pdf-obs-report';
import { generateBaselineLogPdf } from './pdf-baseline-log';
import { generateNarrativeReportPdf } from './pdf-narrative-report';
import { generateExecutiveForecastPdf } from './pdf-executive-forecast';

export interface IpmrBundle {
  wbsData: WbsPerformanceData;
  obsData: ObsReportData | null;
  baselineData: BaselineChangeLogData | null;
  narrativeData: NarrativeReportData | null;
  executiveData: ExecutiveForecastData | null;
}

export async function generateIpmrPdf(bundle: IpmrBundle): Promise<Blob> {
  const merged = await PDFDocument.create();

  const builders: Array<() => Promise<Blob>> = [];
  if (bundle.wbsData)       builders.push(() => generateWbsPerformancePdf(bundle.wbsData));
  if (bundle.obsData)       builders.push(() => generateObsReportPdf(bundle.obsData!));
  if (bundle.baselineData)  builders.push(() => generateBaselineLogPdf(bundle.baselineData!));
  if (bundle.narrativeData) builders.push(() => generateNarrativeReportPdf(bundle.narrativeData!));
  if (bundle.executiveData) builders.push(() => generateExecutiveForecastPdf(bundle.executiveData!));

  for (const build of builders) {
    const blob = await build();
    const bytes = await blob.arrayBuffer();
    const src = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }

  const out = await merged.save();
  return new Blob([out as BlobPart], { type: 'application/pdf' });
}

export async function downloadIpmrMultiFormatPdf(bundle: IpmrBundle): Promise<void> {
  const blob = await generateIpmrPdf(bundle);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `IPMR_F1-F5_${bundle.wbsData.project.code}_${bundle.wbsData.meta.period_label}.pdf`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function printIpmrMultiFormatPdf(bundle: IpmrBundle): Promise<void> {
  const blob = await generateIpmrPdf(bundle);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}