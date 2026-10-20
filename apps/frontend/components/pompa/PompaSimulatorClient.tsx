'use client';

import { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Loader2, Plus, Trash2, Save, Calculator, Info, AlertTriangle, RotateCcw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SystemCurveChart } from './SystemCurveChart';
import { Badge } from '@/components/ui/badge';
import {
  calculateHeadLoss,
  buildSystemCurve,
  findOperatingPoint,
} from '@/lib/pompa/head-loss';
import {
  FITTING_PRESETS,
  MATERIAL_PRESETS,
  getRoughness,
  getFittingK,
} from '@/lib/pompa/fitting-k';
import {
  type PompaData,
  type PipaSegmen,
  type FittingItem,
  type FluidaData,
  type StaticHeadData,
  DEFAULT_POMPA,
  DEFAULT_FLUIDA,
  DEFAULT_STATIC_HEAD,
} from '@/lib/pompa/types';

interface Props {
  projectId: string;
  initialData?: {
    id: string;
    nama: string;
    deskripsi?: string;
    pompa: PompaData;
    pipa: PipaSegmen[];
    fitting: FittingItem[];
    fluida: FluidaData;
    static_head: StaticHeadData;
  } | null;
  onSave: (payload: any) => Promise<{ ok: boolean; error?: string; data?: any }>;
  onDelete?: () => Promise<{ ok: boolean; error?: string }>;
}

const fmtNum = (n: number, digits = 2) =>
  new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n || 0);

const genId = () => 'p-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

