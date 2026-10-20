'use client';

import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Upload, FileSpreadsheet, Loader2, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { parseImportRows, type ParsedImport } from '@/lib/tasks-io';
import { bulkImportTasks } from '@/app/actions/tasks-import';
import { DownloadTemplateButton } from '@/components/shared/DownloadTemplateButton';

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onSuccess?: () => void;
}

export function ImportDialog({
  open,
  onOpenChange,
  projectId,
  onSuccess,
}: ImportDialogProps) {
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setLoading(true);
    setParsed(null);
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) throw new Error('File tidak punya sheet');

      const ws = wb.Sheets[firstSheet];
      const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: true }) as Record<string, unknown>[];

      const result = parseImportRows(rawRows);
      setParsed(result);
    } catch (err) {
      toast.error('Gagal baca file: ' + (err instanceof Error ? err.message : ''));
      setParsed(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleConfirm = async () => {
    if (!parsed || !parsed.rows.length) return;
    if (parsed.errors.length) {
      toast.error('Perbaiki error dulu sebelum import');
      return;
    }

    setImporting(true);
    try {
      const result = await bulkImportTasks(projectId, parsed.rows);
      if (!result.ok) {
        toast.error(result.error || 'Import gagal');
        return;
      }

      const insertedCount = result.inserted ?? 0;
      const failedCount = result.failed ?? 0;

      toast.success(
        `✅ Import selesai: ${insertedCount} task` +
          (failedCount > 0 ? ` · ${failedCount} gagal` : ''),
        { duration: 4000 }
      );

      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error');
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    if (importing) return;
    setParsed(null);
    setFileName('');
    onOpenChange(false);
  };

  const reset = () => {
    setParsed(null);
    setFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (!open) return null;

  const hasErrors = parsed && parsed.errors.length > 0;
  const canImport = parsed && parsed.rows.length > 0 && !hasErrors;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={handleClose} />

      <div className="relative z-10 w-full max-w-3xl max-h-[90vh] flex flex-col rounded-lg bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-xl font-bold">Import Tasks</h2>
            <p className="text-sm text-muted-foreground">
              Upload file CSV, Excel (.xlsx/.xls), atau TSV
            </p>
          </div>
          <div className="flex items-center gap-2">
            <DownloadTemplateButton type="task" />
            <button
              type="button"
              onClick={handleClose}
              disabled={importing}
              className="rounded-md p-1 hover:bg-gray-100 disabled:opacity-50"
            >
              <XCircle className="h-5 w-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* File upload area */}
          {!parsed && (
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handlePick}
                className="hidden"
              />
              {loading ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Membaca file...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-10 w-10 text-gray-400" />
                  <p className="font-medium">Klik atau drag-drop file ke sini</p>
                  <p className="text-xs text-muted-foreground">
                    Format: .csv, .xlsx, .xls, .tsv Â· Max 5MB
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Preview setelah parse */}
          {parsed && (
            <>
              {/* File info */}
              <div className="flex items-center gap-2 rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                <span className="font-medium">{fileName}</span>
                <span className="text-muted-foreground">
                  Â· {parsed.rows.length} task terdeteksi
                </span>
                <button
                  type="button"
                  onClick={reset}
                  className="ml-auto text-xs text-blue-600 hover:underline"
                >
                  Ganti file
                </button>
              </div>

              {/* Errors */}
              {parsed.errors.length > 0 && (
                <div className="rounded-md bg-red-50 border border-red-200 p-3 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-red-700 text-sm">
                    <AlertCircle className="h-4 w-4" />
                    {parsed.errors.length} error â€” perbaiki file dulu
                  </div>
                  <ul className="text-xs text-red-600 space-y-0.5 ml-6 list-disc">
                    {parsed.errors.slice(0, 5).map((e, i) => (
                      <li key={i}>
                        {e.row > 0 ? `Baris ${e.row}: ` : ''}
                        {e.message}
                      </li>
                    ))}
                    {parsed.errors.length > 5 && (
                      <li>â€¦ dan {parsed.errors.length - 5} error lainnya</li>
                    )}
                  </ul>
                </div>
              )}

              {/* Warnings */}
              {parsed.warnings.length > 0 && (
                <div className="rounded-md bg-yellow-50 border border-yellow-200 p-3">
                  <div className="flex items-center gap-2 font-semibold text-yellow-700 text-sm">
                    <AlertCircle className="h-4 w-4" />
                    {parsed.warnings.length} peringatan
                  </div>
                  <ul className="text-xs text-yellow-700 space-y-0.5 ml-6 list-disc mt-1">
                    {parsed.warnings.slice(0, 3).map((w, i) => (
                      <li key={i}>
                        Baris {w.row}: {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Column detection info */}
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-green-700">
                  âœ“ {parsed.detectedColumns.length} kolom terdeteksi:
                </span>{' '}
                {parsed.detectedColumns.join(', ')}
                {parsed.unmatchedColumns.length > 0 && (
                  <>
                    <br />
                    <span className="font-medium text-gray-500">
                      âš  Kolom tidak dikenali:
                    </span>{' '}
                    {parsed.unmatchedColumns.join(', ')}
                  </>
                )}
              </div>

              {/* Preview table */}
              {parsed.rows.length > 0 && (
                <div className="border rounded-md overflow-hidden">
                  <div className="bg-gray-50 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                    Preview (5 baris pertama)
                  </div>
                  <div className="overflow-x-auto max-h-64">
                    <table className="w-full text-[11px]">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th className="px-2 py-1.5 text-left font-semibold">ID</th>
                          <th className="px-2 py-1.5 text-left font-semibold">WBS</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Name</th>
                          <th className="px-2 py-1.5 text-right font-semibold">Dur</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Start</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Finish</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsed.rows.slice(0, 5).map((r, i) => (
                          <tr key={i} className="border-b">
                            <td className="px-2 py-1 font-mono">{r.task_code}</td>
                            <td className="px-2 py-1 font-mono text-cyan-700">{r.wbs || 'â€”'}</td>
                            <td className="px-2 py-1 truncate max-w-xs" title={r.name}>{r.name}</td>
                            <td className="px-2 py-1 text-right">{r.duration_days || 0}d</td>
                            <td className="px-2 py-1 font-mono">{r.start_date || 'â€”'}</td>
                            <td className="px-2 py-1 font-mono">{r.finish_date || 'â€”'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsed.rows.length > 5 && (
                    <div className="text-xs text-muted-foreground text-center py-2 border-t bg-gray-50">
                      â€¦ dan {parsed.rows.length - 5} baris lainnya
                    </div>
                  )}
                </div>
              )}

              {/* Info bar */}
              <div className="rounded-md bg-green-50 border border-green-200 px-3 py-2 text-xs text-green-800">
                <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />
                Mode: <b>Upsert</b>. Task dengan ID sama akan <b>di-update</b>, ID baru akan <b>di-insert</b>.
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t px-6 py-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!canImport || importing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            {importing ? 'Mengimport...' : `Import ${parsed?.rows.length || 0} Task`}
          </button>
        </div>
      </div>
    </div>
  );
}