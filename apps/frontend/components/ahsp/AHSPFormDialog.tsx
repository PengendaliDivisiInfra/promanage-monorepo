'use client';

import { Fragment, useState, useTransition, useMemo, useEffect } from 'react';
import { createAHSP, createWorkingAHSP } from '@/app/actions/ahsp';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loader2, Plus, AlertTriangle, Edit3 } from 'lucide-react';
import { ComponentRowEditor } from './ComponentRowEditor';
import {
  MAX_OVERHEAD_PCT,
  COMPONENT_SECTION,
  type ComponentType,
  type DraftComponent,
} from '@/lib/ahsp/types';

interface KategoriOption { id: string; code: string; name: string; }
interface ProjectOpt { id: string; code: string; name: string; }

interface AHSPFormDialogProps {
  mode?: 'master' | 'working';
  kategoriList?: KategoriOption[];
  projects?: ProjectOpt[];
  hsdList?: any[];
  defaultProjectId?: string;
  onSuccess?: () => void;
}

const TYPES: ComponentType[] = ['Upah', 'Bahan', 'Alat'];

let tempCounter = 0;
const nextTempId = () => `tmp-${Date.now()}-${tempCounter++}`;

const fmtIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', maximumFractionDigits: 2,
  }).format(n || 0);

export function AHSPFormDialog({
  mode = 'master',
  kategoriList = [],
  projects = [],
  hsdList = [],
  defaultProjectId = '',
  onSuccess,
}: AHSPFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [overheadPct, setOverheadPct] = useState(10);
  const [biayaUmumPct, setBiayaUmumPct] = useState(3);
  const [profitPct, setProfitPct] = useState(7);

  // Auto-sync: overheadPct = biayaUmumPct + profitPct
  useEffect(() => {
    setOverheadPct(biayaUmumPct + profitPct);
  }, [biayaUmumPct, profitPct]);
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [components, setComponents] = useState<DraftComponent[]>([]);
  const [activeType, setActiveType] = useState<ComponentType>('Upah');

  const isWorking = mode === 'working';

  useEffect(() => {
    if (open && isWorking && defaultProjectId && !projectId) {
      setProjectId(defaultProjectId);
    }
  }, [open, isWorking, defaultProjectId]);

  const hsdByType = useMemo<Record<ComponentType, any[]>>(() => ({
    Upah:  hsdList.filter((h) => h.category === 'Upah'),
    Bahan: hsdList.filter((h) => h.category === 'Bahan'),
    Alat:  hsdList.filter((h) => h.category === 'Alat'),
  }), [hsdList]);

  const duplicateHsdIds = useMemo(() => {
    const seen = new Set<string>();
    const dups = new Set<string>();
    components.forEach((c) => {
      if (!c.hsd_id) return;
      if (seen.has(c.hsd_id)) dups.add(c.hsd_id);
      seen.add(c.hsd_id);
    });
    return dups;
  }, [components]);

  const calc = useMemo(() => {
    const sum = (arr: DraftComponent[]) =>
      arr.reduce((s, c) => s + (c.coefficient || 0) * (c.base_price || 0), 0);

    const A = sum(components.filter((c) => c.component_type === 'Upah'));
    const B = sum(components.filter((c) => c.component_type === 'Bahan'));
    const C = sum(components.filter((c) => c.component_type === 'Alat'));
    const D = A + B + C;
    const overheadUsed = Math.min(overheadPct, MAX_OVERHEAD_PCT);
    const E = D * (overheadUsed / 100);
    const F = D + E;

    return { A, B, C, D, E, F };
  }, [components, overheadPct]);

  const addRow = (type: ComponentType, isManual: boolean = false) => {
    setComponents((prev) => [
      ...prev,
      {
        tempId: nextTempId(),
        hsd_id: '',
        hsd_code: '',
        hsd_name: '',
        hsd_unit: '',
        component_type: type,
        coefficient: 0,
        base_price: 0,
        actual_price: 0,
        is_manual: isManual,
        manual_code: '',
        manual_name: '',
        manual_unit: '',
        manual_price: 0,
      },
    ]);
  };

  const updateRow = (tempId: string, patch: Partial<DraftComponent>) => {
    setComponents((prev) =>
      prev.map((c) => (c.tempId === tempId ? { ...c, ...patch } : c))
    );
  };

  const removeRow = (tempId: string) => {
    setComponents((prev) => prev.filter((c) => c.tempId !== tempId));
  };

  const resetForm = () => {
    setComponents([]);
    setOverheadPct(10);
    setActiveType('Upah');
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isWorking && !projectId) {
      toast.error('Pilih proyek dulu');
      return;
    }

    if (isWorking) {
      if (duplicateHsdIds.size > 0) {
        toast.error('Ada HSD duplikat. Hapus/ubah komponen yang bertanda merah.');
        return;
      }
      const incomplete = components.some((c) =>
        c.is_manual
          ? !c.manual_name || !c.manual_unit || !c.manual_price
          : !c.hsd_id
      );
      if (incomplete) {
        toast.error('Ada komponen yang belum dipilih HSD-nya.');
        return;
      }
    }

    const formData = new FormData(e.currentTarget);
    if (isWorking) {
      formData.set('project_id', projectId);
      formData.set('smkk_pct', '0');
      formData.set(
        'components',
        JSON.stringify(
            components
              .filter((c) => c.is_manual || c.hsd_id)
              .map((c) => ({
                hsd_id: c.hsd_id,
                component_type: c.component_type,
                coefficient: c.coefficient,
                is_manual: c.is_manual || false,
                manual_code: c.manual_code || '',
                manual_name: c.manual_name || '',
                manual_unit: c.manual_unit || '',
                manual_price: c.manual_price || 0,
              }))
          )
      );
    }

    startTransition(async () => {
      const result = isWorking
        ? await createWorkingAHSP(formData)
        : await createAHSP(formData);

      if (result.ok) {
        toast.success(
          isWorking ? 'AHSP working copy dibuat!' : 'AHSP master berhasil dibuat!'
        );
        setOpen(false);
        resetForm();
        onSuccess?.();
      } else {
        toast.error(result.error || 'Gagal menyimpan AHSP');
      }
    });
  };

  const overheadWarning = overheadPct > MAX_OVERHEAD_PCT;

  const subtotalFor = (type: ComponentType) =>
    calc[type === 'Upah' ? 'A' : type === 'Bahan' ? 'B' : 'C'];

  return (
    <>
      <Button onClick={() => setOpen(true)} variant={isWorking ? 'default' : 'outline'}>
        <Plus className="mr-2 h-4 w-4" />
        {isWorking ? 'Buat AHSP Baru' : 'Tambah AHSP'}
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setOpen(false)} />

          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
            <form onSubmit={handleSubmit}>
              <div className="p-6 space-y-4">

                {/* Header */}
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">
                    {isWorking ? 'Buat AHSP Working Copy' : 'Tambah AHSP Master'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-gray-400 hover:text-gray-600 text-xl leading-none"
                  >×</button>
                </div>

                {isWorking && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
                    AHSP ini akan dibuat sebagai <strong>working copy</strong> proyek terpilih.
                    Tidak mengubah master SE 47/2026.
                    <br />
                    SMKK <strong>tidak dihitung di sini</strong> — SMKK adalah item terpisah di RAB.
                  </div>
                )}

                {/* Info Dasar */}
                <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-semibold text-gray-600">
                  INFORMASI DASAR
                </div>

                {isWorking && (
                  <div>
                    <label className="block text-sm font-medium mb-1">Proyek *</label>
                    <select
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      required
                      className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    >
                      <option value="">— Pilih Proyek —</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Kode AHSP {isWorking ? '(opsional)' : '*'}
                    </label>
                    <input
                      name="ahsp_code"
                      required={!isWorking}
                      placeholder={isWorking ? 'Kosongkan untuk auto-generate' : 'Contoh: A.2.02.1'}
                      className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Satuan *</label>
                    <input
                      name="unit"
                      required
                      placeholder="m3, kg, m2"
                      className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Deskripsi Pekerjaan *</label>
                  <input
                    name="description"
                    required
                    placeholder="Contoh: 1 kg Penulangan kolom, balok, ..."
                    className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">Kategori SDA</label>
                    <select
                      name="sda_category"
                      defaultValue=""
                      className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    >
                      <option value="">— Pilih —</option>
                      {kategoriList.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  {isWorking && (
                    <>
                      <div>
                        <label className="block text-sm font-medium mb-1">Volume</label>
                        <input
                          name="volume"
                          type="number"
                          step="0.0001"
                          placeholder="0"
                          className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1">Satuan Volume</label>
                        <input
                          name="volume_unit"
                          placeholder="m3, m2, unit"
                          className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                        />
                      </div>
                    </>
                  )}
                </div>

                {isWorking && (
                  <div>
                    <label className="block text-sm font-medium mb-1">AHSP Terkait</label>
                    <input
                      name="related_ahsp_code"
                      placeholder="Contoh: A.1.01.b1.1 (opsional)"
                      className="w-full flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    />
                  </div>
                )}

                {/* Komponen Section — hanya working */}
                {isWorking && (
                  <>
                    <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-semibold text-gray-600 flex items-center justify-between">
                      <span>KOMPONEN (A/B/C)</span>
                      <div className="flex gap-1">
                        {TYPES.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setActiveType(t)}
                            className={
                              'px-2 py-0.5 rounded text-[10px] font-semibold border ' +
                              (activeType === t
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-gray-600 border-gray-300')
                            }
                          >
                            {COMPONENT_SECTION[t].code}. {COMPONENT_SECTION[t].label}
                          </button>
                        ))}
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => addRow(activeType)}
                          className="h-6 text-[10px] px-2"
                        >
                          <Plus className="h-3 w-3 mr-1" /> Tambah {COMPONENT_SECTION[activeType].code}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => addRow(activeType, true)}
                          className="h-6 text-[10px] px-2 border-purple-300 text-purple-700 hover:bg-purple-50"
                        >
                          <Edit3 className="h-3 w-3 mr-1" /> Manual
                        </Button>
                      </div>
                    </div>

                    <div className="border rounded-md overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-gray-100 text-gray-600">
                          <tr>
                            <th className="w-8 py-1">No</th>
                            <th className="text-left">HSD</th>
                            <th className="w-16">Sat</th>
                            <th className="w-28">Koefisien</th>
                            <th className="w-32">Harga (Rp)</th>
                            <th className="w-32">Jumlah (Rp)</th>
                            <th className="w-10"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {TYPES.map((type) => {
                            const rows = components.filter((c) => c.component_type === type);
                            if (rows.length === 0) return null;
                            return (
    <Fragment key={type}>
      <tr className="bg-blue-50">
                                  <td colSpan={7} className="px-3 py-1 text-[11px] font-bold text-blue-800">
                                    {COMPONENT_SECTION[type].code}. {COMPONENT_SECTION[type].label}
                                  </td>
                                </tr>
                                {rows.map((row, i) => (
                                  <ComponentRowEditor
                                    key={row.tempId}
                                    row={row}
                                    index={i}
                                    hsdOptions={hsdByType[type]}
                                    onChange={updateRow}
                                    onRemove={removeRow}
                                    isDuplicate={duplicateHsdIds.has(row.hsd_id)}
                                  />
                                ))}
                                <tr key={`sub-${type}`} className="bg-gray-50 font-semibold">
                                  <td colSpan={5} className="text-right pr-2 py-1 text-[11px]">
                                    JUMLAH HARGA {COMPONENT_SECTION[type].label}
                                  </td>
                                  <td className="text-right font-mono py-1 px-2 text-[11px]">
                                    {new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2 })
                                      .format(subtotalFor(type))}
                                  </td>
                                  <td></td>
                                </tr>
    </Fragment>
  );
})}
                          {components.length === 0 && (
                            <tr>
                              <td colSpan={7} className="text-center text-gray-400 py-4">
                                Belum ada komponen. Klik "Tambah" di atas.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Ringkasan PUPR-style */}
                    <div className="border rounded-md bg-gray-50 px-4 py-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span>D. JUMLAH HARGA TENAGA, BAHAN DAN PERALATAN (A+B+C)</span>
                        <span className="font-mono font-semibold">{fmtIDR(calc.D)}</span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="flex items-center gap-2">
                          E. Overhead & Profit
                          <input
                            name="overhead_pct"
                            type="number"
                            step="0.01"
                            value={overheadPct}
                            onChange={(e) => setOverheadPct(Number(e.target.value))}
                            className={
                              'w-20 h-7 text-xs border rounded px-2 text-right ' +
                              (overheadWarning ? 'border-red-500 bg-red-50' : 'border-gray-300')
                            }
                          />
                          %
                        </span>
                        <span className="font-mono font-semibold">{fmtIDR(calc.E)}</span>
                      </div>
                      {overheadWarning && (
                        <p className="text-[10px] text-red-600 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Akan dibatasi ke {MAX_OVERHEAD_PCT}% sesuai SE DJBK
                        </p>
                      )}
                      <div className="flex justify-between border-t pt-2 mt-2 font-bold text-blue-700">
                        <span>F. HARGA SATUAN PEKERJAAN (D+E)</span>
                        <span className="font-mono">{fmtIDR(calc.F)}</span>
                      </div>
                    </div>
                  </>
                )}

                {/* Master mode: hanya overhead */}
                {!isWorking && (
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Overhead & Profit (%)
                      <span className="text-xs text-gray-400 ml-1">max {MAX_OVERHEAD_PCT}%</span>
                    </label>
                    <input
                      name="overhead_pct"
                      type="number"
                      step="0.01"
                      value={overheadPct}
                      onChange={(e) => setOverheadPct(Number(e.target.value))}
                      className={
                        'w-full flex h-9 rounded-md border bg-transparent px-3 text-sm ' +
                        (overheadWarning ? 'border-red-500 bg-red-50' : 'border-input')
                      }
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium mb-1">Catatan</label>
                  <textarea
                    name="notes"
                    rows={2}
                    placeholder="Opsional"
                    className="w-full flex rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 px-6 py-4 border-t bg-gray-50">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                  Batal
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isWorking ? 'Simpan ke Working Copy' : 'Simpan AHSP'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

