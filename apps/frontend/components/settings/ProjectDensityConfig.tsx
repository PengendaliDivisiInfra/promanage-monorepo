'use client';

import { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loader2, Save, RotateCcw, Info, ArrowRight } from 'lucide-react';
import { upsertDensityOverride } from '@/app/actions/project-hsd';
import { cn } from '@/lib/utils';

interface ConversionRow {
  id: string;
  from_unit: string;
  to_unit: string;
  factor: number;
  material_type: string | null;
  notes: string | null;
  has_override: boolean;
}

interface Props {
  projectId: string;
  projectCode: string;
  initialData: ConversionRow[];
}

const MATERIAL_LABEL: Record<string, string> = {
  tenaga: '👷 Tenaga Kerja',
  pasir: '🏖️ Pasir',
  timbunan: '⛰️ Timbunan',
  batu_chipping: '🪨 Batu Chipping',
  semen: '📦 Semen/PC',
};

const MATERIAL_DEFAULT_DENSITY: Record<string, number> = {
  pasir: 1500,
  timbunan: 1600,
  batu_chipping: 1450,
  semen: 1440,
};

export function ProjectDensityConfig({ projectId, projectCode, initialData }: Props) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Group by material_type — hanya tampilkan konversi kg↔m³, jam↔OH
  const grouped = useMemo(() => {
    const g: Record<string, ConversionRow[]> = {};
    initialData.forEach(r => {
      const key = r.material_type || 'lain';
      if (!g[key]) g[key] = [];
      g[key].push(r);
    });
    return g;
  }, [initialData]);

  const getEdit = (row: ConversionRow) => {
    if (edits[row.id] !== undefined) return edits[row.id];
    return String(row.factor);
  };

  const handleChange = (rowId: string, value: string) => {
    setEdits(prev => ({ ...prev, [rowId]: value }));
  };

  const handleSave = (row: ConversionRow) => {
    const raw = getEdit(row);
    const factor = Number(raw);
    if (!isFinite(factor) || factor <= 0) {
      toast.error('Faktor harus angka > 0');
      return;
    }

    setSavingId(row.id);
    startTransition(async () => {
      const result = await upsertDensityOverride(
        projectId,
        row.from_unit,
        row.to_unit,
        factor,
        row.material_type,
      );
      setSavingId(null);
      if (result.ok) {
        toast.success(`Faktor ${row.from_unit}→${row.to_unit} disimpan`);
        setEdits(prev => {
          const next = { ...prev };
          delete next[row.id];
          return next;
        });
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal simpan');
      }
    });
  };

  const handleReset = (row: ConversionRow) => {
    if (!row.has_override) return;
    // Cari nilai default dari master (mis. 1/1500 untuk pasir)
    const defaultFactor = (() => {
      const key = `${row.from_unit}|${row.to_unit}|${row.material_type || ''}`;
      const master = initialData.find(r => !r.has_override && r.from_unit === row.from_unit && r.to_unit === row.to_unit && r.material_type === row.material_type);
      return master?.factor;
    })();

    if (defaultFactor === undefined) {
      toast.error('Nilai default tidak ditemukan');
      return;
    }

    setSavingId(row.id);
    startTransition(async () => {
      const result = await upsertDensityOverride(
        projectId,
        row.from_unit,
        row.to_unit,
        defaultFactor,
        row.material_type,
      );
      setSavingId(null);
      if (result.ok) {
        toast.success(`Reset ${row.from_unit}→${row.to_unit}`);
        setEdits(prev => {
          const next = { ...prev };
          delete next[row.id];
          return next;
        });
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal reset');
      }
    });
  };

  // Helper: hitung display "density kg/m³" dari factor kg→m³
  const densityDisplay = (row: ConversionRow, factor: number) => {
    if (row.from_unit === 'kg' && row.to_unit === 'm3' && factor > 0) {
      return Math.round(1 / factor) + ' kg/m³';
    }
    if (row.from_unit === 'jam' && row.to_unit === 'OH' && factor > 0) {
      return Math.round(1 / factor) + ' jam/OH';
    }
    return null;
  };

  const materialKeys = Object.keys(grouped).sort((a, b) => {
    if (a === 'tenaga') return -1;
    if (b === 'tenaga') return 1;
    return a.localeCompare(b);
  });

  return (
    <div className="space-y-4">
      {/* Info banner */}
      <div className="flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Density per project.</strong> Setiap Pemda bisa punya standar density berbeda.
          Ubah nilai di sini untuk project <code className="font-mono bg-blue-100 px-1 rounded">{projectCode}</code> saja.
          Nilai ini dipakai saat konversi Kg → m³, Jam → OH di Resource Explosion.
        </div>
      </div>

      {materialKeys.map(matKey => {
        const items = grouped[matKey] || [];
        if (items.length === 0) return null;
        const label = MATERIAL_LABEL[matKey] || `📦 ${matKey}`;

        return (
          <div key={matKey} className="border rounded-md overflow-hidden bg-white">
            <div className="bg-gray-100 px-3 py-2 flex items-center justify-between border-b">
              <span className="font-semibold text-sm">{label}</span>
              <span className="text-xs text-gray-500">{items.length} konversi</span>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold w-24">Dari</th>
                  <th className="text-center px-2 py-2 font-semibold w-8"></th>
                  <th className="text-left px-3 py-2 font-semibold w-24">Ke</th>
                  <th className="text-right px-3 py-2 font-semibold w-32">Faktor</th>
                  <th className="text-left px-3 py-2 font-semibold">Nilai Setara</th>
                  <th className="text-center px-2 py-2 font-semibold w-24">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map(row => {
                  const edit = getEdit(row);
                  const isDirty = edits[row.id] !== undefined;
                  const isSaving = savingId === row.id;
                  const density = densityDisplay(row, Number(edit));
                  const defaultDensity = row.material_type ? MATERIAL_DEFAULT_DENSITY[row.material_type] : null;

                  return (
                    <tr key={row.id} className={cn('border-b last:border-0 hover:bg-blue-50/40', row.has_override && 'bg-yellow-50/50')}>
                      <td className="px-3 py-2 font-mono text-[11px]">
                        {row.from_unit}
                        {row.has_override && (
                          <span className="ml-1 text-[9px] bg-yellow-200 text-yellow-800 px-1 rounded">OVR</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-center text-gray-400">
                        <ArrowRight className="h-3 w-3 inline" />
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px]">{row.to_unit}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.00000001"
                          value={edit}
                          onChange={(e) => handleChange(row.id, e.target.value)}
                          disabled={isSaving || isPending}
                          className={cn(
                            'w-full text-right font-mono text-[11px] rounded border px-2 py-1',
                            isDirty && 'border-yellow-400 bg-yellow-50'
                          )}
                        />
                      </td>
                      <td className="px-3 py-2 text-[11px]">
                        {density ? (
                          <>
                            <span className="text-blue-700 font-semibold">{density}</span>
                            {defaultDensity && (
                              <span className="text-gray-400 ml-2">(default: {defaultDensity} kg/m³)</span>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm" variant="ghost"
                            onClick={() => handleSave(row)}
                            disabled={isSaving || !isDirty}
                            className="h-6 w-6 p-0"
                            title="Simpan"
                          >
                            {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3 text-blue-600" />}
                          </Button>
                          {row.has_override && (
                            <Button
                              size="sm" variant="ghost"
                              onClick={() => handleReset(row)}
                              disabled={isSaving}
                              className="h-6 w-6 p-0"
                              title="Reset ke default"
                            >
                              <RotateCcw className="h-3 w-3 text-orange-600" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}

      <div className="text-xs text-gray-500">
        💡 <strong>Tips:</strong> Faktor untuk <code>kg → m³</code> = <code>1 / density</code>. Contoh: pasir 1500 kg/m³ → factor = 0.000666667.
      </div>
    </div>
  );
}