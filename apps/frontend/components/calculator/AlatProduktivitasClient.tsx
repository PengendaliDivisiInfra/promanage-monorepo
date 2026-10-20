'use client';

import { useState, useMemo, useTransition } from 'react';
import { toast } from 'sonner';
import { Loader2, Calculator, FileText, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  calculateProduktivitas,
  validateProduktivitasInput,
  buildInputFromAlat,
} from '@/lib/alat/produktivitas';
import {
  type AlatKategori,
  type AlatProduktivitasRow,
  type ProduktivitasInput,
  PRODUKTIVITAS_FORMULA,
  PRODUKTIVITAS_LIMITS,
  FIELD_LABELS,
} from '@/lib/alat/types';

interface FaktorAlat {
  id: string;
  kategori: string;      // 'Fa', 'Fb', 'Fd', 'D'
  nama_preset: string;
  nilai_default: number;
  satuan: string | null;
  for_kategori: string | null;
}

interface Props {
  alatList: AlatProduktivitasRow[];
  faktorList: FaktorAlat[];
  onPreviewAHSP?: (alatId: string, input: Partial<ProduktivitasInput>) => Promise<any>;
}

const fmtNum = (n: number, digits = 2) =>
  new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n || 0);

// ============================================================================
// Field config per kategori
// ============================================================================
type FieldKey = keyof ProduktivitasInput;

const FIELDS_BY_KATEGORI: Record<AlatKategori, FieldKey[]> = {
  excavator:        ['kapasitas_bucket', 'fill_factor', 'cycle_time_menit', 'efisiensi'],
  dump_truck:       ['dump_volume', 'density', 'cycle_time_menit', 'efisiensi'],
  wheel_loader:     ['kapasitas_bucket', 'fill_factor', 'cycle_time_menit', 'efisiensi'],
  bulldozer:        ['blade_height', 'blade_length', 'blade_factor', 'cycle_time_menit', 'efisiensi'],
  vibratory_roller: ['roller_width', 'roller_speed', 'layer_thickness', 'n_passes', 'efisiensi'],
  tandem_roller:    ['roller_width', 'roller_speed', 'layer_thickness', 'n_passes', 'efisiensi'],
  motor_grader:     ['grader_speed', 'effective_width', 'overlap_width', 'efisiensi'],
  crawler_crane:    ['kapasitas_bucket', 'cycle_time_menit', 'efisiensi'],
  concrete_mixer:   ['kapasitas_bucket', 'cycle_time_menit', 'efisiensi'],
  water_pump:       ['pump_debit', 'efisiensi'],
};

// Field → preset kategori mapping
const FIELD_TO_PRESET: Partial<Record<FieldKey, 'Fa' | 'Fb' | 'Fd' | 'D'>> = {
  efisiensi: 'Fa',
  fill_factor: 'Fb',
  blade_factor: 'Fd',
  density: 'D',
};

const INTEGER_FIELDS: FieldKey[] = ['n_passes'];

