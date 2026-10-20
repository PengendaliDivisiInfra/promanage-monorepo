'use client';

import { useState, useTransition, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { Loader2, Calculator, AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  calculateHsdAlat,
  validateHsdAlatParams,
} from '@/lib/ahsp/hsd-alat';
import {
  DEFAULT_HSD_ALAT_PARAMS,
  ALAT_PRESETS,
  type HsdAlatParams,
} from '@/lib/ahsp/hsd-alat-types';

interface OverrideDialogProps {
  hsdId: string;
  hsdCode: string;
  hsdName: string;
  projectId: string;
  initialParams?: Partial<HsdAlatParams>;
  hasOverride?: boolean;
  onSave: (params: Partial<HsdAlatParams>) => Promise<{ ok: boolean; error?: string }>;
  onDelete?: () => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const fmtIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n || 0);

export function HsdAlatOverrideDialog({
  hsdId,
  hsdCode,
  hsdName,
  projectId,
  initialParams,
  hasOverride = false,
  onSave,
  onDelete,
  onClose,
}: OverrideDialogProps) {
  const [params, setParams] = useState<Partial<HsdAlatParams>>({
    ...DEFAULT_HSD_ALAT_PARAMS,
    ...(initialParams || {}),
  });
  const [isPending, startTransition] = useTransition();
  const [showPresets, setShowPresets] = useState(false);

  const result = useMemo(() => calculateHsdAlat(params), [params]);
  const errors = useMemo(() => validateHsdAlatParams(params), [params]);

  const update = (key: keyof HsdAlatParams, value: number) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetKey: string) => {
    const preset = ALAT_PRESETS[presetKey];
    if (!preset) return;
    setParams((prev) => ({
      ...prev,
      harga_pokok: preset.harga_pokok,
      konsumsi_bahan_bakar: preset.konsumsi_bahan_bakar,
      konsumsi_pelumas: preset.konsumsi_pelumas,
      jumlah_pembantu: preset.jumlah_pembantu,
      faktor_efisiensi: preset.faktor_efisiensi,
    }));
    setShowPresets(false);
    toast.success('Preset diterapkan: ' + preset.nama);
  };

  const resetToDefault = () => {
    setParams(DEFAULT_HSD_ALAT_PARAMS);
    toast.info('Parameter direset ke default');
  };

  const handleSave = () => {
    if (errors.length > 0) {
      toast.error(errors.join('; '));
      return;
    }
    startTransition(async () => {
      const res = await onSave(params);
      if (res.ok) {
        toast.success('Parameter tersimpan');
        onClose();
      } else {
        toast.error(res.error || 'Gagal menyimpan');
      }
    });
  };

  const handleDelete = () => {
    if (!onDelete) return;
    if (!confirm('Reset override ke nilai master?')) return;
    startTransition(async () => {
      const res = await onDelete();
      if (res.ok) {
        toast.success('Override dihapus');
        onClose();
      } else {
        toast.error(res.error || 'Gagal reset');
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="p-6 space-y-4">

          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold">Parameter HSD Alat</h2>
              <p className="text-xs text-gray-500 mt-1">
                <span className="font-mono bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                  {hsdCode}
                </span>{' '}
                {hsdName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-xl leading-none"
            >×</button>
          </div>

          {hasOverride && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              Ada <strong>override</strong> aktif untuk project ini. Klik <strong>Reset Override</strong> untuk kembali ke master.
            </div>
          )}

          {/* Preset Section */}
          <div className="border rounded-md">
            <button
              type="button"
              onClick={() => setShowPresets(!showPresets)}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold hover:bg-gray-50"
            >
              <span>Preset Alat Umum ({Object.keys(ALAT_PRESETS).length})</span>
              <span className="text-gray-400">{showPresets ? '▲' : '▼'}</span>
            </button>
            {showPresets && (
              <div className="border-t p-2 grid grid-cols-2 gap-1 max-h-48 overflow-y-auto">
                {Object.entries(ALAT_PRESETS).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className="text-left text-[11px] px-2 py-1.5 rounded border hover:bg-blue-50 hover:border-blue-300"
                  >
                    <div className="font-semibold">{preset.nama}</div>
                    <div className="text-gray-500 text-[10px]">
                      HP: {fmtIDR(preset.harga_pokok)} · BB: {preset.konsumsi_bahan_bakar} L/j
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* FIXED COST */}
          <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-semibold text-gray-600">
            A. BIAYA PASTI (G)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Harga Pokok (Rp)" value={params.harga_pokok} onChange={(v) => update('harga_pokok', v)} step={1000000} />
            <Field label="Nilai Sisa (%)" value={params.nilai_sisa_pct} onChange={(v) => update('nilai_sisa_pct', v)} step={0.1} />
            <Field label="Umur Ekonomis (tahun)" value={params.umur_ekonomis_tahun} onChange={(v) => update('umur_ekonomis_tahun', v)} step={1} />
            <Field label="Jam Operasi / Tahun" value={params.jam_operasi_per_tahun} onChange={(v) => update('jam_operasi_per_tahun', v)} step={100} />
            <Field label="Faktor Angsuran" value={params.faktor_angsuran} onChange={(v) => update('faktor_angsuran', v)} step={0.01} />
            <Field label="Rate Asuransi (%)" value={params.rate_asuransi_pct} onChange={(v) => update('rate_asuransi_pct', v)} step={0.1} />
          </div>

          {/* VARIABLE COST */}
          <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-semibold text-gray-600">
            B. BIAYA OPERASI (P)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Harga BBM (Rp/L)" value={params.harga_bahan_bakar} onChange={(v) => update('harga_bahan_bakar', v)} step={500} />
            <Field label="Konsumsi BBM (L/jam)" value={params.konsumsi_bahan_bakar} onChange={(v) => update('konsumsi_bahan_bakar', v)} step={0.1} />
            <Field label="Harga Pelumas (Rp/L)" value={params.harga_pelumas} onChange={(v) => update('harga_pelumas', v)} step={1000} />
            <Field label="Konsumsi Pelumas (L/jam)" value={params.konsumsi_pelumas} onChange={(v) => update('konsumsi_pelumas', v)} step={0.01} />
            <Field label="Biaya Perawatan (%/thn)" value={params.biaya_perawatan_pct} onChange={(v) => update('biaya_perawatan_pct', v)} step={0.1} />
            <Field label="Biaya Perbaikan (%/thn)" value={params.biaya_perbaikan_pct} onChange={(v) => update('biaya_perbaikan_pct', v)} step={0.1} />
            <Field label="Upah Operator (Rp/jam)" value={params.upah_operator} onChange={(v) => update('upah_operator', v)} step={1000} />
            <Field label="Upah Pembantu (Rp/jam)" value={params.upah_pembantu} onChange={(v) => update('upah_pembantu', v)} step={1000} />
            <Field label="Jumlah Pembantu" value={params.jumlah_pembantu} onChange={(v) => update('jumlah_pembantu', v)} step={1} />
            <Field label="Faktor Efisiensi" value={params.faktor_efisiensi} onChange={(v) => update('faktor_efisiensi', v)} step={0.01} />
          </div>

          {/* Errors */}
          {errors.length > 0 && (
            <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-900 space-y-0.5">
              {errors.map((e, i) => (
                <div key={i} className="flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> {e}
                </div>
              ))}
            </div>
          )}

          {/* HASIL */}
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs space-y-1">
            <div className="font-bold text-blue-900 mb-2 flex items-center gap-1">
              <Calculator className="h-3.5 w-3.5" /> HASIL PERHITUNGAN
            </div>
            <Row label="G. Biaya Pasti / jam" value={fmtIDR(result.fixed_cost_per_hour)} />
            <Row label="P. Biaya Operasi / jam" value={fmtIDR(result.variable_cost_per_hour)} />
            <Row label="Subtotal (G + P)" value={fmtIDR(result.subtotal_hsd)} muted />
            <Row label="Faktor Efisiensi" value={params.faktor_efisiensi?.toString() || '1'} muted />
            <div className="border-t border-blue-300 pt-2 mt-2">
              <Row label="HSD Alat (final)" value={fmtIDR(result.calculated_hsd)} bold />
            </div>
          </div>

          {/* Breakdown */}
          <details className="border rounded-md">
            <summary className="px-3 py-2 text-[11px] font-semibold cursor-pointer hover:bg-gray-50">
              Rincian Perhitungan
            </summary>
            <div className="border-t p-3 space-y-3 text-[11px]">
              <div>
                <div className="font-semibold mb-1">Biaya Pasti (G)</div>
                <Row label="Depresiasi" value={fmtIDR(result.depresiasi_per_jam)} />
                <Row label="Pengembalian Modal" value={fmtIDR(result.pengembalian_modal)} />
                <Row label="Asuransi & Pajak" value={fmtIDR(result.asuransi_pajak)} />
              </div>
              <div>
                <div className="font-semibold mb-1">Biaya Operasi (P)</div>
                <Row label="Bahan Bakar" value={fmtIDR(result.biaya_bahan_bakar)} />
                <Row label="Pelumas" value={fmtIDR(result.biaya_pelumas)} />
                <Row label="Perawatan" value={fmtIDR(result.biaya_perawatan)} />
                <Row label="Perbaikan" value={fmtIDR(result.biaya_perbaikan)} />
                <Row label="Upah" value={fmtIDR(result.biaya_upah)} />
              </div>
            </div>
          </details>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center gap-2 px-6 py-4 border-t bg-gray-50">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={resetToDefault}>
              <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset Default
            </Button>
            {hasOverride && onDelete && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDelete}
                disabled={isPending}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                Reset Override
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="button" onClick={handleSave} disabled={isPending || errors.length > 0}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Simpan
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================
function Field({
  label, value, onChange, step = 1,
}: {
  label: string;
  value?: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <div>
      <label className="block text-[10px] font-medium mb-0.5 text-gray-600">{label}</label>
      <input
        type="number"
        step={step}
        value={value ?? 0}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="w-full h-8 rounded-md border border-gray-300 bg-white px-2 text-xs font-mono text-right"
      />
    </div>
  );
}

function Row({ label, value, bold = false, muted = false }: {
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
}) {
  return (
    <div className={'flex justify-between ' + (bold ? 'font-bold text-blue-900 text-sm' : muted ? 'text-gray-600' : '')}>
      <span>{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}