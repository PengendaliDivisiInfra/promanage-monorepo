'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, BookOpen, Layers } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface FaktorJSON {
  columns?: string[];
  rows?: any[][];
}

interface Props {
  faktor: {
    id: string;
    kode_tabel: string;
    nama_tabel: string;
    deskripsi: string | null;
    kategori: string | null;
    regulation_ref: string | null;
    faktor_json: FaktorJSON;
  };
}

export function FaktorCard({ faktor }: Props) {
  const [expanded, setExpanded] = useState(false);
  const json = faktor.faktor_json || {};
  const columns = json.columns || [];
  const rows = json.rows || [];
  const isEmpty = rows.length === 0;

  return (
    <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-50"
        onClick={() => setExpanded(!expanded)}
      >
        <button type="button" className="text-gray-500 hover:text-gray-700">
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-semibold">
              {faktor.kode_tabel}
            </span>
            <span className="font-semibold text-sm truncate">{faktor.nama_tabel}</span>
            {faktor.kategori && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">
                {faktor.kategori}
              </Badge>
            )}
            {isEmpty && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-5">
                Kosong
              </Badge>
            )}
          </div>
          {faktor.deskripsi && (
            <p className="text-xs text-gray-500 mt-1">{faktor.deskripsi}</p>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Layers className="h-3 w-3" />
          {rows.length} baris
        </div>
      </div>

      {/* Expanded */}
      {expanded && (
        <div className="border-t bg-gray-50/50 p-4">
          {isEmpty ? (
            <div className="text-center py-8 text-sm text-gray-500 border border-dashed rounded-md bg-white">
              <BookOpen className="mx-auto h-8 w-8 text-gray-300 mb-2" />
              <p className="font-medium">Data faktor belum diisi</p>
              <p className="text-xs mt-1">Isi manual via UI atau import dari SE 47/2026</p>
            </div>
          ) : (
            <div className="bg-white border rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-gray-100">
                  <tr>
                    {columns.map((col, i) => (
                      <th key={i} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri} className="border-t hover:bg-gray-50">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2">
                          {typeof cell === 'number' ? cell.toLocaleString('id-ID') : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {faktor.regulation_ref && (
            <p className="text-[10px] text-gray-400 mt-3 italic">
              Sumber: {faktor.regulation_ref}
            </p>
          )}
        </div>
      )}
    </div>
  );
}