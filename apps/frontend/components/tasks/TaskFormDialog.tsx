'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Loader2, Calculator, Info } from 'lucide-react';
import { createTask, updateTask, listAHSPForTask, type TaskFormData } from '@/app/actions/tasks';
import type { Task } from '@/lib/supabase/tasks';

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  task?: Task | null;
  onSuccess?: () => void;
}

const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none'];
const CONSTRAINTS = ['ASAP', 'SNET', 'MSO', 'FNET', 'FNLT', 'MFO'];

interface AHSPOption {
  id: string;
  ahsp_code: string;
  description: string;
  unit: string;
  is_master: boolean;
  project_label?: string;
}

export function TaskFormDialog({ open, onOpenChange, projectId, task, onSuccess }: TaskFormDialogProps) {
  const isEdit = !!task;
  const t = task as any; // cast untuk field baru (ahsp_id, volume, volume_unit)

  const [form, setForm] = useState<TaskFormData>({
    task_code: '', wbs: '', name: '', duration_days: 1,
    start_date: '', finish_date: '', progress_pct: 0,
    priority: 'medium', assignee: '', tags: [], notes: '', cost: 0,
    constraint_type: 'ASAP', schedule_mode: 'auto', is_milestone: false,
    ahsp_id: null, volume: null, volume_unit: null, actual_cost: 0,
        actual_start_date: '',
        actual_finish_date: '',
  });
  const [tagsInput, setTagsInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [ahspList, setAhspList] = useState<AHSPOption[]>([]);
  const [loadingAhsp, setLoadingAhsp] = useState(false);

  useEffect(() => {
    if (open) {
      setLoadingAhsp(true);
      listAHSPForTask(projectId)
        .then((data) => setAhspList((data as any) || []))
        .catch((err) => console.error('Gagal load AHSP:', err))
        .finally(() => setLoadingAhsp(false));
    }
  }, [open, projectId]);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setForm({
        task_code: t.task_code, wbs: t.wbs || '', name: t.name,
        duration_days: t.duration_days || 0,
        start_date: t.start_date || '', finish_date: t.finish_date || '',
        progress_pct: t.progress_pct || 0, priority: t.priority || 'medium',
        assignee: t.assignee || '', tags: t.tags || [], notes: t.notes || '',
        cost: t.cost_manual ? (t.cost || 0) : (0 as any), constraint_type: t.constraint_type || 'ASAP',
        schedule_mode: t.schedule_mode || 'auto', is_milestone: t.is_milestone || false,
        ahsp_id: t.ahsp_id || null, volume: t.volume || null, volume_unit: t.volume_unit || null,
        actual_cost: t.actual_cost || 0,
        rap_override: t.rap_override ?? null,
        actual_start_date: t.actual_start_date || '',
        actual_finish_date: t.actual_finish_date || '',
      });
      setTagsInput((t.tags || []).join(', '));
    } else {
      setForm({
        task_code: '', wbs: '', name: '', duration_days: 1,
        start_date: '', finish_date: '', progress_pct: 0,
        priority: 'medium', assignee: '', tags: [], notes: '', cost: 0,
        constraint_type: 'ASAP', schedule_mode: 'auto', is_milestone: false,
        ahsp_id: null, volume: null, volume_unit: null, actual_cost: 0,
        actual_start_date: '',
        actual_finish_date: '',
        rap_override: null,
      });
      setTagsInput('');
    }
  }, [open, task, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.task_code.trim()) { toast.error('ID Task wajib diisi'); return; }
    if (!form.name.trim()) { toast.error('Nama Task wajib diisi'); return; }

    const payload: TaskFormData = {
      ...form,
      tags: tagsInput.split(',').map((x) => x.trim()).filter(Boolean),
    };

    setLoading(true);
    try {
      const result = isEdit ? await updateTask(t.id, payload) : await createTask(projectId, payload);
      if (!result.ok) { toast.error(result.error || 'Gagal menyimpan'); return; }
      toast.success(isEdit ? `Task ${form.task_code} diperbarui` : `Task ${form.task_code} dibuat`);
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error tidak diketahui');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const inputCls = 'w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-gray-50';
  const canExplode = !!form.ahsp_id && !!form.volume && Number(form.volume) > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => !loading && onOpenChange(false)} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4">
          <h2 className="text-xl font-bold">{isEdit ? 'Edit Task' : 'Tambah Task Baru'}</h2>
          <p className="text-sm text-muted-foreground">
            {isEdit ? `Mengubah task ${t.task_code}` : 'Isi detail task yang akan dibuat'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">ID Task *</label>
              <input type="text" value={form.task_code} onChange={(e) => setForm({ ...form, task_code: e.target.value })} placeholder="T48" className={inputCls + ' font-mono'} disabled={loading} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">WBS</label>
              <input type="text" value={form.wbs} onChange={(e) => setForm({ ...form, wbs: e.target.value })} placeholder="1.2.3" className={inputCls + ' font-mono'} disabled={loading} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Nama Task *</label>
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama pekerjaan..." className={inputCls} disabled={loading} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Durasi (hari)</label>
              <input type="number" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) || 0 })} min={0} className={inputCls} disabled={loading} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Progress (%)</label>
              <input type="number" value={form.progress_pct} onChange={(e) => setForm({ ...form, progress_pct: Number(e.target.value) || 0 })} min={0} max={100} className={inputCls} disabled={loading} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Start Date</label>
              <input type="date" value={form.start_date || ''} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className={inputCls} disabled={loading} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Finish Date</label>
              <input type="date" value={form.finish_date || ''} onChange={(e) => setForm({ ...form, finish_date: e.target.value })} className={inputCls} disabled={loading} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls} disabled={loading}>
                {PRIORITIES.map((p) => <option key={p} value={p} className="capitalize">{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Assignee</label>
              <input type="text" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} placeholder="Nama penanggung jawab" className={inputCls} disabled={loading} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Constraint</label>
              <select value={form.constraint_type} onChange={(e) => setForm({ ...form, constraint_type: e.target.value })} className={inputCls} disabled={loading}>
                {CONSTRAINTS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Schedule Mode</label>
              <select value={form.schedule_mode} onChange={(e) => setForm({ ...form, schedule_mode: e.target.value })} className={inputCls} disabled={loading}>
                <option value="auto">Auto</option>
                <option value="manual">Manual</option>
              </select>
            </div>

        <div>
          <label className="block text-sm font-medium mb-1">Tanggal Aktual Mulai</label>
          <input
            type="date"
            className={inputCls}
            disabled={loading}
            value={form.actual_start_date || ''}
            onChange={(e) => setForm({ ...form, actual_start_date: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Tanggal Aktual Selesai</label>
          <input
            type="date"
            className={inputCls}
            disabled={loading}
            value={form.actual_finish_date || ''}
            onChange={(e) => setForm({ ...form, actual_finish_date: e.target.value })}
          />
        </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Tags</label>
            <input type="text" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="struktur, kritis (pisahkan dengan koma)" className={inputCls} disabled={loading} />
          </div>

          {/* Session 33: Cost Override 3-input */}
          <div className="border-t pt-4 mt-4 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-gray-800">Cost Override (Opsional)</h3>
              <span className="text-[10px] text-muted-foreground">Kosongkan = pakai auto-compute dari AHSP</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Cost RAB (Rp)</label>
                <input
                  type="number"
                  value={form.cost === 0 ? '' : (form.cost ?? '')}
                  onChange={(e) => setForm({ ...form, cost: Number(e.target.value) || 0 })}
                  min={0}
                  step="any"
                  className={inputCls}
                  disabled={loading}
                />
                <p className="text-[10px] text-gray-500 mt-1">Harga katalog PUPR (base_price). Kosong = auto dari AHSP.</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Cost RAP (Rp)</label>
                <input
                  type="number"
                  value={form.rap_override ?? ''}
                  onChange={(e) => setForm({ ...form, rap_override: e.target.value === '' ? null : Number(e.target.value) })}
                  min={0}
                  step="any"
                  className={inputCls}
                  disabled={loading}
                />
                <p className="text-[10px] text-gray-500 mt-1">Harga supplier proyek (actual_price). Kosong = auto dari master HSD.</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Cost Lap (Rp)</label>
                <input
                  type="number"
                  value={form.actual_cost ?? ''}
                  onChange={(e) => setForm({ ...form, actual_cost: Number(e.target.value) || 0 })}
                  min={0}
                  step="any"
                  className={inputCls}
                  disabled={loading}
                />
                <p className="text-[10px] text-gray-500 mt-1">Catatan pembelian riil di lapangan (nota belanja, PO supplier).</p>
              </div>
            </div>
          </div>

          {/* === AHSP & Volume (Fase 7) === */}
          <div className="border-t pt-4 mt-4">
            <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Calculator className="h-4 w-4 text-blue-600" />
              AHSP & Volume <span className="text-gray-400 font-normal text-xs">(Auto-Resource Explosion)</span>
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">AHSP</label>
                <select
                  value={form.ahsp_id || ''}
                  onChange={(e) => {
                    const selected = ahspList.find(a => a.id === e.target.value);
                    setForm({ ...form, ahsp_id: e.target.value || null, volume_unit: selected?.unit || form.volume_unit });
                  }}
                  disabled={loading || loadingAhsp}
                  className={inputCls}
                >
                  <option value="">-- Pilih AHSP Working Copy (opsional) --</option>
                  {loadingAhsp && <option disabled>Loading...</option>}
                  {ahspList.filter(a => a.is_master).length > 0 && (
                    <optgroup label="📚 Master SE 47/2026">
                      {ahspList.filter(a => a.is_master).map(a => (
                        <option key={a.id} value={a.id}>[{a.ahsp_code}] {a.description} ({a.unit})</option>
                      ))}
                    </optgroup>
                  )}
                  {ahspList.filter(a => !a.is_master).length > 0 && (
                    <optgroup label="📝 Working Copy Proyek">
                      {ahspList.filter(a => !a.is_master).map(a => (
                        <option key={a.id} value={a.id}>[{a.ahsp_code}] {a.description} ({a.unit})</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Volume</label>
                  <input type="number" value={form.volume ?? ''} onChange={(e) => setForm({ ...form, volume: e.target.value ? Number(e.target.value) : null })} min={0} step={0.01} placeholder="5000" disabled={loading} className={inputCls} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Satuan Volume</label>
                  <input type="text" value={form.volume_unit || ''} onChange={(e) => setForm({ ...form, volume_unit: e.target.value })} placeholder="m2 / m3 / kg" disabled={loading} className={inputCls} />
                </div>
              </div>

              {canExplode && (
                <div className="flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <div>
                    <strong>Auto-Resource:</strong> Sistem akan hitung kebutuhan resource dari <code className="font-mono">{form.volume}</code> × koefisien AHSP. Hasil muncul di halaman <strong>Resources</strong>.
                  </div>
                </div>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_milestone} onChange={(e) => setForm({ ...form, is_milestone: e.target.checked })} disabled={loading} className="h-4 w-4 rounded border-gray-300" />
            <span className="text-sm">💎 Jadikan sebagai Milestone</span>
          </label>

          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} placeholder="Catatan tambahan..." className={inputCls} disabled={loading} />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <button type="button" onClick={() => onOpenChange(false)} disabled={loading} className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50 disabled:opacity-50">Batal</button>
            <button type="submit" disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
