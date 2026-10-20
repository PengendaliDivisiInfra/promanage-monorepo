'use client';

import { useState } from 'react';
import { Download, Printer, FileSpreadsheet, Loader2, Lock, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import type { NarrativeReportData } from '@/lib/ipmr/types-narrative';
import {
  downloadNarrativeReportPdf,
  printNarrativeReportPdf,
} from '@/lib/ipmr/pdf-narrative-report';

interface Props {
  data: NarrativeReportData;
  canExport: boolean;
  blockReason?: string;
  unfilled?: Array<{ wbs_code: string; wbs_name: string; metric_type: string; metric_value: number | null; severity: string }>;
}

export function NarrativeExportButtons({ data, canExport, blockReason, unfilled }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [showBlockInfo, setShowBlockInfo] = useState(false);

  const handle = async (kind: 'print' | 'download' | 'xlsx') => {
    if (busy) return;
    if (!canExport) {
      setShowBlockInfo(true);
      toast.error(blockReason || 'Laporan terkunci sampai narasi lengkap & disubmit');
      return;
    }
    setBusy(kind);
    try {
      if (kind === 'print') {
        await printNarrativeReportPdf(data);
      } else if (kind === 'download') {
        await downloadNarrativeReportPdf(data);
      } else {
        const mod = await import('@/lib/ipmr/xlsx-narrative-report');
        await mod.downloadNarrativeReportXlsx(data);
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Gagal export: ' + (err?.message || 'unknown'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => handle('print')}
          disabled={!!busy || !canExport}
          className="gap-1.5"
          title={canExport ? '' : 'Laporan terkunci'}
        >
          {busy === 'print' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (!canExport ? <Lock className="h-3.5 w-3.5" /> : <Printer className="h-3.5 w-3.5" />)}
          Print Preview
        </Button>
        <Button
          variant="default"
          size="sm"
          onClick={() => handle('download')}
          disabled={!!busy || !canExport}
          className="gap-1.5"
          title={canExport ? '' : 'Laporan terkunci'}
        >
          {busy === 'download' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (!canExport ? <Lock className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />)}
          Download PDF
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => handle('xlsx')}
          disabled={!!busy || !canExport}
          className="gap-1.5"
          title={canExport ? '' : 'Laporan terkunci'}
        >
          {busy === 'xlsx' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (!canExport ? <Lock className="h-3.5 w-3.5" /> : <FileSpreadsheet className="h-3.5 w-3.5" />)}
          Export XLSX
        </Button>
      </div>

      {!canExport && (
        <>
          <button
            type="button"
            onClick={() => setShowBlockInfo((v) => !v)}
            className="flex items-center gap-1 text-[11px] text-amber-700 hover:text-amber-900"
          >
            <Info className="h-3 w-3" />
            {showBlockInfo ? 'Sembunyikan' : 'Kenapa terkunci?'}
          </button>
          {showBlockInfo && (
            <div className="rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
              <p className="font-medium">Laporan belum bisa di-export:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {(!unfilled || unfilled.length === 0) && (
                  <li>Belum ada narasi yang tersimpan. Isi root cause & corrective action minimal 1 variance.</li>
                )}
                {unfilled && unfilled.length > 0 && (
                  <li>Ada <strong>{unfilled.length}</strong> variance yang belum diisi narasinya</li>
                )}
                <li>Atau laporan belum di-submit (tombol Submit Laporan di bawah form narasi)</li>
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}