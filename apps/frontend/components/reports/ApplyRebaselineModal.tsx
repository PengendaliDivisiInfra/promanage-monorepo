'use client';

import { useState, useTransition } from 'react';
import { Plus, X, Loader2, Save, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { getRebaselineDiffPreview, saveBaselineChangeLog } from '@/app/actions/baseline-log';
import type { ChangeType, RebaselineDiffPreview } from '@/lib/ipmr/types-baseline-log';

interface SlotOption {
  slot: number;
  name: string;
}

interface Props {
  projectId: string;
  slots: SlotOption[];
}

export function ApplyRebaselineModal({ projectId, slots }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [preview, setPreview] = useState<RebaselineDiffPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [form, setForm] = useState({
    from_slot: slots.length >= 1 ? slots[0].slot : 1,
    to_slot: slots.length >= 2 ? slots[1].slot : (slots.length >= 1 ? slots[0].slot : 2),
    change_type: 'hybrid' as ChangeType,
    sk_number: '',
    sk_date: '',
    reason: '',
    approver_name: '',
    approved_at: '',
    notes: '',
  });

  const sortedSlots = [...slots].sort((a, b) => a.slot - b.slot);

  const loadPreview = async () => {
    setLoadingPreview(true);
    try {
      const p = await getRebaselineDiffPreview(projectId, form.from_slot, form.to_slot);
      setPreview(p);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    setPreview(null);
  };

  const handleClose = () => {
    setOpen(false);
    setPreview(null);
  };

  const handleSubmit = async () => {
    if (!form.sk_number.trim()) { toast.error('Nomor SK/Adendum wajib diisi'); return; }
    if (!form.reason.trim()) { toast.error('Alasan perubahan wajib diisi'); return; }
    if (form.from_slot === form.to_slot) { toast.error('Slot asal dan tujuan tidak boleh sama'); return; }

    startTransition(async () => {
      const res = await saveBaselineChangeLog({
        project_id: projectId,
        from_slot: form.from_slot,
        to_slot: form.to_slot,
        change_type: form.change_type,
        sk_number: form.sk_number,
        sk_date: form.sk_date || null,
        reason: form.reason,
        approver_name: form.approver_name || null,
        approved_at: form.approved_at || null,
        notes: form.notes || null,
      });
      if (res.ok) {
        toast.success('Baseline change log tersimpan');
        handleClose();
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal simpan');
      }
    });
  };

  const updateField = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <>
      <Button onClick={handleOpen} size="default" className="gap-1.5">
        <Plus className="h-4 w-4" /> Catat Perubahan Baseline
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold">Catat Perubahan Baseline (Hybrid)</h3>
                <p className="text-[10px] text-muted-foreground">
                  Sistem auto-diff antar slot + wajib isi SK/Adendum & alasan (audit ANSI/EIA-748)
                </p>
              </div>
              <button onClick={handleClose} className="rounded p-1 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-4 py-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">Dari Slot</label>
                  <select
                    value={form.from_slot}
                    onChange={(e) => updateField('from_slot', e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    {sortedSlots.map((s) => (<option key={s.slot} value={s.slot}>#{s.slot} - {s.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">Ke Slot</label>
                  <select
                    value={form.to_slot}
                    onChange={(e) => updateField('to_slot', e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    {sortedSlots.map((s) => (<option key={s.slot} value={s.slot}>#{s.slot} - {s.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">Tipe Perubahan</label>
                  <select
                    value={form.change_type}
                    onChange={(e) => updateField('change_type', e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="scope">Lingkup (Scope)</option>
                    <option value="price">Harga (Price)</option>
                    <option value="time">Waktu (Time)</option>
                    <option value="hybrid">Kombinasi (Hybrid)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={loadPreview} disabled={loadingPreview} className="gap-1.5">
                  {loadingPreview ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Tampilkan Diff Otomatis
                </Button>
              </div>

              {preview && (
                <div className="rounded border bg-blue-50/40 p-3">
                  <p className="text-xs font-medium">Ringkasan Diff Otomatis</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] md:grid-cols-4">
                    <div><span className="text-muted-foreground">Total Task:</span> <strong>{preview.summary.task_count_total}</strong></div>
                    <div><span className="text-muted-foreground">Ubah Cost:</span> <strong>{preview.summary.task_count_changed_cost}</strong></div>
                    <div><span className="text-muted-foreground">Ubah Tanggal:</span> <strong>{preview.summary.task_count_changed_date}</strong></div>
                    <div><span className="text-muted-foreground">Delta Cost:</span> <strong>Rp {Math.round(preview.summary.delta_total_cost).toLocaleString('id-ID')}</strong></div>
                  </div>
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                    Nomor SK / Adendum <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.sk_number}
                    onChange={(e) => updateField('sk_number', e.target.value)}
                    placeholder="Contoh: 027/ADD-CK/2026"
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">Tanggal SK</label>
                  <input
                    type="date"
                    value={form.sk_date}
                    onChange={(e) => updateField('sk_date', e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                  Alasan Perubahan <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={form.reason}
                  onChange={(e) => updateField('reason', e.target.value)}
                  rows={3}
                  placeholder="Contoh: Penambahan volume galian tanah biasa karena perubahan desain dari Direksi (Addendum I)."
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                />
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">Approver</label>
                  <input
                    type="text"
                    value={form.approver_name}
                    onChange={(e) => updateField('approver_name', e.target.value)}
                    placeholder="Contoh: Ir. Budi Santoso, MT"
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">Tanggal Approval</label>
                  <input
                    type="date"
                    value={form.approved_at}
                    onChange={(e) => updateField('approved_at', e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p>Entry ini akan tercatat permanen sebagai audit trail. Pastikan SK/Adendum & alasan sudah benar.</p>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-white px-4 py-3">
              <Button variant="outline" size="sm" onClick={handleClose}>Batal</Button>
              <Button size="sm" onClick={handleSubmit} disabled={pending} className="gap-1.5">
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Simpan Log
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}