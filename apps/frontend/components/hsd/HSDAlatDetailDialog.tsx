'use client';

import { useState, useTransition } from 'react';
import { saveHSDAlatDetail } from '@/app/actions/hsd-detail';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loader2, Calculator } from 'lucide-react';
import { calculateHSDAlat } from '@/lib/ahsp/types';

interface HSDAlatDetailDialogProps {
  hsdId: string;
  hsdName: string;
  initialData?: any;
  onSuccess?: () => void;
}

const FIELDS = [
  { key: 'depreciation', label: 'Depresiasi (Rp)', section: 'Biaya Pasti' },
  { key: 'insurance', label: 'Asuransi (Rp)', section: 'Biaya Pasti' },
  { key: 'tax', label: 'Pajak (Rp)', section: 'Biaya Pasti' },
  { key: 'hours_per_year', label: 'Jam Kerja / Tahun', section: 'Biaya Pasti' },
  { key: 'fuel', label: 'BBM / Jam (Rp)', section: 'Biaya Operasi' },
  { key: 'oil', label: 'Oli & Pelumas / Jam (Rp)', section: 'Biaya Operasi' },
  { key: 'maintenance', label: 'Pemeliharaan / Jam (Rp)', section: 'Biaya Operasi' },
  { key: 'operator_wage', label: 'Upah Operator / Jam (Rp)', section: 'Biaya Operasi' },
  { key: 'helper_wage', label: 'Upah Pembantu / Jam (Rp)', section: 'Biaya Operasi' },
];

export function HSDAlatDetailDialog({ hsdId, hsdName, initialData, onSuccess }: HSDAlatDetailDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [preview, setPreview] = useState<any>(null);

  const handlePreview = (form: HTMLFormElement) => {
    const fd = new FormData(form);
    const data: any = {};
    FIELDS.forEach(f => { data[f.key] = Number(fd.get(f.key)) || 0; });
    data.efficiency_factor = Number(fd.get('efficiency_factor')) || 1.0;
    setPreview(calculateHSDAlat(data));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await saveHSDAlatDetail(hsdId, formData);
      if (result.ok) {
        toast.success('HSD Detail berhasil disimpan');
        setOpen(false);
        onSuccess?.();
      } else {
        toast.error(result.error || 'Gagal simpan');
      }
    });
  };

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} title="Detail HSD Alat">
        <Calculator className="h-3.5 w-3.5" />
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSubmit} onChange={e => handlePreview(e.currentTarget)}>
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">Detail HSD Alat</h2>
                    <p className="text-xs text-gray-500">{hsdName} â€” Pasal 9 SE DJBK 68/2024</p>
                  </div>
                  <button type="button" onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 text-xl">Ã—</button>
                </div>

                {/* Biaya Pasti */}
                <div>
                  <h3 className="text-sm font-semibold text-blue-700 mb-2">Biaya Pasti (Fixed Cost)</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {FIELDS.filter(f => f.section === 'Biaya Pasti').map(f => (
                      <div key={f.key}>
                        <label className="block text-xs font-medium mb-1">{f.label}</label>
                        <input
                          name={f.key}
                          type="number"
                          step="0.01"
                          defaultValue={initialData?.[f.key] ?? (f.key === 'hours_per_year' ? 2000 : 0)}
                          className="w-full flex h-8 rounded-md border border-input bg-transparent px-2 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Biaya Operasi */}
                <div>
                  <h3 className="text-sm font-semibold text-green-700 mb-2">Biaya Operasi (Variable Cost)</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {FIELDS.filter(f => f.section === 'Biaya Operasi').map(f => (
                      <div key={f.key}>
                        <label className="block text-xs font-medium mb-1">{f.label}</label>
                        <input
                          name={f.key}
                          type="number"
                          step="0.01"
                          defaultValue={initialData?.[f.key] ?? 0}
                          className="w-full flex h-8 rounded-md border border-input bg-transparent px-2 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Efficiency Factor */}
                <div>
                  <label className="block text-xs font-medium mb-1">Faktor Efisiensi (0.3 - 1.0)</label>
                  <input
                    name="efficiency_factor"
                    type="number"
                    step="0.01"
                    min="0.3"
                    max="1.0"
                    defaultValue={initialData?.efficiency_factor ?? 1.0}
                    className="w-32 flex h-8 rounded-md border border-input bg-transparent px-2 text-xs"
                  />
                </div>

                {/* Preview */}
                {preview && (
                  <div className="bg-blue-50 border border-blue-200 rounded-md p-3 text-xs space-y-1">
                    <div className="font-semibold text-blue-900 mb-2">Preview Kalkulasi:</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Biaya Pasti / Jam:</span>
                        <span className="font-mono font-semibold">{formatCurrency(preview.fixed_cost_per_hour)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Biaya Operasi / Jam:</span>
                        <span className="font-mono font-semibold">{formatCurrency(preview.variable_cost_per_hour)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Total / Jam:</span>
                        <span className="font-mono font-semibold">{formatCurrency(preview.total_per_hour)}</span>
                      </div>
                      <div className="flex justify-between border-t pt-1 col-span-2">
                        <span className="text-gray-800 font-bold">HSD Akhir / Jam:</span>
                        <span className="font-mono font-bold text-blue-700">{formatCurrency(preview.hsd_final)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 px-6 py-4 border-t bg-gray-50">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Batal</Button>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Simpan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
