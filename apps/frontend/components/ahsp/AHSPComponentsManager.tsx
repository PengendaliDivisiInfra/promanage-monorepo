'use client';

import { useState, useTransition } from 'react';
import { addAHSPComponent, removeAHSPComponent, updateAHSPComponent, addManualAHSPComponent } from '@/app/actions/ahsp';
import { updateComponentPrice, updateComponentHarsat } from '@/app/actions/hsd';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Loader2, Plus, Trash2, Pencil, Check, X, Lock, Sparkles } from 'lucide-react';
import type { AHSPComponentWithHSD } from '@/lib/ahsp/types';

interface HSDOption {
  id: string;
  code: string;
  name: string;
  unit: string;
  base_price: number;
  actual_price: number;
  category: string;
}

interface AHSPComponentsManagerProps {
  ahspId: string;
  components: AHSPComponentWithHSD[];
  hsdList: HSDOption[];
  overheadPct: number;
  isNormative?: boolean;
  onUpdate?: () => void;
}

export function AHSPComponentsManager({
  ahspId,
  components,
  hsdList,
  overheadPct,
  isNormative = false,
  onUpdate,
}: AHSPComponentsManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedHsd, setSelectedHsd] = useState('');
  const [coefficient, setCoefficient] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualCategory, setManualCategory] = useState<'Upah' | 'Bahan' | 'Alat'>('Upah');
  const [manualCode, setManualCode] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualUnit, setManualUnit] = useState('OH');
  const [manualPrice, setManualPrice] = useState('');
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editPriceValue, setEditPriceValue] = useState('');
  const [editValue, setEditValue] = useState('');

  const handleAdd = () => {
    if (isNormative) {
      toast.error('AHSP Normatif tidak boleh diubah');
      return;
    }
    if (!selectedHsd || !coefficient) {
      toast.error('Pilih HSD dan masukkan koefisien');
      return;
    }
    startTransition(async () => {
      const result = await addAHSPComponent(ahspId, selectedHsd, Number(coefficient));
      if (result.ok) {
        toast.success('Komponen ditambahkan');
        setSelectedHsd('');
        setCoefficient('');
        onUpdate?.();
      } else {
        toast.error(result.error || 'Gagal tambah komponen');
      }
    });
  };

  const resetManual = () => {
    setManualCode('');
    setManualName('');
    setManualPrice('');
    setManualUnit(manualCategory === 'Upah' ? 'OH' : manualCategory === 'Bahan' ? 'm3' : 'Jam');
  };

  const handleAddManual = () => {
    if (isNormative) {
      toast.error('AHSP Normatif tidak boleh diubah');
      return;
    }
    if (!manualCode.trim() || !manualName.trim() || !coefficient) {
      toast.error('Kode, nama, dan koefisien wajib diisi');
      return;
    }
    startTransition(async () => {
      const result = await addManualAHSPComponent({
        ahspId,
        component_type: manualCategory,
        hsd_code: manualCode.trim(),
        hsd_name: manualName.trim(),
        hsd_unit: manualUnit.trim() || 'unit',
        hsd_price: Number(manualPrice) || 0,
        coefficient: Number(coefficient),
      });
      if (result.ok) {
        toast.success(`HSD "${result.code}" ditambahkan`);
        resetManual();
        setCoefficient('');
        onUpdate?.();
      } else {
        toast.error(result.error || 'Gagal tambah komponen manual');
      }
    });
  };

  const handleRemove = (componentId: string) => {
    if (isNormative) {
      toast.error('AHSP Normatif tidak boleh diubah');
      return;
    }
    if (!confirm('Hapus komponen ini?')) return;
    startTransition(async () => {
      const result = await removeAHSPComponent(componentId);
      if (result.ok) {
        toast.success('Komponen dihapus');
        onUpdate?.();
      } else {
        toast.error(result.error || 'Gagal hapus komponen');
      }
    });
  };

  const beginEdit = (c: AHSPComponentWithHSD) => {
    if (isNormative) {
      toast.error('AHSP Normatif tidak boleh diubah');
      return;
    }
    setEditingId(c.id);
    setEditValue(String(c.coefficient));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue('');
  };

  const beginEditPrice = (componentId: string, currentPrice: number) => {
    if (isNormative) { toast.error('AHSP Normatif tidak boleh diubah'); return; }
    setEditingPriceId(componentId);
    // Prioritas: harsat_override → HSD base_price
    const comp = components.find((x: any) => x.id === componentId);
    const harsatVal = (comp as any)?.harsat_override;
    setEditPriceValue(String(harsatVal != null ? harsatVal : currentPrice));
  };

  const cancelEditPrice = () => {
    setEditingPriceId(null);
    setEditPriceValue('');
  };

  const commitEditPrice = (componentId: string) => {
    const price = Number(editPriceValue);
    if (!isFinite(price) || price < 0) { toast.error('Harga harus >= 0'); return; }
    startTransition(async () => {
      const result = await updateComponentHarsat(componentId, price);
      if (result.ok) {
        toast.success('Harsat komponen disimpan (isolated, tidak affect HSD)');
        setEditingPriceId(null);
        setEditPriceValue('');
        onUpdate?.();
      } else {
        toast.error(result.error || 'Gagal update harsat');
      }
    });
  };

  const commitEdit = (componentId: string) => {
    const newCoef = Number(editValue);
    if (!isFinite(newCoef) || newCoef <= 0) {
      toast.error('Koefisien harus angka > 0');
      return;
    }
    startTransition(async () => {
      const result = await updateAHSPComponent(componentId, newCoef);
      if (result.ok) {
        toast.success('Koefisien diupdate');
        setEditingId(null);
        setEditValue('');
        onUpdate?.();
      } else {
        toast.error(result.error || 'Gagal update koefisien');
      }
    });
  };

  const grouped: Record<string, AHSPComponentWithHSD[]> = { Bahan: [], Upah: [], Alat: [] };
  components.forEach(c => {
    const type = c.component_type || 'Bahan';
    if (!grouped[type]) grouped[type] = [];
    grouped[type].push(c);
  });

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  return (
    <div className="space-y-4">
      {/* Notifikasi Normatif */}
      {isNormative && (
        <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            AHSP ini bersifat <strong>Normatif</strong> (SE 47/2026) — koefisien tidak boleh diubah. Duplikat dulu
            sebagai AHSP baru kalau perlu modifikasi.
          </span>
        </div>
      )}

      {/* Add Form */}
      {!isNormative && (
        <div className="space-y-2 bg-gray-50 p-3 rounded-md border">
          {/* Mode toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setManualMode(false)}
              className={cn(
                'px-3 py-1 text-xs font-medium rounded transition-colors',
                !manualMode ? 'bg-primary text-primary-foreground' : 'bg-white text-gray-600 hover:bg-gray-100 border',
              )}
            >
              Pilih dari HSD
            </button>
            <button
              type="button"
              onClick={() => { setManualMode(true); resetManual(); }}
              className={cn(
                'px-3 py-1 text-xs font-medium rounded transition-colors inline-flex items-center gap-1',
                manualMode ? 'bg-amber-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-100 border',
              )}
            >
              <Sparkles className="h-3 w-3" />
              Input Manual HSD
            </button>
            {manualMode && (
              <span className="text-[10px] text-muted-foreground italic ml-auto">
                HSD baru otomatis dibuat (project-specific)
              </span>
            )}
          </div>

          {/* Form dropdown HSD */}
          {!manualMode && (
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-xs font-medium mb-1">HSD</label>
                <select
                  value={selectedHsd}
                  onChange={e => setSelectedHsd(e.target.value)}
                  className="w-full flex h-8 rounded-md border border-input bg-white px-2 text-xs"
                >
                  <option value="">-- Pilih HSD --</option>
                  {['Bahan', 'Upah', 'Alat'].map(cat => (
                    <optgroup key={cat} label={cat}>
                      {hsdList.filter(h => h.category === cat).map(h => (
                        <option key={h.id} value={h.id}>
                          [{h.code}] {h.name} ({h.unit}) - {formatCurrency(h.base_price)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="w-32">
                <label className="block text-xs font-medium mb-1">Koefisien</label>
                <input
                  type="number"
                  step="0.000001"
                  value={coefficient}
                  onChange={e => setCoefficient(e.target.value)}
                  placeholder="0.5"
                  className="w-full flex h-8 rounded-md border border-input bg-white px-2 text-xs"
                />
              </div>
              <Button type="button" size="sm" onClick={handleAdd} disabled={isPending}>
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              </Button>
            </div>
          )}

          {/* Form manual */}
          {manualMode && (
            <div className="space-y-2">
              <div className="flex gap-1 rounded-md border p-0.5 bg-white">
                {(['Upah', 'Bahan', 'Alat'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setManualCategory(cat);
                      setManualUnit(cat === 'Upah' ? 'OH' : cat === 'Bahan' ? 'm3' : 'Jam');
                    }}
                    className={cn(
                      'flex-1 rounded px-2 py-1 text-xs font-medium transition-colors',
                      manualCategory === cat ? 'bg-primary text-primary-foreground' : 'hover:bg-gray-100 text-gray-600',
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium mb-1">Kode *</label>
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                    placeholder={manualCategory === 'Upah' ? 'L-001' : manualCategory === 'Bahan' ? 'M-001' : 'E-001'}
                    className="w-full h-8 rounded-md border border-input bg-white px-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium mb-1">Satuan *</label>
                  <input
                    type="text"
                    value={manualUnit}
                    onChange={(e) => setManualUnit(e.target.value)}
                    className="w-full h-8 rounded-md border border-input bg-white px-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-medium mb-1">Nama HSD *</label>
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="mis. Pekerja terampil"
                  className="w-full h-8 rounded-md border border-input bg-white px-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] font-medium mb-1">Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    placeholder="0"
                    className="w-full h-8 rounded-md border border-input bg-white px-2 text-xs text-right"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium mb-1">Koefisien *</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={coefficient}
                    onChange={(e) => setCoefficient(e.target.value)}
                    placeholder="0.5"
                    className="w-full h-8 rounded-md border border-input bg-white px-2 text-xs text-right"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => { resetManual(); setManualMode(false); }}
                  disabled={isPending}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddManual}
                  disabled={isPending}
                  className="bg-amber-500 hover:bg-amber-600 text-white"
                >
                  {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Plus className="h-3.5 w-3.5 mr-1" />}
                  Tambah Manual
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Component List */}
      {(['Bahan', 'Upah', 'Alat'] as const).map(type => {
        const items = grouped[type] || [];
        if (items.length === 0) return null;
        const subtotalBase = items.reduce((s, c) => s + c.coefficient * Number(c.hsd.base_price || 0), 0);

        return (
          <div key={type} className="border rounded-md overflow-hidden">
            <div className="bg-gray-100 px-3 py-1.5 flex justify-between text-xs font-semibold">
              <span>{type}</span>
              <span className="font-mono">{formatCurrency(subtotalBase)}</span>
            </div>
            <table className="w-full text-xs">
              <tbody>
                {items.map(c => {
                  const isEditing = editingId === c.id;
                  return (
                    <tr key={c.id} className="border-t hover:bg-gray-50">
                      <td className="px-3 py-1.5 font-mono text-[10px] text-gray-500 w-16">{c.hsd.code}</td>
                      <td className="px-3 py-1.5">{c.hsd.name}</td>
                      <td className="px-3 py-1.5 text-center w-16">{c.hsd.unit}</td>
                      <td className="px-3 py-1.5 text-right font-mono w-24">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.000001"
                            value={editValue}
                            onChange={e => setEditValue(e.target.value)}
                            className="w-full h-6 rounded border border-input bg-white px-1 text-right text-xs"
                            autoFocus
                          />
                        ) : (
                          Number(c.coefficient).toFixed(4)
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono w-32">
                        {editingPriceId === c.id ? (
                          <div className="flex gap-1 justify-end">
                            <input
                              type="number"
                              step="1"
                              value={editPriceValue}
                              onChange={(e) => setEditPriceValue(e.target.value)}
                              className="w-full h-6 rounded border border-input bg-white px-1 text-right text-xs"
                              autoFocus
                            />
                            <button type="button" onClick={() => commitEditPrice(c.id)} disabled={isPending}
                              className="text-green-600 hover:text-green-800" title="Simpan">
                              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            </button>
                            <button type="button" onClick={cancelEditPrice}
                              className="text-gray-500 hover:text-gray-700" title="Batal">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1 justify-end items-center">
                            {(c as any).harsat_override != null && Number((c as any).harsat_override) > 0 && (
                              <span className="text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-700 font-bold" title="Harsat override (isolated)">OVR</span>
                            )}
                            <span>{(c as any).harsat_override != null && Number((c as any).harsat_override) > 0
                              ? formatCurrency(Number((c as any).harsat_override))
                              : formatCurrency(Number(c.hsd.base_price))}</span>
                            {!isNormative && (
                              <button type="button" onClick={() => beginEditPrice(c.id, Number(c.hsd.base_price))}
                                className="text-blue-500 hover:text-blue-700" title="Edit harga">
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono w-32 text-blue-600 font-semibold">
                        {formatCurrency(c.coefficient * (
                          (c as any).harsat_override != null && Number((c as any).harsat_override) > 0
                            ? Number((c as any).harsat_override)
                            : Number(c.hsd.base_price)
                        ))}
                      </td>
                      <td className="px-3 py-1.5 text-center w-20">
                        {isEditing ? (
                          <div className="flex gap-1 justify-center">
                            <button
                              type="button"
                              onClick={() => commitEdit(c.id)}
                              disabled={isPending}
                              className="text-green-600 hover:text-green-800"
                              title="Simpan"
                            >
                              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="text-gray-500 hover:text-gray-700"
                              title="Batal"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1 justify-center">
                            {!isNormative && (
                              <button
                                type="button"
                                onClick={() => beginEdit(c)}
                                className="text-blue-500 hover:text-blue-700"
                                title="Edit koefisien"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {!isNormative && (
                              <button
                                type="button"
                                onClick={() => handleRemove(c.id)}
                                className="text-red-500 hover:text-red-700"
                                title="Hapus"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}

      {components.length === 0 && (
        <div className="text-center text-gray-500 text-xs py-4 border border-dashed rounded">
          Belum ada komponen.{!isNormative && ' Tambahkan HSD di atas.'}
        </div>
      )}
    </div>
  );
}
