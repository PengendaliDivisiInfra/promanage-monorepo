'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Printer, FileSpreadsheet, Loader2, AlertTriangle, CheckCircle2, X } from 'lucide-react';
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
  projectId: string;
  wbsData: WbsPerformanceData;
  obsData: ObsReportData | null;
  baselineData: BaselineChangeLogData | null;
  narrativeData: NarrativeReportData | null;
  executiveData: ExecutiveForecastData | null;
}

export function IpmrExportButtons({
  projectId,
  wbsData,
  obsData,
  baselineData,
  narrativeData,
  executiveData,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [showChecklist, setShowChecklist] = useState(false);
  
  const bundle = { wbsData, obsData, baselineData, narrativeData, executiveData };

  // ============================================================
  // LOGIKA VALIDASI KEPATUHAN (STRICT MODE)
  // ============================================================
  const isCompanyMissing = !wbsData.company.name || wbsData.company.name.trim() === '';
  
  const unfilledNarrativesCount = narrativeData 
    ? narrativeData.triggers.filter(t => {
        const n = narrativeData.narratives.find(
          x => x.wbs_code === t.wbs_code && x.metric_type === t.metric_type
        );
        return !n || !n.root_cause || !n.corrective_action;
      }).length 
    : 0;

  const isBaselineEmpty = baselineData ? baselineData.changes.length === 0 : true;

  const isFullyCompliant = !isCompanyMissing && unfilledNarrativesCount === 0 && !isBaselineEmpty;

  // ============================================================
  // HANDLERS
  // ============================================================
  const executeExport = async (kind: 'print' | 'download' | 'xlsx') => {
    if (busy) return;
    setBusy(kind);
    setShowChecklist(false);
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

  const handleButtonClick = (kind: 'print' | 'download' | 'xlsx') => {
    // Jika tombol XLSX, langsung eksekusi (tidak perlu validasi PDF)
    if (kind === 'xlsx') {
      executeExport(kind);
      return;
    }

    // Jika belum sepenuhnya patuh, munculkan checklist pop-up
    if (!isFullyCompliant) {
      setShowChecklist(true);
    } else {
      executeExport(kind);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => handleButtonClick('print')} disabled={!!busy} className="gap-1.5">
          {busy === 'print' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
          Print Preview
        </Button>
        <Button variant="default" size="sm" onClick={() => handleButtonClick('download')} disabled={!!busy} className="gap-1.5">
          {busy === 'download' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Download PDF (F1-F5)
        </Button>
        <Button variant="outline" size="sm" onClick={() => handleButtonClick('xlsx')} disabled={!!busy} className="gap-1.5">
          {busy === 'xlsx' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
          Export XLSX
        </Button>
      </div>

      {/* ============================================================ */}
      {/* POP-UP CHECKLIST VALIDASI */}
      {/* ============================================================ */}
      {showChecklist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-xl bg-white shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b bg-amber-50 px-4 py-3 text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-5 w-5" />
                Checklist Kepatuhan Dokumen Bulanan
              </div>
              <button onClick={() => setShowChecklist(false)} className="hover:bg-amber-200 p-1 rounded-md transition">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 text-sm">
              <p className="mb-4 text-slate-600">
                Dokumen Anda saat ini belum memenuhi syarat pemenuhan standar audit PMI / ANSI-EIA-748. 
                Watermark <strong className="text-red-600">DRAFT</strong> akan tetap tercetak jika Anda melanjutkan.
              </p>
              
              <div className="space-y-3 rounded-lg border bg-slate-50 p-3">
                {/* 1. Profil Organisasi */}
                <div className="flex items-start gap-3">
                  {isCompanyMissing ? <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />}
                  <div className="flex-1">
                    <p className={`font-medium ${isCompanyMissing ? 'text-red-700' : 'text-slate-700'}`}>
                      Profil Organisasi: {isCompanyMissing ? 'Nama Perusahaan belum disetel.' : 'Lengkap'}
                    </p>
                    {isCompanyMissing && (
                      <Link href="/settings/organization" className="text-xs text-blue-600 hover:underline mt-1 inline-block">
                        → Hubungkan Profil Perusahaan
                      </Link>
                    )}
                  </div>
                </div>

                {/* 2. Narasi Varians (Format 4) */}
                <div className="flex items-start gap-3 border-t pt-3">
                  {unfilledNarrativesCount > 0 ? <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />}
                  <div className="flex-1">
                    <p className={`font-medium ${unfilledNarrativesCount > 0 ? 'text-red-700' : 'text-slate-700'}`}>
                      Format 4 (Narrative): {unfilledNarrativesCount > 0 ? `Terdapat ${unfilledNarrativesCount} triggers belum diisi.` : 'Selesai'}
                    </p>
                    {unfilledNarrativesCount > 0 && (
                      <Link href={`/reports/ipmr/${projectId}/narrative`} className="text-xs text-blue-600 hover:underline mt-1 inline-block">
                        → Isi Narasi Sekarang
                      </Link>
                    )}
                  </div>
                </div>

                {/* 3. Baseline Log (Format 3) */}
                <div className="flex items-start gap-3 border-t pt-3">
                  {isBaselineEmpty ? <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />}
                  <div className="flex-1">
                    <p className={`font-medium ${isBaselineEmpty ? 'text-red-700' : 'text-slate-700'}`}>
                      Format 3 (Baseline Log): {isBaselineEmpty ? 'Belum ada catatan perubahan baseline.' : 'Selesai'}
                    </p>
                    {isBaselineEmpty && (
                      <Link href={`/reports/ipmr/${projectId}/baseline-log`} className="text-xs text-blue-600 hover:underline mt-1 inline-block">
                        → Catat Perubahan Baseline
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 border-t bg-slate-50 px-4 py-3">
              <Button variant="outline" size="sm" onClick={() => setShowChecklist(false)}>
                Batal & Perbaiki
              </Button>
              <Button variant="default" size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => executeExport('download')}>
                Cetak Versi Draft Internal
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}