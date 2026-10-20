'use client';

import { useState, useTransition } from 'react';
import { Plus, Trash2, FileText, ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { createContract, deleteContract, createAdendum, deleteAdendum } from '@/app/actions/contracts';

type JenisKontrak = 'lump_sum' | 'unit_price' | 'turnkey' | 'design_build' | 'lainnya';

type Adendum = {
  id: string;
  contract_id: string;
  nomor_adendum: string;
  nilai_delta: number;
  tanggal: string | null;
  alasan: string | null;
  url_dokumen: string | null;
};

type Contract = {
  id: string;
  project_id: string;
  nomor_kontrak: string;
  jenis: JenisKontrak;
  nilai_awal: number;
  tanggal_spk: string | null;
  url_dokumen: string | null;
  notes: string | null;
  adendums_count: number;
  adendums_total: number;
  total_nilai: number;
  adendums: Adendum[];
};

const JENIS_OPTS: { value: JenisKontrak; label: string }[] = [
  { value: 'lump_sum', label: 'Lump Sum' },
  { value: 'unit_price', label: 'Unit Price' },
  { value: 'turnkey', label: 'Turnkey' },
  { value: 'design_build', label: 'Design & Build' },
  { value: 'lainnya', label: 'Lainnya' },
];

const INPUT_CLS =
  'w-full px-3 py-2 rounded-md border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40';

function rupiah(n: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n || 0);
}

