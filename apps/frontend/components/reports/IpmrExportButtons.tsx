'use client';

import { useState } from 'react';
import { Download, Printer, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import type { WbsPerformanceData } from '@/lib/ipmr/types';
import type { ObsReportData } from '@/lib/ipmr/types-obs';
import type { BaselineChangeLogData } from '@/lib/ipmr/types-baseline-log';
import type { NarrativeReportData } from '@/lib/ipmr/types-narrative';
import type { ExecutiveForecastData } from '@/lib/ipmr/types-forecast';
import {
  downloadIpmrMultiFormatPdf,
  printIpmrMultiFormatPdf,
} from '@/lib/ipmr/pdf-multi-format';

interface Props {
  wbsData: WbsPerformanceData;
  obsData: ObsReportData | null;
  baselineData: BaselineChangeLogData | null;
  narrativeData: NarrativeReportData | null;
  executiveData: ExecutiveForecastData | null;
}

export function IpmrExportButtons({
  wbsData,
  obsData,
  baselineData,
  narrativeData,
  executiveData,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const bundle = { wbsData, obsData, baselineData, narrativeData, executiveData };

  const handle = async (kind: 'print' | 'download' | 'xlsx') => {
    if (busy) return;
    setBusy(kind);
    try {
      if (kind === 'print') {
        await printIpmrMultiFormatPdf(bundle);
      } else if (kind === 'download') {
        await downloadIpmrMultiFormatPdf(bundle);
      } else {
        const mod = await import('@/lib/ipmr/xlsx-wbs-performance');
        await mod.downloadWbsPerformanceXlsx(wbsData);
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Gagal export: ' + (err?.message || 'unknown'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => handle('print')} disabled={!!busy} className="gap-1.5">
        {busy === 'print' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
        Print Preview
      </Button>
      <Button variant="default" size="sm" onClick={() => handle('download')} disabled={!!busy} className="gap-1.5">
        {busy === 'download' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
        Download PDF (F1-F5)
      </Button>
      <Button variant="outline" size="sm" onClick={() => handle('xlsx')} disabled={!!busy} className="gap-1.5">
        {busy === 'xlsx' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
        Export XLSX
      </Button>
    </div>
  );
}