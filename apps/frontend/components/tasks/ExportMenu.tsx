'use client';

import { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileSpreadsheet, FileText, FileType, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { tasksToExportRows } from '@/lib/tasks-io';
import type { Task } from '@/lib/supabase/tasks';

interface ExportMenuProps {
  tasks: Task[];
  projectName?: string;
}

export function ExportMenu({ tasks, projectName }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const safeName = (projectName || 'tasks').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40);
  const dateStr = new Date().toISOString().slice(0, 10);

  const exportXLSX = () => {
    try {
      const rows = tasksToExportRows(tasks);
      const ws = XLSX.utils.json_to_sheet(rows);
      // Set column widths
      const colWidths = Object.keys(rows[0] || {}).map((key) => ({ wch: Math.max(12, key.length + 2) }));
      ws['!cols'] = colWidths;
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
      XLSX.writeFile(wb, `promanage_${safeName}_${dateStr}.xlsx`);
      toast.success(`${tasks.length} task di-export ke Excel`);
      setOpen(false);
    } catch (err) {
      toast.error('Gagal export Excel: ' + (err instanceof Error ? err.message : ''));
    }
  };

  const exportCSV = () => {
    try {
      const rows = tasksToExportRows(tasks);
      const ws = XLSX.utils.json_to_sheet(rows);
      const csv = XLSX.utils.sheet_to_csv(ws, { FS: ',' });
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `promanage_${safeName}_${dateStr}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${tasks.length} task di-export ke CSV`);
      setOpen(false);
    } catch (err) {
      toast.error('Gagal export CSV');
    }
  };

  const exportTSV = () => {
    try {
      const rows = tasksToExportRows(tasks);
      const ws = XLSX.utils.json_to_sheet(rows);
      const tsv = XLSX.utils.sheet_to_csv(ws, { FS: '\t' });
      const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `promanage_${safeName}_${dateStr}.tsv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${tasks.length} task di-export ke TSV (Google Sheets)`);
      setOpen(false);
    } catch (err) {
      toast.error('Gagal export TSV');
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={!tasks.length}
        className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
      >
        <Download className="h-4 w-4" />
        Export
        <ChevronDown className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-40 w-56 rounded-md border bg-white shadow-lg p-1">
          <button
            type="button"
            onClick={exportXLSX}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-green-600" />
            <div className="flex-1 text-left">
              <div className="font-medium">Excel (.xlsx)</div>
              <div className="text-[10px] text-muted-foreground">Untuk Microsoft Excel</div>
            </div>
          </button>
          <button
            type="button"
            onClick={exportCSV}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50"
          >
            <FileText className="h-4 w-4 text-blue-600" />
            <div className="flex-1 text-left">
              <div className="font-medium">CSV (.csv)</div>
              <div className="text-[10px] text-muted-foreground">Universal, comma-separated</div>
            </div>
          </button>
          <button
            type="button"
            onClick={exportTSV}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50"
          >
            <FileType className="h-4 w-4 text-purple-600" />
            <div className="flex-1 text-left">
              <div className="font-medium">TSV (.tsv)</div>
              <div className="text-[10px] text-muted-foreground">Google Sheets friendly</div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}