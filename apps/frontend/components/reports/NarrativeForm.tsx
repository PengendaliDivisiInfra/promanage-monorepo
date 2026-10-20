'use client';

import { useState, useTransition } from 'react';
import { Save, Loader2, AlertTriangle, CheckCircle2, FileWarning, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { saveNarrative, submitNarrativeReport } from '@/app/actions/narrative';
import { minTargetResolutionDate } from '@/lib/ipmr/format-utils';
import type {
  VarianceTrigger,
  VarianceNarrative,
} from '@/lib/ipmr/types-narrative';

interface Props {
  projectId: string;
  monthKey: string;
  triggers: VarianceTrigger[];
  narratives: VarianceNarrative[];
  allFilledAndSubmitted: boolean;
}

export function NarrativeForm({ projectId, monthKey, triggers, narratives, allFilledAndSubmitted }: Props) {
  const [pending, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [localState, setLocalState] = useState<Record<string, {
    root_cause: string;
    corrective_action: string;
    target_resolution_date: string;
    responsible_party: string;
  }>>(() => {
    const init: Record<string, any> = {};
    triggers.forEach((t) => {
      const key = t.wbs_code + '|' + t.metric_type;
      const n = narratives.find((x) => x.wbs_code === t.wbs_code && x.metric_type === t.metric_type);
      init[key] = {
        root_cause: n?.root_cause || '',
        corrective_action: n?.corrective_action || '',
        target_resolution_date: n?.target_resolution_date || '',
        responsible_party: n?.responsible_party || '',
      };
    });
    return init;
  });

  const [savedKeys, setSavedKeys] = useState<Set<string>>(() => {
    const s = new Set<string>();
    narratives.forEach((n) => {
      if (n.root_cause && n.corrective_action) s.add(n.wbs_code + '|' + n.metric_type);
    });
    return s;
  });

  const getKey = (t: VarianceTrigger) => t.wbs_code + '|' + t.metric_type;

  const updateField = (key: string, field: string, value: string) => {
    setLocalState((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }));
  };

  const handleSaveOne = async (t: VarianceTrigger) => {
    const key = getKey(t);
    const state = localState[key];
    if (!state.root_cause.trim()) {
      toast.error('Root cause wajib diisi');
      return;
    }
    if (!state.corrective_action.trim()) {
      toast.error('Corrective action wajib diisi');
      return;
    }
    if (!state.target_resolution_date || !String(state.target_resolution_date).trim()) {
      toast.error('Target Selesai wajib diisi');
      return;
    }
    startTransition(async () => {
      const res = await saveNarrative({
        project_id: projectId,
        month_key: monthKey,
        wbs_code: t.wbs_code,
        wbs_name: t.wbs_name,
        metric_type: t.metric_type,
        metric_value: t.metric_value,
        threshold_type: t.threshold_type,
        severity: t.severity,
        root_cause: state.root_cause,
        corrective_action: state.corrective_action,
        target_resolution_date: state.target_resolution_date || null,
        responsible_party: state.responsible_party || null,
      });
      if (res.ok) {
        setSavedKeys((prev) => new Set(prev).add(key));
        toast.success('Narrative disimpan');
      } else {
        toast.error(res.error || 'Gagal simpan');
      }
    });
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await submitNarrativeReport(projectId, monthKey);
      if (res.ok) {
        toast.success('Laporan berhasil disubmit dan dikunci');
        window.location.reload();
      } else {
        toast.error(res.error || 'Gagal submit');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const allSaved = triggers.every((t) => savedKeys.has(getKey(t)));
  const minDateStr = minTargetResolutionDate(monthKey);

  return (
    <div className="space-y-4">
      {triggers.length === 0 ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-medium">Tidak ada variance melewati threshold</p>
              <p className="mt-1 text-xs">
                Semua metric (SPI/CPI) dalam batas toleransi (0.90 - 1.10). Tidak ada narasi yang wajib diisi.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <div className="flex items-start gap-3">
              <FileWarning className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Laporan Terkunci sampai Narasi Lengkap</p>
                <p className="mt-0.5">
                  Terdeteksi <strong>{triggers.length}</strong> variance melewati threshold.
                  Tombol export (Print/PDF/XLSX) akan diblokir sampai semua narasi diisi dan laporan di-submit.
                </p>
                <p className="mt-1">
                  Progress: <strong>{savedKeys.size} / {triggers.length}</strong> narasi sudah diisi
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {triggers.map((t, idx) => {
              const key = getKey(t);
              const state = localState[key];
              const isSaved = savedKeys.has(key);
              const sevColor = t.severity === 'critical'
                ? 'border-l-red-500 bg-red-50/40'
                : 'border-l-amber-500 bg-amber-50/30';

              return (
                <div key={key} className={'rounded-lg border border-l-4 bg-card p-4 ' + sevColor}>
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-muted-foreground">#{idx + 1}</span>
                        <span className={'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ' + (t.severity === 'critical' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800')}>
                          {t.severity === 'critical' ? 'CRITICAL' : 'WARNING'}
                        </span>
                        <span className="inline-flex items-center rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                          {t.metric_label} = {t.metric_value !== null ? t.metric_value.toFixed(3) : '--'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium">{t.wbs_name}</p>
                      <p className="text-[11px] text-muted-foreground">WBS: {t.wbs_code} - {t.threshold_label}</p>
                    </div>
                    {isSaved ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-100 px-2 py-1 text-[10px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Tersimpan
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">
                        <AlertTriangle className="h-3 w-3" /> Belum diisi
                      </span>
                    )}
                  </div>

                  <div className="grid gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Root Cause (Wajib) <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={state.root_cause}
                        onChange={(e) => updateField(key, 'root_cause', e.target.value)}
                        placeholder="Contoh: Keterlambatan mobilisasi alat berat karena cuaca ekstrem di bulan Juni. Produktivitas excavator 40% di bawah rencana."
                        rows={3}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Corrective Action Plan (Wajib) <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={state.corrective_action}
                        onChange={(e) => updateField(key, 'corrective_action', e.target.value)}
                        placeholder="Contoh: Tambah 2 unit excavator sewa + shift malam mulai 15 Juli 2026. Target recovery 8 hari kerja."
                        rows={3}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Target Selesai <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={state.target_resolution_date}
                          onChange={(e) => updateField(key, 'target_resolution_date', e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          PIC / Responsible
                        </label>
                        <input
                          type="text"
                          value={state.responsible_party}
                          onChange={(e) => updateField(key, 'responsible_party', e.target.value)}
                          placeholder="Contoh: Site Engineer - Budi S."
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant={isSaved ? 'outline' : 'default'}
                        onClick={() => handleSaveOne(t)}
                        disabled={pending || !state.target_resolution_date}
                        className="gap-1.5"
                      >
                        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                        {isSaved ? 'Update' : 'Simpan'}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {!allFilledAndSubmitted && (
            <div className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Submit & Kunci Laporan Bulan Ini</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Setelah submit, laporan bulan {monthKey} terkunci. Butuh unlock super admin untuk revisi.
                  </p>
                </div>
                <Button
                  size="default"
                  onClick={handleSubmit}
                  disabled={!allSaved || submitting}
                  className="gap-2"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Submit Laporan
                </Button>
              </div>
              {!allSaved && (
                <p className="mt-2 text-[11px] text-amber-700">
                  Tombol submit aktif setelah semua narasi disimpan ({savedKeys.size}/{triggers.length}).
                </p>
              )}
            </div>
          )}

          {allFilledAndSubmitted && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-medium">Laporan sudah disubmit dan terkunci</p>
                  <p className="mt-1 text-xs">
                    Export PDF/XLSX sekarang terbuka. Hubungi super admin untuk unlock kalau perlu revisi.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}