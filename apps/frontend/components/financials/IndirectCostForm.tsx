'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import {
  createIndirectCost, deleteIndirectCost,
  type IndirectCost, type IndirectCategory,
} from '@/app/actions/indirect-costs';

const CATEGORIES: { value: IndirectCategory; label: string }[] = [
  { value: 'gaji', label: 'Gaji Tim Proyek' },
  { value: 'smkk', label: 'SMKK / K3' },
  { value: 'mess', label: 'Sewa Mess & Basecamp' },
  { value: 'asuransi', label: 'Asuransi & Jaminan' },
  { value: 'mobilisasi', label: 'Mobilisasi/Demobilisasi' },
  { value: 'bank_jaminan', label: 'Biaya Bank / Jaminan' },
  { value: 'lainnya', label: 'Lainnya' },
];

const fmtRp = (n: number) => 'Rp ' + Number(n).toLocaleString('id-ID');

type Props = { projectId: string; items: IndirectCost[] };

export function IndirectCostForm({ projectId, items }: Props) {
  const [category, setCategory] = useState<IndirectCategory>('gaji');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount.replace(/[^\d]/g, '')) || 0;
    if (val <= 0) { toast.error('Jumlah harus > 0'); return; }
    setBusy(true);
    const res = await createIndirectCost({ projectId, category, label, amount: val });
    setBusy(false);
    if (res.ok) { toast.success('Biaya tidak langsung ditambahkan'); setLabel(''); setAmount(''); }
    else toast.error(res.error || 'Gagal simpan');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus item ini?')) return;
    const res = await deleteIndirectCost(id);
    if (res.ok) toast.success('Item dihapus');
    else toast.error(res.error || 'Gagal hapus');
  };

  return (
    <div className="pm-panel rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">Biaya Tidak Langsung</h3>
        <span className="text-xs text-muted-foreground">{items.length} item</span>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <select value={category} onChange={(e) => setCategory(e.target.value as IndirectCategory)}
          className="md:col-span-3 rounded-md border border-border bg-background px-3 py-2 text-sm">
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <input type="text" placeholder="Label (opsional)" value={label} onChange={(e) => setLabel(e.target.value)}
          className="md:col-span-4 rounded-md border border-border bg-background px-3 py-2 text-sm" />
        <input type="text" placeholder="Jumlah (Rp)" value={amount} onChange={(e) => setAmount(e.target.value)}
          className="md:col-span-3 rounded-md border border-border bg-background px-3 py-2 text-sm font-mono" />
        <button type="submit" disabled={busy}
          className="md:col-span-2 inline-flex items-center justify-center gap-1 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Tambah
        </button>
      </form>

      <ul className="divide-y divide-border">
        {items.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Belum ada biaya tidak langsung</li>}
        {items.map((it) => (
          <li key={it.id} className="flex items-center justify-between py-2 text-sm">
            <div className="min-w-0">
              <div className="font-medium truncate">{it.label || CATEGORIES.find((c) => c.value === it.category)?.label}</div>
              <div className="text-[11px] text-muted-foreground capitalize">{it.category}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-emerald-400">{fmtRp(it.amount)}</span>
              <button onClick={() => handleDelete(it.id)} className="text-rose-500 hover:text-rose-400" title="Hapus">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}