'use client';

import { AlertTriangle, Trash2, Edit3, List } from 'lucide-react';
import type { DraftComponent } from '@/lib/ahsp/types';

interface Props {
  row: DraftComponent;
  index: number;
  hsdOptions: any[];
  onChange: (tempId: string, patch: Partial<DraftComponent>) => void;
  onRemove: (tempId: string) => void;
  isDuplicate: boolean;
}

const fmtIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(n || 0);

export function ComponentRowEditor({
  row, index, hsdOptions, onChange, onRemove, isDuplicate,
}: Props) {
  const isManual = row.is_manual === true;
  const price = isManual ? (row.manual_price || 0) : (row.base_price || 0);
  const subtotal = (row.coefficient || 0) * price;
  const zeroWarn = row.coefficient === 0;

  const toggleMode = () => {
    onChange(row.tempId, {
      is_manual: !isManual,
      hsd_id: !isManual ? '' : row.hsd_id,
      hsd_code: !isManual ? '' : row.hsd_code,
      hsd_name: !isManual ? '' : row.hsd_name,
      hsd_unit: !isManual ? '' : row.hsd_unit,
      base_price: !isManual ? 0 : row.base_price,
      actual_price: !isManual ? 0 : row.actual_price,
    });
  };

  return (
    <tr className={
      isDuplicate ? 'bg-red-50'
      : zeroWarn  ? 'bg-yellow-50'
      : isManual  ? 'bg-purple-50'
      : ''
    }>
      <td className="text-center text-xs text-gray-500 py-1">{index + 1}</td>
      <td className="py-1">
        {isManual ? (
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              <input
                placeholder="Kode (auto)"
                value={row.manual_code || ''}
                onChange={(e) => onChange(row.tempId, { manual_code: e.target.value })}
                className="w-24 h-7 text-xs border border-gray-300 rounded px-2 font-mono"
              />
              <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-semibold">
                MANUAL
              </span>
            </div>
            <input
              placeholder="Nama komponen (wajib)"
              value={row.manual_name || ''}
              onChange={(e) => onChange(row.tempId, { manual_name: e.target.value })}
              className="w-full h-7 text-xs border border-gray-300 rounded px-2"
            />
          </div>
        ) : (
          <>
            <select
              value={row.hsd_id}
              onChange={(e) => {
                if (e.target.value === '__manual__') {
                  toggleMode();
                  return;
                }
                const hsd = hsdOptions.find((h) => h.id === e.target.value);
                if (hsd) {
                  onChange(row.tempId, {
                    hsd_id: hsd.id,
                    hsd_code: hsd.code,
                    hsd_name: hsd.name,
                    hsd_unit: hsd.unit,
                    base_price: hsd.base_price,
                    actual_price: hsd.actual_price,
                  });
                }
              }}
              className="w-full h-8 text-xs border border-gray-300 rounded px-2 bg-white"
            >
              <option value="">-- Pilih HSD --</option>
              <option value="__manual__">+ Input Manual (tidak ada di HSD)</option>
              {hsdOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  [{h.code}] {h.name}
                </option>
              ))}
            </select>
            {isDuplicate && (
              <p className="text-[10px] text-red-600 mt-0.5 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> HSD duplikat
              </p>
            )}
          </>
        )}
        {zeroWarn && !isDuplicate && (
          <p className="text-[10px] text-yellow-700 mt-0.5 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" /> Koefisien 0
          </p>
        )}
      </td>
      <td className="text-center text-xs py-1">
        {isManual ? (
          <input
            placeholder="Sat"
            value={row.manual_unit || ''}
            onChange={(e) => onChange(row.tempId, { manual_unit: e.target.value })}
            className="w-16 h-7 text-xs border border-gray-300 rounded px-2 text-center"
          />
        ) : (
          row.hsd_unit || '-'
        )}
      </td>
      <td className="py-1">
        <input
          type="number"
          step="0.00001"
          min="0"
          value={row.coefficient}
          onChange={(e) => onChange(row.tempId, { coefficient: Number(e.target.value) })}
          className="w-24 h-8 text-xs border border-gray-300 rounded px-2 text-right"
        />
      </td>
      <td className="text-right text-xs font-mono py-1 px-2">
        {isManual ? (
          <input
            type="number"
            min="0"
            placeholder="Harga"
            value={row.manual_price || 0}
            onChange={(e) => onChange(row.tempId, { manual_price: Number(e.target.value) })}
            className="w-28 h-7 text-xs border border-gray-300 rounded px-2 text-right"
          />
        ) : (
          fmtIDR(row.base_price || 0)
        )}
      </td>
      <td className="text-right text-xs font-mono font-semibold py-1 px-2">
        {fmtIDR(subtotal)}
      </td>
      <td className="text-center py-1">
        <div className="flex items-center gap-1 justify-center">
          {isManual && (
            <button
              type="button"
              onClick={toggleMode}
              className="text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded p-1"
              title="Kembali ke dropdown HSD"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onRemove(row.tempId)}
            className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded p-1"
            title="Hapus komponen"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
}