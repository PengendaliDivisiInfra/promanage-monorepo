'use client';

import { Button } from '@/components/ui/button';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { exportToExcel } from '@/lib/export/excel';
import { exportToPDF } from '@/lib/export/pdf';
import { toast } from 'sonner';
import { useState } from 'react';

interface ExportButtonProps {
  data: any[];
  filename: string;
  title: string;
}

export function ExportButton({ data, filename, title }: ExportButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleExportExcel = async () => {
    try {
      await exportToExcel(data, filename, 'Laporan');
      toast.success('File Excel berhasil diunduh!');
      setIsOpen(false);
    } catch (err) {
      toast.error('Gagal mengekspor ke Excel');
    }
  };

  const handleExportPDF = () => {
    try {
      exportToPDF(data, filename, title);
      toast.success('File PDF berhasil diunduh!');
      setIsOpen(false);
    } catch (err) {
      toast.error('Gagal mengekspor ke PDF');
    }
  };

  return (
    <div className="relative">
      <Button variant="outline" onClick={() => setIsOpen(!isOpen)}>
        <Download className="mr-2 h-4 w-4" /> Export
      </Button>
      
      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white border rounded-md shadow-lg z-50">
          <button
            onClick={handleExportExcel}
            className="flex w-full items-center px-4 py-2 text-sm hover:bg-gray-100"
          >
            <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" /> Excel (.xlsx)
          </button>
          <button
            onClick={handleExportPDF}
            className="flex w-full items-center px-4 py-2 text-sm hover:bg-gray-100"
          >
            <FileText className="mr-2 h-4 w-4 text-red-600" /> PDF (.pdf)
          </button>
        </div>
      )}
    </div>
  );
}