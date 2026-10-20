'use client';

import { useState } from 'react';
import { Download, Printer, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import type { ObsReportData } from '@/lib/ipmr/types-obs';
import {
  downloadObsReportPdf,
  printObsReportPdf,
} from '@/lib/ipmr/pdf-obs-report';

interface Props {
  data: ObsReportData;
}

export function ObsExportButtons({ data }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  const handle = async (kind: 'print' | 'download' | 'xlsx') => {
    if (busy) return;
    setBusy(kind);
    try {
      if (kind === 'print') {
        await printObsReportPdf(data);
      } else if (kind === 'download') {
        await downloadObsReportPdf(data);
      } else {
        const mod = await import('@/lib/ipmr/xlsx-obs-report');
        await mod.downloadObsReportXlsx(data);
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
        Download PDF
      </Button>
      <Button variant="outline" size="sm" onClick={() => handle('xlsx')} disabled={!!busy} className="gap-1.5">
        {busy === 'xlsx' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
        Export XLSX
      </Button>
    </div>
  );
}