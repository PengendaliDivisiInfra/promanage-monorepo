'use client';

import { useState, useMemo, useTransition } from 'react';
import {
  Search, Save, X, CheckSquare, Square, Loader2,
  Trash2, Tag, CheckCircle2, AlertTriangle, Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { bulkAssignObs, clearObsFromTasks } from '@/app/actions/obs-codes';
import type { ObsTaskRow, DistinctObsCode } from '@/lib/ipmr/types-obs-codes';

interface Props {
  projectId: string;
  tasks: ObsTaskRow[];
  distinctCodes: DistinctObsCode[];
}

interface RecentCode {
  code: string;
  name: string;
  cam?: string;
}

// Recent codes di-scope per project supaya tidak bocor antar project
const RECENT_KEY_BASE = 'pm_recent_obs_codes_';

export function ObsBulkAssignClient({ projectId, tasks, distinctCodes }: Props) {
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [filterAssigned, setFilterAssigned] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [obsCode, setObsCode] = useState('');
  const [obsName, setObsName] = useState('');
  const [camName, setCamName] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Recent codes dari localStorage
  const [recent, setRecent] = useState<RecentCode[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const s = localStorage.getItem(RECENT_KEY_BASE + projectId);
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  });

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (t.is_summary) return false;
      if (filterAssigned === 'assigned' && !t.obs_code) return false;
      if (filterAssigned === 'unassigned' && t.obs_code) return false;
      if (search) {
        const s = search.toLowerCase();
        const matchWbs = (t.wbs || '').toLowerCase().includes(s);
        const matchName = t.name.toLowerCase().includes(s);
        const matchObs = (t.obs_code || '').toLowerCase().includes(s);
        const matchCam = (t.cam_name || '').toLowerCase().includes(s);
        if (!matchWbs && !matchName && !matchObs && !matchCam) return false;
      }
      return true;
    });
  }, [tasks, search, filterAssigned]);

  const stats = useMemo(() => {
    const leaf = tasks.filter((t) => !t.is_summary);
    const assigned = leaf.filter((t) => t.obs_code).length;
    return {
      total: leaf.length,
      assigned,
      unassigned: leaf.length - assigned,
    };
  }, [tasks]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((t) => selected.has(t.id));

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filtered.forEach((t) => next.delete(t.id));
      } else {
        filtered.forEach((t) => next.add(t.id));
      }
      return next;
    });
  };

  const handleApply = () => {
    if (selected.size === 0) {
      toast.error('Pilih minimal satu task');
      return;
    }
    if (!obsCode.trim()) {
      toast.error('OBS Code wajib diisi');
      return;
    }
    if (busy) return;
    setBusy(true);

    const code = obsCode.trim();
    const name = obsName.trim();
    const cam = camName.trim();

    startTransition(async () => {
      const res = await bulkAssignObs({
        project_id: projectId,
        task_ids: Array.from(selected),
        obs_code: code,
        obs_name: name || null,
        cam_name: cam || null,
      });
      if (res.ok) {
        toast.success(res.updated + ' task berhasil di-assign ke OBS ' + code);
        // Save to recent
        const newRecent: RecentCode[] = [
          { code, name, cam },
          ...recent.filter((r) => r.code !== code),
        ].slice(0, 8);
        setRecent(newRecent);
        try { localStorage.setItem(RECENT_KEY_BASE + projectId, JSON.stringify(newRecent)); } catch {}
        setSelected(new Set());
        setObsCode('');
        setObsName('');
        setCamName('');
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal assign');
      }
      setBusy(false);
    });
  };

  const handleClear = () => {
    if (selected.size === 0) {
      toast.error('Pilih minimal satu task');
      return;
    }
    if (busy) return;
    if (!confirm('Hapus OBS Code dari ' + selected.size + ' task terpilih?')) return;
    setBusy(true);

    startTransition(async () => {
      const res = await clearObsFromTasks(projectId, Array.from(selected));
      if (res.ok) {
        toast.success('OBS Code dihapus dari ' + selected.size + ' task');
        setSelected(new Set());
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal hapus');
      }
      setBusy(false);
    });
  };

  // PERBAIKAN: Mengganti nama fungsi dari useRecent menjadi handleRecentClick
  const handleRecentClick = (r: RecentCode) => {
    setObsCode(r.code);
    setObsName(r.name || '');
    setCamName(r.cam || '');
  };

  // PERBAIKAN: Mengganti nama fungsi dari useDistinct menjadi handleDistinctClick
  const handleDistinctClick = (d: DistinctObsCode) => {
    setObsCode(d.obs_code);
    setObsName(d.obs_name || '');
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="Total Leaf Task" value={String(stats.total)} sub="Task (non-summary)" />
        <Stat label="Sudah di-assign" value={String(stats.assigned)} sub="Punya OBS Code" valueColor="text-emerald-600" />
        <Stat label="Belum di-assign" value={String(stats.unassigned)} sub="UNASSIGNED" valueColor={stats.unassigned > 0 ? 'text-amber-600' : 'text-muted-foreground'} />
      </div>

      {stats.unassigned > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Ada {stats.unassigned} task belum punya OBS Code</p>
            <p className="mt-0.5">
              Format 2 OBS akan menampilkan bucket <strong>UNASSIGNED (ERR-99)</strong> selama task ini belum di-tag.
              Gunakan bulk-assign di bawah untuk mengelompokkan per divisi/fungsi/subkontraktor.
            </p>
          </div>
        </div>
      )}

      {/* Bulk assign form */}
      <div className="rounded-lg border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <Tag className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-semibold">Bulk Assign OBS Code</h3>
          <span className="ml-auto text-[11px] text-muted-foreground">
            {selected.size} task dipilih
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
              OBS Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={obsCode}
              onChange={(e) => setObsCode(e.target.value.toUpperCase())}
              placeholder="Contoh: DIV-01"
              maxLength={50}
              className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
              Nama OBS (opsional)
            </label>
            <input
              type="text"
              value={obsName}
              onChange={(e) => setObsName(e.target.value)}
              placeholder="Contoh: Divisi 1 - Pekerjaan Tanah"
              maxLength={100}
              className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
              CAM Name (opsional)
            </label>
            <input
              type="text"
              value={camName}
              onChange={(e) => setCamName(e.target.value)}
              placeholder="Contoh: Ir. Budi Santoso"
              maxLength={100}
              className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Quick picks */}
        {(recent.length > 0 || distinctCodes.length > 0) && (
          <div className="mt-3 space-y-2">
            {recent.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">Terbaru</p>
                <div className="flex flex-wrap gap-1.5">
                  {recent.map((r) => (
                    <button
                      key={'recent-' + r.code}
                      type="button"
                      onClick={() => handleRecentClick(r)}
                      className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-mono hover:border-blue-400 hover:bg-blue-50"
                    >
                      {r.code}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {distinctCodes.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
                  Kode yang sudah dipakai ({distinctCodes.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {distinctCodes.slice(0, 12).map((d) => (
                    <button
                      key={'distinct-' + d.obs_code}
                      type="button"
                      onClick={() => handleDistinctClick(d)}
                      className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-mono text-blue-700 hover:border-blue-400"
                      title={(d.obs_name || d.obs_code) + ' - ' + d.task_count + ' task'}
                    >
                      {d.obs_code} <span className="opacity-60">({d.task_count})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            onClick={handleApply}
            disabled={busy || selected.size === 0 || !obsCode.trim()}
            className="gap-1.5"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Assign ke {selected.size} Task
          </Button>
          <Button
            variant="outline"
            onClick={handleClear}
            disabled={busy || selected.size === 0}
            className="gap-1.5"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Hapus OBS Code
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari WBS, nama task, OBS code, atau CAM..."
              className="w-full rounded border border-slate-300 py-1.5 pl-7 pr-2 text-xs focus:border-blue-500 focus:outline-none"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-slate-100"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 rounded border border-slate-300 p-0.5">
            {(['all', 'assigned', 'unassigned'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setFilterAssigned(v)}
                className={
                  'rounded px-2.5 py-1 text-[11px] font-medium transition ' +
                  (filterAssigned === v
                    ? 'bg-blue-600 text-white'
                    : 'text-muted-foreground hover:bg-slate-100')
                }
              >
                {v === 'all' ? 'Semua' : v === 'assigned' ? 'Sudah di-assign' : 'Belum di-assign'}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
          <button
            type="button"
            onClick={toggleAllFiltered}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            {allFilteredSelected ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
            {allFilteredSelected ? 'Deselect semua' : 'Pilih semua'} ({filtered.length} task)
          </button>
          {selected.size > 0 && (
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="ml-auto text-blue-600 hover:underline"
            >
              Clear selection ({selected.size})
            </button>
          )}
        </div>
      </div>

      {/* Task table */}
      <div className="overflow-hidden rounded-lg border bg-white">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10 border-b bg-gray-50 text-[10px] uppercase tracking-wide">
              <tr>
                <th className="w-10 px-2 py-2 text-left font-semibold">-</th>
                <th className="w-16 px-2 py-2 text-left font-semibold">WBS</th>
                <th className="px-2 py-2 text-left font-semibold">Nama Task</th>
                <th className="w-28 px-2 py-2 text-left font-semibold">OBS Code</th>
                <th className="w-40 px-2 py-2 text-left font-semibold">Nama OBS</th>
                <th className="w-40 px-2 py-2 text-left font-semibold">CAM Name</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Tidak ada task yang sesuai filter
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const isSelected = selected.has(t.id);
                  const indent = (t.outline_level - 1) * 12;
                  return (
                    <tr
                      key={t.id}
                      onClick={() => toggleSelect(t.id)}
                      className={
                        'cursor-pointer border-b last:border-0 transition ' +
                        (isSelected ? 'bg-blue-50 hover:bg-blue-100/70' : 'hover:bg-slate-50')
                      }
                    >
                      <td className="px-2 py-1.5">
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-blue-600" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-300" />
                        )}
                      </td>
                      <td className="px-2 py-1.5 font-mono text-[10px] text-blue-700">{t.wbs || '-'}</td>
                      <td className="px-2 py-1.5" style={{ paddingLeft: 8 + indent }}>{t.name}</td>
                      <td className="px-2 py-1.5">
                        {t.obs_code ? (
                          <span className="inline-flex items-center rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-blue-800">
                            {t.obs_code}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                            UNASSIGNED
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-[11px] text-muted-foreground">
                        {t.obs_name || <span className="italic opacity-60">-</span>}
                      </td>
                      <td className="px-2 py-1.5 text-[11px] text-muted-foreground">
                        {t.cam_name || <span className="italic opacity-60">-</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label, value, sub, valueColor,
}: {
  label: string;
  value: string;
  sub?: string;
  valueColor?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={'mt-1 text-base font-bold ' + (valueColor || '')}>{value}</p>
      {sub && <p className="mt-0.5 text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}