// ============================================================================
// Component
// ============================================================================
export function AlatProduktivitasClient({ alatList, faktorList, onPreviewAHSP }: Props) {
  const [selectedId, setSelectedId] = useState<string>(alatList[0]?.id || '');
  const [input, setInput] = useState<Partial<ProduktivitasInput>>({});
  const [isPreviewing, startPreview] = useTransition();

  const selected = useMemo(
    () => alatList.find((a) => a.id === selectedId) || null,
    [alatList, selectedId]
  );

  // Build effective input dari default alat + user input
  const effectiveInput: Partial<ProduktivitasInput> = useMemo(() => {
    if (!selected) return input;
    const base = buildInputFromAlat(selected);
    return { ...base, ...input };
  }, [selected, input]);

  const result = useMemo(
    () => calculateProduktivitas(effectiveInput),
    [effectiveInput]
  );

  const errors = useMemo(
    () => validateProduktivitasInput(effectiveInput),
    [effectiveInput]
  );

  const update = (key: FieldKey, value: number) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (key: FieldKey, preset: FaktorAlat) => {
    update(key, Number(preset.nilai_default));
    toast.success('Preset diterapkan: ' + preset.nama_preset);
  };

  const resetToDefault = () => {
    setInput({});
    toast.info('Parameter direset ke default alat');
  };

  const handlePreviewAHSP = () => {
    if (!selected || !onPreviewAHSP) return;
    if (errors.length > 0) {
      toast.error(errors.join('; '));
      return;
    }
    startPreview(async () => {
      const res = await onPreviewAHSP(selected.id, effectiveInput);
      if (!res?.ok) toast.error(res?.error || 'Gagal generate preview');
    });
  };

  // Preset list untuk field tertentu
  const presetsFor = (field: FieldKey): FaktorAlat[] => {
    const presCat = FIELD_TO_PRESET[field];
    if (!presCat || !selected) return [];
    return faktorList.filter(
      (f) =>
        f.kategori === presCat &&
        (f.for_kategori === null || f.for_kategori === selected.kategori)
    );
  };

  const currentFields = selected ? FIELDS_BY_KATEGORI[selected.kategori] || [] : [];

  if (alatList.length === 0) {
    return (
      <div className="text-center text-gray-500 py-12 border border-dashed rounded-md">
        <Calculator className="h-10 w-10 mx-auto mb-3 text-gray-400" />
        <p className="text-sm font-medium">Belum ada data alat produktivitas</p>
        <p className="text-xs mt-1">Seed 15 alat umum perlu dijalankan di database</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Kiri: Input */}
      <div className="lg:col-span-2 space-y-4">
        {/* Pilih Alat */}
        <div>
          <label className="block text-sm font-medium mb-1.5">Pilih Alat</label>
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setInput({});
            }}
            className="w-full flex h-10 rounded-md border border-gray-300 bg-white px-3 text-sm"
          >
            {alatList.map((alat) => (
              <option key={alat.id} value={alat.id}>
                [{alat.kategori}] {alat.nama}
              </option>
            ))}
          </select>
        </div>

        {/* Formula info */}
        {selected && (
          <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
            <div className="flex items-start gap-2">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <div>
                <strong>Formula ({selected.kategori}):</strong>
                <div className="font-mono text-[11px] mt-0.5">
                  {PRODUKTIVITAS_FORMULA[selected.kategori]}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Form parameter */}
        <div className="border rounded-md p-4 space-y-3 bg-white">
          <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
            Parameter (sesuai referensi PUPR)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {currentFields.map((field) => {
              const label = FIELD_LABELS[selected!.kategori]?.[field as string] || field;
              const limits = PRODUKTIVITAS_LIMITS[field as keyof typeof PRODUKTIVITAS_LIMITS];
              const value = effectiveInput[field] as number | undefined;
              const isInteger = INTEGER_FIELDS.includes(field);
              const presets = presetsFor(field);

              return (
                <div key={field} className="space-y-1">
                  <label className="block text-[11px] font-medium text-gray-600">
                    {label}
                  </label>

                  {/* Preset dropdown (jika ada) */}
                  {presets.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const preset = presets.find((p) => p.id === e.target.value);
                        if (preset) applyPreset(field, preset);
                      }}
                      className="w-full h-7 rounded-md border border-purple-300 bg-purple-50 px-2 text-[10px] text-purple-800"
                    >
                      <option value="">Preset {FIELD_TO_PRESET[field]}...</option>
                      {presets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama_preset} ({p.nilai_default})
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    type="number"
                    step={isInteger ? 1 : 0.01}
                    min={limits?.min}
                    max={limits?.max}
                    value={value ?? 0}
                    onChange={(e) => update(field, Number(e.target.value) || 0)}
                    className="w-full h-9 rounded-md border border-gray-300 bg-white px-3 text-sm font-mono text-right"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={resetToDefault}>
              Reset ke Default
            </Button>
          </div>

          {errors.length > 0 && (
            <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-900">
              {errors.join('; ')}
            </div>
          )}
        </div>
      </div>

      {/* Kanan: Hasil */}
      <div className="space-y-4">
        <div className="border rounded-md p-4 bg-gradient-to-br from-emerald-50 to-blue-50">
          <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
            Hasil Produktivitas
          </div>

          <div>
            <div className="text-[10px] text-gray-600 uppercase">Q Final</div>
            <div className="text-3xl font-bold text-blue-700 font-mono">
              {fmtNum(result.q_final)}
            </div>
            <div className="text-xs text-gray-500">{result.satuan}</div>
          </div>
        </div>

        {/* Detail perhitungan */}
        <div className="border rounded-md p-3 bg-white">
          <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
            Detail Perhitungan
          </div>
          <div className="space-y-1.5 text-[11px]">
            {result.details.map((d, i) => (
              <div key={i} className="flex justify-between">
                <span className="text-gray-600">{d.label}</span>
                <span className="font-mono font-semibold">
                  {typeof d.value === 'number' ? fmtNum(d.value, 4) : d.value}
                  {d.unit && <span className="text-gray-400 ml-1">{d.unit}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Preview AHSP */}
        {onPreviewAHSP && (
          <div className="border rounded-md p-4 bg-white">
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
              Generate AHSP A.3
            </div>
            <p className="text-[11px] text-gray-600 mb-3">
              Buat AHSP working copy dari hasil produktivitas ini. Koefisien alat = 1/Q jam per unit.
            </p>
            <Button
              type="button"
              onClick={handlePreviewAHSP}
              disabled={isPreviewing || errors.length > 0}
              className="w-full"
            >
              {isPreviewing ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FileText className="h-4 w-4 mr-2" />
              )}
              Preview AHSP
            </Button>
          </div>
        )}

        {/* Info alat */}
        {selected && (
          <div className="border rounded-md p-3 bg-gray-50 text-[11px] space-y-1">
            <div className="font-semibold text-gray-700">{selected.nama}</div>
            {selected.deskripsi && <div className="text-gray-500">{selected.deskripsi}</div>}
            <div className="flex items-center gap-2 pt-1">
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">
                {selected.kategori}
              </Badge>
              {selected.hsd_id && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-emerald-300 text-emerald-700">
                  Linked HSD
                </Badge>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}