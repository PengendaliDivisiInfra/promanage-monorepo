'use client';

import { useState, useTransition, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Loader2, FileSpreadsheet, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { parseRABExcel } from '@/lib/import/parse-rab-excel';
import { matchAHSPBatch } from '@/lib/import/match-ahsp';
import type { ParsedRABResult, AHSPMatch } from '@/lib/import/types';
import { importRABToTasks } from '@/app/actions/import-rab';
import { DownloadTemplateButton } from '@/components/shared/DownloadTemplateButton';

interface MasterAHSPItem {
  id: string;
  ahsp_code: string;
  description: string;
}

interface Props {
  projectId: string;
  masterAHSP: MasterAHSPItem[];
  onSuccess?: () => void;
}

const fmtIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
    .format(n || 0);

export function RABImportDialog({ projectId, masterAHSP, onSuccess }: Props) {
  const [open, setOpen] = useState(false);
  const [parsed, setParsed] = useState<ParsedRABResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Auto-match AHSP saat parsed berubah
  const matches: Record<string, AHSPMatch | null> = useMemo(() => {
    if (!parsed) return {};
    return matchAHSPBatch(
      parsed.rows.map(r => ({
        wbs_code: r.wbs_code,
        uraian: r.uraian,
        ahsp_code: r.ahsp_code,
      })),
      masterAHSP
    );
  }, [parsed, masterAHSP]);

  const matchStats = useMemo(() => {
    const total = parsed?.rows.length || 0;
    let byCode = 0;
    let byFuzzy = 0;
    let none = 0;
    for (const wbs of Object.keys(matches)) {
      const m = matches[wbs];
      if (!m) none++;
      else if (m.source === 'code') byCode++;
      else if (m.source === 'fuzzy') byFuzzy++;
    }
    return { total, byCode, byFuzzy, none };
  }, [matches, parsed]);

  const handleFile = async (file: File) => {
    if (!file) return;
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const result = await parseRABExcel(buffer);
      setParsed(result);
      if (result.errors.length > 0) {
        toast.error(result.errors[0]);
      } else {
        toast.success(`Parsed ${result.rows.length} baris dari sheet "${result.sheetName}"`);
      }
    } catch (err: any) {
      toast.error(`Gagal parse: ${err.message}`);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const handleImport = () => {
    if (!parsed || parsed.rows.length === 0) return;
    startTransition(async () => {
      const result = await importRABToTasks(projectId, parsed.rows, { overwrite });
      if (result.ok) {
        toast.success(
          `Import selesai: ${result.imported} baru, ${result.updated} update, ${result.skipped} skip`
        );
        setOpen(false);
        setParsed(null);
        setFileName('');
        setOverwrite(false);
        onSuccess?.();
      } else {
        toast.error(result.error || 'Gagal import');
      }
    });
  };

  const reset = () => {
    setParsed(null);
    setFileName('');
    setOverwrite(false);
  };

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline">
        <Upload className="mr-2 h-4 w-4" />
        Import RAB
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => !isPending && setOpen(false)} />

          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[92vh] overflow-y-auto">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5" />
                  Import RAB dari Excel
                </h2>
                <div className="flex items-center gap-2">
                  <DownloadTemplateButton type="rab" />
                  <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={isPending}
                  className="text-gray-400 hover:text-gray-600 text-xl leading-none"
                >Ã—</button>
                </div>
              </div>

              {/* STEP 1: Upload */}
              {!parsed && (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-blue-400 transition-colors"
                >
                  <Upload className="mx-auto h-12 w-12 text-gray-400" />
                  <p className="mt-4 text-sm text-gray-600">
                    Drag & drop file <strong>.xlsx</strong> atau <strong>.xls</strong> di sini
                  </p>
                  <label className="mt-4 inline-block">
                    <input
                      type="file" accept=".csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                      onChange={handleFileInput}
                      className="hidden"
                    />
                    <span className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md text-sm cursor-pointer hover:bg-blue-700">
                      Pilih File
                    </span>
                  </label>
                  <p className="mt-2 text-xs text-gray-500">
                    Sheet utama akan auto-detect (yang punya header "No | Uraian | Satuan | Volume")
                  </p>
                </div>
              )}

              {/* STEP 2: Preview */}
              {parsed && (
                <>
                  {/* Summary */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-gray-500">File</div>
                      <div className="text-sm font-semibold truncate">{fileName}</div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-gray-500">Sheet</div>
                      <div className="text-sm font-semibold">{parsed.sheetName}</div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-gray-500">Baris</div>
                      <div className="text-sm font-semibold">{parsed.rows.length}</div>
                    </div>
                    <div className="border rounded-md p-3">
                      <div className="text-xs text-gray-500">Total Harga</div>
                      <div className="text-sm font-semibold text-blue-700">{fmtIDR(parsed.total)}</div>
                    </div>
                  </div>

                  {/* Match Stats */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="outline" className="gap-1 border-green-300 text-green-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Exact code: {matchStats.byCode}
                    </Badge>
                    <Badge variant="outline" className="gap-1 border-blue-300 text-blue-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Fuzzy match: {matchStats.byFuzzy}
                    </Badge>
                    <Badge variant="outline" className="gap-1 border-gray-300 text-gray-600">
                      <AlertTriangle className="h-3 w-3" />
                      Tanpa AHSP: {matchStats.none}
                    </Badge>
                  </div>

                  {/* Warnings */}
                  {parsed.warnings.length > 0 && (
                    <div className="rounded-md border border-yellow-200 bg-yellow-50 px-3 py-2 text-xs text-yellow-900">
                      <strong>{parsed.warnings.length} warning:</strong>
                      <ul className="mt-1 list-disc list-inside space-y-0.5">
                        {parsed.warnings.slice(0, 3).map((w, i) => <li key={i}>{w}</li>)}
                        {parsed.warnings.length > 3 && <li>...dan {parsed.warnings.length - 3} lainnya</li>}
                      </ul>
                    </div>
                  )}

                  {/* Preview Table */}
                  <div className="border rounded-md overflow-hidden max-h-80 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-100 sticky top-0">
                        <tr>
                          <th className="py-2 px-2 text-left w-12">No</th>
                          <th className="py-2 px-2 text-left w-16">WBS</th>
                          <th className="py-2 px-2 text-left">Uraian</th>
                          <th className="py-2 px-2 w-16">Sat</th>
                          <th className="py-2 px-2 w-20 text-right">Vol</th>
                          <th className="py-2 px-2 w-28 text-right">Harga</th>
                          <th className="py-2 px-2 w-28 text-right">Jumlah</th>
                          <th className="py-2 px-2 w-40 text-left">AHSP Match</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsed.rows.map((row) => {
                          const m = matches[row.wbs_code];
                          return (
                            <tr key={row.wbs_code} className="border-t hover:bg-gray-50">
                              <td className="py-1.5 px-2 text-gray-500">{row.no}</td>
                              <td className="py-1.5 px-2 font-mono text-gray-600">
                                {'  '.repeat(Math.max(0, row.outline_level - 1))}
                                {row.wbs_code}
                              </td>
                              <td className="py-1.5 px-2 truncate max-w-md" title={row.uraian}>
                                {row.uraian}
                              </td>
                              <td className="py-1.5 px-2 text-gray-600">{row.satuan}</td>
                              <td className="py-1.5 px-2 text-right font-mono">{row.volume}</td>
                              <td className="py-1.5 px-2 text-right font-mono">
                                {new Intl.NumberFormat('id-ID').format(row.harga_satuan)}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-semibold">
                                {new Intl.NumberFormat('id-ID').format(row.jumlah_harga)}
                              </td>
                              <td className="py-1.5 px-2">
                                {m ? (
                                  <span
                                    className={
                                      'inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded ' +
                                      (m.source === 'code'
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-blue-100 text-blue-700')
                                    }
                                    title={m.description}
                                  >
                                    {m.ahsp_code} ({Math.round(m.confidence * 100)}%)
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-gray-400">â€”</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Overwrite Option */}
                  <label className="flex items-start gap-2 cursor-pointer p-3 border rounded-md hover:bg-gray-50">
                    <input
                      type="checkbox"
                      checked={overwrite}
                      onChange={(e) => setOverwrite(e.target.checked)}
                      className="mt-0.5"
                    />
                    <div className="text-xs">
                      <div className="font-semibold">Overwrite task yang sudah ada (by WBS)</div>
                      <div className="text-gray-500">
                        Tanpa centang: task dengan WBS yang sama akan di-skip.
                        Dengan centang: name + outline_level akan di-update.
                      </div>
                    </div>
                  </label>

                  {/* Reset button */}
                  <div className="text-xs">
                    <button
                      type="button"
                      onClick={reset}
                      className="text-blue-600 hover:underline"
                    >
                      Ganti file
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 px-6 py-4 border-t bg-gray-50">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                Batal
              </Button>
              {parsed && (
                <Button onClick={handleImport} disabled={isPending || parsed.rows.length === 0}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Import {parsed.rows.length} Task
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}