'use client';

import { useState, useEffect } from 'react';
import { Loader2, DollarSign, Users, Package, Wrench, Folder } from 'lucide-react';
import { listTaskAssignments, getSummaryCostBreakdown } from '@/app/actions/assignments';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string | null;
  taskCode?: string;
  taskName?: string;
  isSummary?: boolean;
  manualCost?: number;
  totalCost?: number;
  costMode?: 'plan' | 'actual';
}

interface Assignment {
  id: string;
  units: number;
  work_hours: number;
  source: string;
  total_cost: number;
  resource: {
    code: string | null;
    name: string;
    category: string | null;
    unit: string | null;
    std_rate: number;
  };
}

interface ChildBreakdown {
  id: string;
  task_code: string;
  name: string;
  wbs: string;
  outline_level: number;
  is_summary: boolean;
  cost: number;
  percent: number;
}

interface AggregatedResource {
  code: string;
  name: string;
  category: string;
  unit: string;
  std_rate: number;
  total_units: number;
  total_cost: number;
  task_count: number;
}

interface Totals {
  total: number;
  upah: number;
  bahan: number;
  alat: number;
}

type Mode = 'loading' | 'summary' | 'leaf' | 'manual' | 'empty';

export function TaskCostDetailDialog({
  open,
  onOpenChange,
  taskId,
  taskCode,
  taskName,
  manualCost = 0,
  totalCost = 0,
  costMode = 'plan',
}: Props) {
  const [mode, setMode] = useState<Mode>('loading');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [children, setChildren] = useState<ChildBreakdown[]>([]);
  const [resources, setResources] = useState<AggregatedResource[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [descendantCount, setDescendantCount] = useState(0);

  useEffect(() => {
    if (!open || !taskId) {
      setMode('loading');
      return;
    }

    setMode('loading');
    setAssignments([]);
    setChildren([]);
    setResources([]);
    setTotals(null);

    (async () => {
      try {
        // AUTO-DETECT: cek dulu apakah task punya descendants (summary?)
        const summaryRes = await getSummaryCostBreakdown(taskId);

        if (summaryRes.ok && (summaryRes.descendant_count || 0) > 0) {
          // SUMMARY MODE
          setChildren(summaryRes.children || []);
          setResources(summaryRes.resources || []);
          setTotals(summaryRes.totals as Totals);
          setDescendantCount(summaryRes.descendant_count || 0);
          setMode('summary');
          return;
        }

        // Kalau bukan summary → cek assignments (LEAF mode)
        const assignRes = await listTaskAssignments(taskId, costMode);
        if (assignRes.ok && assignRes.data && assignRes.data.length > 0) {
          setAssignments(assignRes.data as Assignment[]);
          if (assignRes.summary) {
            setTotals({
              total: assignRes.summary.total,
              upah: assignRes.summary.by_category.Upah || 0,
              bahan: assignRes.summary.by_category.Bahan || 0,
              alat: assignRes.summary.by_category.Alat || 0,
            });
          }
          setMode('leaf');
          return;
        }

        // Fallback: manual cost dari form Edit Task
        const effectiveManual = manualCost || totalCost || 0;
        if (effectiveManual > 0) {
          setMode('manual');
          return;
        }

        setMode('empty');
      } catch (e) {
        console.error('[TaskCostDetailDialog]', e);
        setMode('empty');
      }
    })();
  }, [open, taskId, manualCost, totalCost, costMode]);

  if (!open) return null;

  const fmtRp = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
  const fmtNum = (n: number) =>
    Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });

  // Leaf mode: group assignments
  const grouped: Record<string, Assignment[]> = { Upah: [], Bahan: [], Alat: [] };
  assignments.forEach((a) => {
    const c = a.resource.category || 'Bahan';
    if (!grouped[c]) grouped[c] = [];
    grouped[c].push(a);
  });

  const iconMap = { Upah: Users, Bahan: Package, Alat: Wrench };
  const colorMap: Record<string, string> = { Upah: 'emerald', Bahan: 'amber', Alat: 'violet' };

  const modeLabel =
    mode === 'summary' ? 'SUMMARY' :
    mode === 'leaf' ? 'TASK' :
    mode === 'manual' ? 'MANUAL' : '';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div className="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-lg bg-white shadow-xl flex flex-col">
        <div className="border-b p-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-blue-600" />
            Detail Cost
            {modeLabel && (
              <span className={cn(
                'text-xs px-1.5 py-0.5 rounded',
                mode === 'summary' && 'bg-amber-100 text-amber-700',
                mode === 'leaf' && 'bg-blue-100 text-blue-700',
                mode === 'manual' && 'bg-slate-100 text-slate-700',
              )}>
                {modeLabel}
              </span>
            )}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            <span className="font-mono">{taskCode}</span> · {taskName}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {mode === 'loading' ? (
            <div className="flex items-center justify-center py-12 text-gray-500">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Menghitung...
            </div>
          ) : mode === 'summary' ? (
            <>
              {totals && (
                <div className="border rounded-lg p-4 bg-gradient-to-r from-amber-50 to-orange-50">
                  <div className="text-xs text-amber-700 uppercase font-semibold mb-1">
                    Total Cost dari {descendantCount} Descendant Task
                  </div>
                  <div className="text-3xl font-bold text-amber-900">{fmtRp(totals.total)}</div>
                  <div className="grid grid-cols-3 gap-3 mt-3 text-xs">
                    <div>
                      <div className="text-amber-600 uppercase text-[10px]">Upah</div>
                      <div className="font-mono font-semibold">{fmtRp(totals.upah)}</div>
                    </div>
                    <div>
                      <div className="text-amber-600 uppercase text-[10px]">Bahan</div>
                      <div className="font-mono font-semibold">{fmtRp(totals.bahan)}</div>
                    </div>
                    <div>
                      <div className="text-amber-600 uppercase text-[10px]">Alat</div>
                      <div className="font-mono font-semibold">{fmtRp(totals.alat)}</div>
                    </div>
                  </div>
                </div>
              )}

              <div className="border rounded-md overflow-hidden">
                <div className="bg-gray-50 px-3 py-2 border-b flex items-center justify-between">
                  <span className="font-semibold text-sm flex items-center gap-1.5">
                    <Folder className="h-4 w-4 text-blue-600" />
                    Breakdown per Child
                  </span>
                  <span className="text-xs text-gray-500">{children.length} child langsung</span>
                </div>
                {children.length === 0 ? (
                  <div className="text-center py-8 text-xs text-gray-500">Tidak ada child dengan cost</div>
                ) : (
                  <div className="overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50 border-b sticky top-0">
                        <tr>
                          <th className="text-left px-2 py-1.5 w-20">WBS</th>
                          <th className="text-left px-2 py-1.5">Task</th>
                          <th className="text-right px-2 py-1.5 w-32">Cost</th>
                          <th className="text-right px-2 py-1.5 w-16">%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {children.map((c) => (
                          <tr key={c.id} className="border-b last:border-0 hover:bg-blue-50/40">
                            <td className="px-2 py-1.5 font-mono text-[10px] text-cyan-700">{c.wbs || '-'}</td>
                            <td className="px-2 py-1.5 truncate max-w-xs" title={c.name}>
                              <div className="flex items-center gap-1.5">
                                {c.is_summary && <Folder className="h-3 w-3 text-blue-600 shrink-0" />}
                                <span className={cn('truncate', c.is_summary && 'font-semibold')}>{c.name}</span>
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono font-semibold">
                              {c.cost > 0 ? fmtRp(c.cost) : <span className="text-gray-300">Rp 0</span>}
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono text-[10px] text-gray-500">
                              {c.percent.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {resources.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Resource Aggregated (semua descendant)
                  </div>
                  {(['Upah', 'Bahan', 'Alat'] as const).map((cat) => {
                    const items = resources.filter((r) => r.category === cat);
                    if (items.length === 0) return null;
                    const Icon = iconMap[cat];
                    return (
                      <div key={cat} className="border rounded-md overflow-hidden">
                        <div className={cn(
                          'px-3 py-1.5 font-semibold text-xs flex items-center justify-between',
                          colorMap[cat] === 'emerald' && 'bg-emerald-50 text-emerald-800',
                          colorMap[cat] === 'amber' && 'bg-amber-50 text-amber-800',
                          colorMap[cat] === 'violet' && 'bg-violet-50 text-violet-800',
                        )}>
                          <span className="flex items-center gap-1.5">
                            <Icon className="h-3.5 w-3.5" />
                            {cat} ({items.length})
                          </span>
                          <span className="font-mono text-[10px]">
                            {fmtRp(items.reduce((s, r) => s + r.total_cost, 0))}
                          </span>
                        </div>
                        <table className="w-full text-xs">
                          <thead className="bg-gray-50 border-b">
                            <tr>
                              <th className="text-left px-2 py-1 w-20">Kode</th>
                              <th className="text-left px-2 py-1">Nama</th>
                              <th className="text-right px-2 py-1 w-16">Task</th>
                              <th className="text-right px-2 py-1 w-24">Total</th>
                              <th className="text-right px-2 py-1 w-28">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {items.map((r) => (
                              <tr key={r.code} className="border-b last:border-0">
                                <td className="px-2 py-1 font-mono text-[10px] text-gray-600">{r.code}</td>
                                <td className="px-2 py-1 truncate max-w-xs" title={r.name}>{r.name}</td>
                                <td className="px-2 py-1 text-right font-mono text-[10px] text-gray-500">{r.task_count}x</td>
                                <td className="px-2 py-1 text-right font-mono">
                                  {fmtNum(r.total_units)} <span className="text-gray-500">{r.unit}</span>
                                </td>
                                <td className="px-2 py-1 text-right font-mono font-semibold text-blue-700">
                                  {fmtRp(r.total_cost)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : mode === 'leaf' ? (
            <>
              <div className="border rounded-lg p-4 bg-gradient-to-r from-blue-50 to-indigo-50">
                <div className="text-xs text-blue-700 uppercase font-semibold mb-1">Total Cost Task</div>
                <div className="text-3xl font-bold text-blue-900">
                  {fmtRp(assignments.reduce((s, a) => s + a.total_cost, 0))}
                </div>
                <div className="grid grid-cols-3 gap-3 mt-3 text-xs">
                  {(['Upah', 'Bahan', 'Alat'] as const).map((cat) => {
                    const total = grouped[cat].reduce((s, a) => s + a.total_cost, 0);
                    return (
                      <div key={cat}>
                        <div className="text-blue-600 uppercase text-[10px]">{cat}</div>
                        <div className="font-mono font-semibold">{fmtRp(total)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(['Upah', 'Bahan', 'Alat'] as const).map((cat) => {
                const items = grouped[cat] || [];
                if (items.length === 0) return null;
                const Icon = iconMap[cat];
                return (
                  <div key={cat} className="border rounded-md overflow-hidden">
                    <div className={cn(
                      'px-3 py-2 font-semibold text-sm flex items-center justify-between',
                      colorMap[cat] === 'emerald' && 'bg-emerald-50 text-emerald-800',
                      colorMap[cat] === 'amber' && 'bg-amber-50 text-amber-800',
                      colorMap[cat] === 'violet' && 'bg-violet-50 text-violet-800',
                    )}>
                      <span className="flex items-center gap-1.5">
                        <Icon className="h-4 w-4" />
                        {cat}
                      </span>
                      <span className="text-xs opacity-80">{items.length} resource</span>
                    </div>
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th className="text-left px-2 py-1.5 w-20">Kode</th>
                          <th className="text-left px-2 py-1.5">Nama</th>
                          <th className="text-right px-2 py-1.5 w-20">Rate</th>
                          <th className="text-right px-2 py-1.5 w-24">Units</th>
                          <th className="text-right px-2 py-1.5 w-28">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((a) => (
                          <tr key={a.id} className="border-b last:border-0">
                            <td className="px-2 py-1.5 font-mono text-[10px] text-gray-600">{a.resource.code}</td>
                            <td className="px-2 py-1.5 truncate max-w-xs" title={a.resource.name}>{a.resource.name}</td>
                            <td className="px-2 py-1.5 text-right font-mono text-[11px]">{fmtRp(a.resource.std_rate)}</td>
                            <td className="px-2 py-1.5 text-right font-mono">
                              {fmtNum(a.units)} <span className="text-gray-500">{a.resource.unit}</span>
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono font-semibold text-blue-700">
                              {fmtRp(a.total_cost)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </>
          ) : mode === 'manual' ? (
            <div className="border rounded-lg p-5 bg-gradient-to-r from-slate-50 to-gray-50">
              <div className="flex items-center gap-2 mb-3">
                <DollarSign className="h-6 w-6 text-slate-600" />
                <div>
                  <div className="text-xs text-slate-700 uppercase font-semibold">Manual Input</div>
                  <div className="text-[10px] text-slate-500">
                    Cost diinput manual di form Edit Task (bukan dari AHSP)
                  </div>
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 mb-3">
                {fmtRp(manualCost || totalCost || 0)}
              </div>
              <div className="text-[11px] text-slate-600 bg-white border rounded p-3">
                💡 Untuk breakdown resource otomatis, assign <strong>AHSP + Volume</strong> ke task ini
                via Edit Task. Cost akan auto-hitung dari <code>komponen AHSP × volume × harga satuan</code>.
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-sm text-gray-500">
              Task belum punya assignment resource atau manual cost.
              <br />
              <span className="text-xs">
                Assign AHSP + Volume ke task ini, atau isi Cost manual di Edit Task.
              </span>
            </div>
          )}
        </div>

        <div className="border-t p-4 flex justify-end">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}