export default function ContractTab({
  projectId,
  initialContracts,
}: {
  projectId: string;
  initialContracts: Contract[];
}) {
  const [items] = useState<Contract[]>(initialContracts);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pending, startTransition] = useTransition();

  const [showForm, setShowForm] = useState(false);
  const [fNomor, setFNomor] = useState('');
  const [fJenis, setFJenis] = useState<JenisKontrak>('lump_sum');
  const [fNilai, setFNilai] = useState('');
  const [fTanggal, setFTanggal] = useState('');
  const [fUrl, setFUrl] = useState('');

  const [adFormFor, setAdFormFor] = useState<string | null>(null);
  const [adNomor, setAdNomor] = useState('');
  const [adDelta, setAdDelta] = useState('');
  const [adTanggal, setAdTanggal] = useState('');
  const [adAlasan, setAdAlasan] = useState('');

  function refresh() {
    window.location.reload();
  }

  function submitContract() {
    if (!fNomor.trim()) { toast.error('Nomor kontrak wajib'); return; }
    const nilai = parseFloat(fNilai.replace(/[^\d.-]/g, '')) || 0;
    startTransition(async () => {
      const res = await createContract({
        project_id: projectId,
        nomor_kontrak: fNomor,
        jenis: fJenis,
        nilai_awal: nilai,
        tanggal_spk: fTanggal || null,
        url_dokumen: fUrl || null,
      });
      if (res.ok) { toast.success('Kontrak ditambahkan'); refresh(); }
      else toast.error(res.error || 'Gagal simpan');
    });
  }

  function submitAdendum(contractId: string) {
    if (!adNomor.trim()) { toast.error('Nomor adendum wajib'); return; }
    const delta = parseFloat(adDelta.replace(/[^\d.-]/g, '')) || 0;
    startTransition(async () => {
      const res = await createAdendum({
        contract_id: contractId,
        nomor_adendum: adNomor,
        nilai_delta: delta,
        tanggal: adTanggal || null,
        alasan: adAlasan || null,
      });
      if (res.ok) { toast.success('Adendum ditambahkan'); refresh(); }
      else toast.error(res.error || 'Gagal simpan adendum');
    });
  }

  function removeContract(id: string) {
    if (!confirm('Hapus kontrak ini beserta semua adendumnya?')) return;
    startTransition(async () => {
      const res = await deleteContract(id);
      if (res.ok) { toast.success('Kontrak dihapus'); refresh(); }
      else toast.error(res.error || 'Gagal hapus');
    });
  }

  function removeAdendum(id: string) {
    if (!confirm('Hapus adendum ini?')) return;
    startTransition(async () => {
      const res = await deleteAdendum(id);
      if (res.ok) { toast.success('Adendum dihapus'); refresh(); }
      else toast.error(res.error || 'Gagal hapus');
    });
  }

  const grandTotal = items.reduce((s, c) => s + (c.total_nilai || 0), 0);

  return (
    <div className="space-y-4">
      <div className="pm-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">Total Nilai Kontrak (Awal + Sigma Adendum)</div>
          <div className="text-2xl font-semibold tabular-nums">{rupiah(grandTotal)}</div>
        </div>
        <button
          onClick={() => setShowForm(v => !v)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-sm"
        >
          <Plus className="w-4 h-4" /> Tambah Kontrak
        </button>
      </div>

      {showForm && (
        <div className="pm-panel rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input className={INPUT_CLS} placeholder="Nomor Kontrak *" value={fNomor} onChange={e => setFNomor(e.target.value)} />
            <select className={INPUT_CLS} value={fJenis} onChange={e => setFJenis(e.target.value as JenisKontrak)}>
              {JENIS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input className={INPUT_CLS} placeholder="Nilai Awal (Rp)" value={fNilai} onChange={e => setFNilai(e.target.value)} inputMode="numeric" />
            <input className={INPUT_CLS} type="date" value={fTanggal} onChange={e => setFTanggal(e.target.value)} />
            <input className={INPUT_CLS + ' md:col-span-2'} placeholder="URL Dokumen (opsional)" value={fUrl} onChange={e => setFUrl(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <button disabled={pending} onClick={submitContract}
              className="px-3 py-2 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-sm disabled:opacity-50">
              Simpan
            </button>
            <button onClick={() => setShowForm(false)}
              className="px-3 py-2 rounded-md border border-border text-sm">Batal</button>
          </div>
        </div>
      )}

      {items.length === 0 && (
        <div className="pm-panel rounded-xl p-8 text-center text-muted-foreground text-sm">
          Belum ada kontrak. Klik &quot;Tambah Kontrak&quot; untuk memulai.
        </div>
      )}

      {items.map(c => {
        const isOpen = expanded[c.id] ?? false;
        return (
          <div key={c.id} className="pm-panel rounded-xl overflow-hidden">
            <div className="p-4 flex items-start gap-3">
              <button onClick={() => setExpanded(s => ({ ...s, [c.id]: !isOpen }))}
                className="mt-1 text-muted-foreground hover:text-foreground" aria-label="Toggle">
                {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  <span className="font-medium">{c.nomor_kontrak}</span>
                  <span className="text-[11px] uppercase tracking-wide px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                    {c.jenis.replace('_', ' ')}
                  </span>
                  {c.adendums_count > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      {c.adendums_count} adendum
                    </span>
                  )}
                </div>
                <div className="mt-1 grid grid-cols-1 md:grid-cols-3 gap-2 text-xs text-muted-foreground">
                  <div>Nilai awal: <span className="text-foreground tabular-nums">{rupiah(c.nilai_awal)}</span></div>
                  <div>Adendum: <span className="text-foreground tabular-nums">{rupiah(c.adendums_total)}</span></div>
                  <div>Total: <span className="text-emerald-400 font-semibold tabular-nums">{rupiah(c.total_nilai)}</span></div>
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {c.tanggal_spk && <span>SPK: {c.tanggal_spk}</span>}
                  {c.notes && <span>{c.notes}</span>}
                  {c.url_dokumen && (
                    <a href={c.url_dokumen} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-400 hover:underline">
                      Dokumen <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              <button onClick={() => removeContract(c.id)} disabled={pending}
                className="text-rose-400 hover:text-rose-300 p-1" aria-label="Hapus kontrak">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {isOpen && (
              <div className="border-t border-white/5 p-4 space-y-3 bg-black/10">
                {c.adendums.length === 0 && (
                  <div className="text-xs text-muted-foreground italic">Belum ada adendum.</div>
                )}
                {c.adendums.map(a => (
                  <div key={a.id} className="flex items-start gap-3 text-sm">
                    <div className="flex-1">
                      <div className="font-medium">
                        {a.nomor_adendum}
                        <span className="ml-2 text-emerald-400 tabular-nums text-xs">
                          {a.nilai_delta >= 0 ? '+' : ''}{rupiah(a.nilai_delta)}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {a.tanggal && <span>{a.tanggal}</span>}
                        {a.alasan && <span> - {a.alasan}</span>}
                      </div>
                    </div>
                    <button onClick={() => removeAdendum(a.id)} disabled={pending}
                      className="text-rose-400 hover:text-rose-300 p-1" aria-label="Hapus adendum">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {adFormFor === c.id ? (
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <input className={INPUT_CLS} placeholder="Nomor Adendum *" value={adNomor} onChange={e => setAdNomor(e.target.value)} />
                      <input className={INPUT_CLS} placeholder="Nilai Delta (boleh negatif)" value={adDelta} onChange={e => setAdDelta(e.target.value)} inputMode="numeric" />
                      <input className={INPUT_CLS} type="date" value={adTanggal} onChange={e => setAdTanggal(e.target.value)} />
                      <input className={INPUT_CLS} placeholder="Alasan" value={adAlasan} onChange={e => setAdAlasan(e.target.value)} />
                    </div>
                    <div className="flex gap-2">
                      <button disabled={pending} onClick={() => submitAdendum(c.id)}
                        className="px-3 py-1.5 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-xs disabled:opacity-50">
                        Simpan Adendum
                      </button>
                      <button onClick={() => setAdFormFor(null)}
                        className="px-3 py-1.5 rounded-md border border-border text-xs">Batal</button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setAdFormFor(c.id);
                      setAdNomor(''); setAdDelta(''); setAdTanggal(''); setAdAlasan('');
                    }}
                    className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300">
                    <Plus className="w-3.5 h-3.5" /> Tambah Adendum
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}