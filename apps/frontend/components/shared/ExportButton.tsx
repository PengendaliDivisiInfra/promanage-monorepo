'use client';

import { Button } from '@/components/ui/button';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';

interface ExportButtonProps {
  data: any[];
  filename: string;
  title: string;
}

export function ExportButton({ data, filename, title }: ExportButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      // FASE 4: Dynamic Import (Load library hanya saat diklik)
      const { exportToExcel } = await import('@/lib/export/excel');
      await exportToExcel(data, filename, 'Laporan');
      toast.success('File Excel berhasil diunduh!');
      setIsOpen(false);
    } catch (err) {
      toast.error('Gagal mengekspor ke Excel');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = async () => {
    try {
      setIsExporting(true);
      // FASE 4: Dynamic Import
      const { exportToPDF } = await import('@/lib/export/pdf');
      await exportToPDF(data, filename, title);
      toast.success('File PDF berhasil diunduh!');
      setIsOpen(false);
    } catch (err) {
      toast.error('Gagal mengekspor ke PDF');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="relative">
      <Button 
        variant="outline" 
        size="sm"
        onClick={() => setIsOpen(!isOpen)} 
        disabled={isExporting}
        className="gap-2"
      >
        <Download className="h-4 w-4" /> 
        {isExporting ? 'Memproses...' : 'Export'}
      </Button>
      
      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg z-50 animate-in fade-in zoom-in-95 duration-200">
          <div className="p-1">
            <button
              onClick={handleExportExcel}
              className="flex w-full items-center rounded-md px-3 py-2 text-sm hover:bg-muted transition-colors"
            >
              <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-600" /> Excel (.xlsx)
            </button>
            <button
              onClick={handleExportPDF}
              className="flex w-full items-center rounded-md px-3 py-2 text-sm hover:bg-muted transition-colors"
            >
              <FileText className="mr-2 h-4 w-4 text-red-600" /> PDF (.pdf)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}