export function PompaSimulatorClient({ projectId, initialData, onSave, onDelete }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // State
  const [nama, setNama] = useState(initialData?.nama || 'Pompa 1');
  const [pompa, setPompa] = useState<PompaData>(initialData?.pompa || DEFAULT_POMPA);
  const [pipa, setPipa] = useState<PipaSegmen[]>(initialData?.pipa || [
    { id: genId(), nama: 'Pipa Suction', diameter: 0.15, panjang: 20, material: 'PVC', roughness: getRoughness('PVC') },
    { id: genId(), nama: 'Pipa Discharge', diameter: 0.10, panjang: 80, material: 'PVC', roughness: getRoughness('PVC') },
  ]);
  const [fitting, setFitting] = useState<FittingItem[]>(initialData?.fitting || [
    { id: genId(), jenis: 'Elbow 90 (long radius)', jumlah: 3, K: 0.9 },
    { id: genId(), jenis: 'Gate valve (open)', jumlah: 1, K: 0.2 },
    { id: genId(), jenis: 'Check valve (swing)', jumlah: 1, K: 2.5 },
  ]);
  const [fluida, setFluida] = useState<FluidaData>(initialData?.fluida || DEFAULT_FLUIDA);
  const [staticHead, setStaticHead] = useState<StaticHeadData>(initialData?.static_head || DEFAULT_STATIC_HEAD);
  const [debit, setDebit] = useState(pompa.q_rated);

  // ============================================================
  // Live calculation
  // ============================================================
  const headLoss = useMemo(() => {
    return calculateHeadLoss({
      pompa, pipa, fitting, fluida, static_head: staticHead, debit,
    });
  }, [pompa, pipa, fitting, fluida, staticHead, debit]);

  const { systemCurve, operatingPoint, pumpCurve } = useMemo(() => {
    const curve = buildSystemCurve(
      { pompa, pipa, fitting, fluida, static_head: staticHead },
      pompa.q_rated * 2,
      20
    );
    const op = findOperatingPoint(curve, pompa);

    // Build pump curve untuk plotting
    const H_max = pompa.h_rated * 1.3;
    const Q_max = pompa.q_rated * 2;
    const pc: { q: number; h: number }[] = [];
    for (let i = 0; i <= 20; i++) {
      const q = (Q_max / 20) * i;
      const h = H_max * (1 - q / Q_max);
      pc.push({ q, h: Math.max(h, 0) });
    }

    return { systemCurve: curve, operatingPoint: op, pumpCurve: pc };
  }, [pompa, pipa, fitting, fluida, staticHead]);

  // ============================================================
  // Pipe handlers
  // ============================================================
  const addPipa = () => {
    setPipa([...pipa, {
      id: genId(),
      nama: 'Pipa ' + (pipa.length + 1),
      diameter: 0.1,
      panjang: 50,
      material: 'PVC',
      roughness: getRoughness('PVC'),
    }]);
  };

  const updatePipa = (id: string, patch: Partial<PipaSegmen>) => {
    setPipa(pipa.map(p => p.id === id ? { ...p, ...patch } : p));
  };

  const removePipa = (id: string) => {
    if (pipa.length <= 1) return;
    setPipa(pipa.filter(p => p.id !== id));
  };

  // ============================================================
  // Fitting handlers
  // ============================================================
  const addFitting = () => {
    setFitting([...fitting, {
      id: genId(),
      jenis: 'Elbow 90 (long radius)',
      jumlah: 1,
      K: 0.9,
    }]);
  };

  const updateFitting = (id: string, patch: Partial<FittingItem>) => {
    setFitting(fitting.map(f => f.id === id ? { ...f, ...patch } : f));
  };

  const changeFittingJenis = (id: string, jenis: string) => {
    const K = getFittingK(jenis);
    setFitting(fitting.map(f => f.id === id ? { ...f, jenis, K } : f));
  };

  const removeFitting = (id: string) => {
    setFitting(fitting.filter(f => f.id !== id));
  };

  // ============================================================
  // Save
  // ============================================================
  const handleSave = () => {
    if (!nama.trim()) {
      toast.error('Nama simulasi wajib diisi');
      return;
    }
    startTransition(async () => {
      const res = await onSave({
        nama,
        pompa,
        pipa,
        fitting,
        fluida,
        static_head: staticHead,
        hasil: headLoss,
      });
      if (res.ok) {
        toast.success('Simulasi tersimpan');
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal simpan');
      }
    });
  };

  const handleDelete = () => {
    if (!onDelete) return;
    if (!confirm('Hapus simulasi ini?')) return;
    startTransition(async () => {
      const res = await onDelete();
      if (res.ok) {
        toast.success('Simulasi dihapus');
        router.push('/reports/pompa/' + projectId);
      } else {
        toast.error(res.error || 'Gagal hapus');
      }
    });
  };

  const resetToDefault = () => {
    setPompa(DEFAULT_POMPA);
    setFluida(DEFAULT_FLUIDA);
    setStaticHead(DEFAULT_STATIC_HEAD);
    toast.info('Parameter direset ke default');
  };

  // ============================================================
  // Render
  // ============================================================
  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap border rounded-md p-3 bg-gray-50">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <label className="text-xs font-medium text-gray-600 shrink-0">Nama:</label>
          <input
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="flex-1 h-8 rounded-md border border-gray-300 bg-white px-3 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={resetToDefault}>
            <RotateCcw className="h-3.5 w-3.5 mr-1" />
            Reset
          </Button>
          {initialData && onDelete && (
            <Button type="button" variant="outline" size="sm" onClick={handleDelete}
              className="text-red-600 hover:text-red-700 hover:bg-red-50">
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              Hapus
            </Button>
          )}
          <Button type="button" size="sm" onClick={handleSave} disabled={isPending}>
            {isPending ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
            Simpan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: Input forms */}
        <div className="lg:col-span-2 space-y-4">

          {/* A. Data Pompa */}
          <Section title="A. Data Pompa" icon={<Info className="h-3.5 w-3.5" />}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Field label="Q Rated (m3/jam)" value={pompa.q_rated} onChange={(v) => setPompa({ ...pompa, q_rated: v })} step={1} />
              <Field label="H Rated (m)" value={pompa.h_rated} onChange={(v) => setPompa({ ...pompa, h_rated: v })} step={1} />
              <Field label="Eff Pompa (0-1)" value={pompa.efisiensi_pompa} onChange={(v) => setPompa({ ...pompa, efisiensi_pompa: v })} step={0.01} />
              <Field label="NPSH Req (m)" value={pompa.npsh_req} onChange={(v) => setPompa({ ...pompa, npsh_req: v })} step={0.5} />
            </div>
          </Section>

          {/* B. Fluida */}
          <Section title="B. Fluida">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Field label="Density (kg/m3)" value={fluida.density} onChange={(v) => setFluida({ ...fluida, density: v })} step={1} />
              <Field label="Viscosity (Pa.s)" value={fluida.viscosity} onChange={(v) => setFluida({ ...fluida, viscosity: v })} step={0.000001} />
              <Field label="Temperature (C)" value={fluida.temperature} onChange={(v) => setFluida({ ...fluida, temperature: v })} step={1} />
            </div>
          </Section>

          {/* C. Pipa */}
          <Section title="C. Segmen Pipa" onAdd={addPipa}>
            <div className="space-y-2">
              {pipa.map((seg, i) => (
                <div key={seg.id} className="border rounded-md p-3 grid grid-cols-12 gap-2 items-end bg-white">
                  <div className="col-span-12 md:col-span-3">
                    <label className="block text-[10px] text-gray-500 mb-0.5">Nama</label>
                    <input
                      type="text"
                      value={seg.nama}
                      onChange={(e) => updatePipa(seg.id, { nama: e.target.value })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs"
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2">
                    <label className="block text-[10px] text-gray-500 mb-0.5">D (m)</label>
                    <input
                      type="number" step={0.01} value={seg.diameter}
                      onChange={(e) => updatePipa(seg.id, { diameter: Number(e.target.value) || 0 })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs font-mono text-right"
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2">
                    <label className="block text-[10px] text-gray-500 mb-0.5">L (m)</label>
                    <input
                      type="number" step={1} value={seg.panjang}
                      onChange={(e) => updatePipa(seg.id, { panjang: Number(e.target.value) || 0 })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs font-mono text-right"
                    />
                  </div>
                  <div className="col-span-8 md:col-span-2">
                    <label className="block text-[10px] text-gray-500 mb-0.5">Material</label>
                    <select
                      value={seg.material}
                      onChange={(e) => updatePipa(seg.id, { material: e.target.value, roughness: getRoughness(e.target.value) })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs"
                    >
                      {MATERIAL_PRESETS.map(m => <option key={m.nama} value={m.nama}>{m.nama}</option>)}
                    </select>
                  </div>
                  <div className="col-span-3 md:col-span-2">
                    <label className="block text-[10px] text-gray-500 mb-0.5">Eps (mm)</label>
                    <input
                      type="number" step={0.001} value={(seg.roughness * 1000).toFixed(3)}
                      onChange={(e) => updatePipa(seg.id, { roughness: Number(e.target.value) / 1000 })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs font-mono text-right"
                    />
                  </div>
                  <div className="col-span-1">
                    <Button type="button" variant="ghost" size="sm" onClick={() => removePipa(seg.id)}
                      disabled={pipa.length <= 1}
                      className="h-8 w-8 p-0 text-red-500 hover:text-red-700">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* D. Fitting */}
          <Section title="D. Fitting" onAdd={addFitting}>
            <div className="space-y-2">
              {fitting.map((f) => (
                <div key={f.id} className="border rounded-md p-3 grid grid-cols-12 gap-2 items-end bg-white">
                  <div className="col-span-12 md:col-span-8">
                    <label className="block text-[10px] text-gray-500 mb-0.5">Jenis</label>
                    <select
                      value={f.jenis}
                      onChange={(e) => changeFittingJenis(f.id, e.target.value)}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs"
                    >
                      {FITTING_PRESETS.map(fp => <option key={fp.jenis} value={fp.jenis}>{fp.jenis} (K={fp.K})</option>)}
                    </select>
                  </div>
                  <div className="col-span-4 md:col-span-2">
                    <label className="block text-[10px] text-gray-500 mb-0.5">Jumlah</label>
                    <input
                      type="number" step={1} value={f.jumlah}
                      onChange={(e) => updateFitting(f.id, { jumlah: Number(e.target.value) || 1 })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs font-mono text-right"
                    />
                  </div>
                  <div className="col-span-3 md:col-span-1">
                    <label className="block text-[10px] text-gray-500 mb-0.5">K</label>
                    <input
                      type="number" step={0.1} value={f.K}
                      onChange={(e) => updateFitting(f.id, { K: Number(e.target.value) || 0 })}
                      className="w-full h-8 rounded border border-gray-300 bg-white px-2 text-xs font-mono text-right"
                    />
                  </div>
                  <div className="col-span-1">
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeFitting(f.id)}
                      className="h-8 w-8 p-0 text-red-500 hover:text-red-700">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* E. Static Head */}
          <Section title="E. Static Head & Debit">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Field label="dz (m)" value={staticHead.delta_z} onChange={(v) => setStaticHead({ ...staticHead, delta_z: v })} step={0.5} />
              <Field label="P1 Suction (atm)" value={staticHead.p1_atm} onChange={(v) => setStaticHead({ ...staticHead, p1_atm: v })} step={0.1} />
              <Field label="P2 Discharge (atm)" value={staticHead.p2_atm} onChange={(v) => setStaticHead({ ...staticHead, p2_atm: v })} step={0.1} />
              <Field label="Debit Q (m3/jam)" value={debit} onChange={setDebit} step={1} />
            </div>
          </Section>
        </div>

        {/* RIGHT: Results */}
        <div className="space-y-4">
          <div className="border rounded-md p-4 bg-gradient-to-br from-blue-50 to-emerald-50">
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">
              Hasil Head Loss
            </div>
            <div>
              <div className="text-[10px] text-gray-600 uppercase">Total Head</div>
              <div className="text-3xl font-bold text-blue-700 font-mono">
                {fmtNum(headLoss.total_head)}
              </div>
              <div className="text-xs text-gray-500">meter</div>
            </div>
            <div className="mt-4 pt-3 border-t border-blue-200 space-y-2 text-xs">
              <Row label="Static Head" value={fmtNum(headLoss.static_head) + ' m'} />
              <Row label="Major Loss" value={fmtNum(headLoss.major_loss) + ' m'} />
              <Row label="Minor Loss" value={fmtNum(headLoss.minor_loss) + ' m'} />
              <Row label="Velocity Head" value={fmtNum(headLoss.velocity_head) + ' m'} />
            </div>
          </div>

          {/* Aliran */}
          <div className="border rounded-md p-3 bg-white text-xs space-y-2">
            <div className="font-semibold text-gray-700">Karakteristik Aliran</div>
            <Row label="Kecepatan" value={fmtNum(headLoss.kecepatan) + ' m/s'} />
            <Row label="Reynolds" value={fmtNum(headLoss.reynolds, 0)} />
            <Row label="Friction Factor" value={fmtNum(headLoss.friction_factor, 4)} />
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Regime</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">
                {headLoss.regime}
              </Badge>
            </div>
          </div>

          {/* NPSH */}
          <div className={'border rounded-md p-3 text-xs space-y-2 ' + (headLoss.npsh_margin < 0 ? 'border-red-300 bg-red-50' : 'border-emerald-200 bg-emerald-50')}>
            <div className="font-semibold text-gray-700 flex items-center gap-1">
              {headLoss.npsh_margin < 0 && <AlertTriangle className="h-3.5 w-3.5 text-red-600" />}
              NPSH
            </div>
            <Row label="NPSH Available" value={fmtNum(headLoss.npsh_available) + ' m'} />
            <Row label="NPSH Required" value={fmtNum(pompa.npsh_req) + ' m'} />
            <div className="border-t pt-2 mt-1">
              <Row label="Margin" value={fmtNum(headLoss.npsh_margin) + ' m'} bold />
            </div>
            {headLoss.npsh_margin < 0 && (
              <div className="text-[10px] text-red-700">! NPSHa &lt; NPSHr - risiko kavitasi!</div>
            )}
          </div>

          {/* Operating Point */}
          <div className="border rounded-md p-3 bg-white text-xs space-y-2">
            <div className="font-semibold text-gray-700 flex items-center gap-1">
              <Calculator className="h-3.5 w-3.5" />
              Operating Point
            </div>
            {operatingPoint.found ? (
              <>
                <Row label="Q" value={fmtNum(operatingPoint.q) + ' m3/jam'} bold />
                <Row label="H" value={fmtNum(operatingPoint.h) + ' m'} bold />
              </>
            ) : (
              <div className="text-gray-500">Tidak ada interseksi dalam range</div>
            )}
          </div>
        </div>
      </div>

      {/* System Curve Chart */}
      <SystemCurveChart
        systemCurve={systemCurve}
        pumpCurve={pumpCurve}
        operatingPoint={operatingPoint}
        qRated={pompa.q_rated}
        hRated={pompa.h_rated}
      />

      {/* Detail */}
      <details className="border rounded-md">
        <summary className="px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-gray-50">
          Rincian Perhitungan ({headLoss.details.length} item)
        </summary>
        <div className="border-t p-3 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-[11px]">
          {headLoss.details.map((d, i) => (
            <Row key={i} label={d.label} value={String(d.value) + (d.unit ? ' ' + d.unit : '')} />
          ))}
        </div>
      </details>
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================
function Section({ title, children, onAdd, icon }: { title: string; children: React.ReactNode; onAdd?: () => void; icon?: React.ReactNode }) {
  return (
    <div className="border rounded-md bg-white">
      <div className="px-3 py-2 border-b flex items-center justify-between bg-gray-50">
        <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide flex items-center gap-1.5">{icon}{title}</div>
        {onAdd && (
          <Button type="button" variant="outline" size="sm" onClick={onAdd} className="h-6 text-[10px] px-2">
            <Plus className="h-3 w-3 mr-1" /> Tambah
          </Button>
        )}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function Field({ label, value, onChange, step = 1 }: {
  label: string; value?: number; onChange: (v: number) => void; step?: number;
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

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={'flex justify-between ' + (bold ? 'font-bold text-blue-900' : '')}>
      <span className="text-gray-600">{label}</span>
      <span className="font-mono font-semibold">{value}</span>
    </div>
  );
}