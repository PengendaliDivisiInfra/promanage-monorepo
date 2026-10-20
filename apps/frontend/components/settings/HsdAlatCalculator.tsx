'use client';

import { useState, useTransition, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Calculator, Zap, Settings2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { HsdAlatOverrideDialog } from './HsdAlatOverrideDialog';
import {
  upsertHsdAlatParams,
  recalculateAllHsdAlat,
  upsertProjectAlatOverride,
  deleteProjectAlatOverride,
} from '@/app/actions/hsd-alat';
import {
  calculateHsdAlat,
  mergeWithOverride,
} from '@/lib/ahsp/hsd-alat';
import {
  DEFAULT_HSD_ALAT_PARAMS,
  type HsdAlatParams,
} from '@/lib/ahsp/hsd-alat-types';

interface HsdRow {
  id: string;
  code: string;
  name: string;
  unit: string;
  base_price: number;
  actual_price: number;
  hsd_alat_detail: any | any[] | null;
  has_override?: boolean;
  override_params?: Partial<HsdAlatParams> | null;
  override_calculated_hsd?: number | null;
}

interface Props {
  hsdList: HsdRow[];
  projectId: string;
  isOwnerOrAdmin: boolean;
}

const fmtIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n || 0);

function getDetail(row: HsdRow): (Partial<HsdAlatParams> & { calculated_hsd?: number | null }) | null {
  if (!row.hsd_alat_detail) return null;
  const d = Array.isArray(row.hsd_alat_detail) ? row.hsd_alat_detail[0] : row.hsd_alat_detail;
  return d || null;
}

type AlatStatus = 'placeholder' | 'auto' | 'override';

function getStatus(row: HsdRow): AlatStatus {
  if (row.has_override) return 'override';
  const detail = getDetail(row);
  if (!detail || !detail.calculated_hsd) return 'placeholder';
  return 'auto';
}

function StatusBadge({ status }: { status: AlatStatus }) {
  if (status === 'override') {
    return (
      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-amber-400 text-amber-700 bg-amber-50">
        OVR
      </Badge>
    );
  }
  if (status === 'auto') {
    return (
      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-emerald-400 text-emerald-700 bg-emerald-50">
        AUTO
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-gray-300 text-gray-500 bg-gray-50">
      PLACEHOLDER
    </Badge>
  );
}

export function HsdAlatCalculator({ hsdList, projectId, isOwnerOrAdmin }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState<HsdRow | null>(null);

  // Statistik
  const stats = useMemo(() => {
    let placeholder = 0, auto = 0, override = 0;
    for (const row of hsdList) {
      const s = getStatus(row);
      if (s === 'placeholder') placeholder++;
      else if (s === 'auto') auto++;
      else override++;
    }
    return { total: hsdList.length, placeholder, auto, override };
  }, [hsdList]);

  // Batch calculate
  const handleBatchCalculate = () => {
    if (!confirm('Hitung ulang HSD untuk SEMUA alat di organisasi? Ini akan overwrite actual_price master.')) return;
    startTransition(async () => {
      const res = await recalculateAllHsdAlat();
      if (res.ok) {
        toast.success('Batch selesai: ' + res.processed + ' diproses, ' + res.skipped + ' di-skip');
        router.refresh();
      } else {
        toast.error(res.error || 'Gagal batch calculate');
      }
    });
  };

  // Save master params
  const handleSaveMaster = (params: Partial<HsdAlatParams>) => {
    if (!editing) return Promise.resolve({ ok: false, error: 'No HSD selected' });
    return upsertHsdAlatParams(editing.id, params);
  };

  // Save project override
  const handleSaveOverride = (params: Partial<HsdAlatParams>) => {
    if (!editing) return Promise.resolve({ ok: false, error: 'No HSD selected' });
    if (isOwnerOrAdmin) {
      // Owner/admin: pilih simpan master atau override
      const mode = confirm(
        'Klik OK untuk simpan sebagai OVERRIDE project (khusus project ini).\n' +
        'Klik Cancel untuk simpan sebagai MASTER (berlaku semua project).'
      );
      if (mode) {
        return upsertProjectAlatOverride(projectId, editing.id, params);
      }
    }
    return handleSaveMaster(params);
  };

  // Delete override
  const handleDeleteOverride = () => {
    if (!editing) return Promise.resolve({ ok: false, error: 'No HSD selected' });
    return deleteProjectAlatOverride(projectId, editing.id);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 border rounded-md p-3">
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1">
            <span className="font-semibold">{stats.total}</span>
            <span className="text-gray-500">total alat</span>
          </div>
          <div className="h-4 w-px bg-gray-300" />
          <div className="flex items-center gap-1">
            <span className="font-semibold text-emerald-700">{stats.auto}</span>
            <span className="text-gray-500">auto</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="font-semibold text-amber-700">{stats.override}</span>
            <span className="text-gray-500">override</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="font-semibold text-gray-500">{stats.placeholder}</span>
            <span className="text-gray-500">placeholder</span>
          </div>
        </div>

        {isOwnerOrAdmin && (
          <Button
            type="button"
            size="sm"
            onClick={handleBatchCalculate}
            disabled={isPending || stats.placeholder === stats.total}
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 mr-1" />
            )}
            Hitung HSD Otomatis
          </Button>
        )}
      </div>

      {/* Empty */}
      {hsdList.length === 0 && (
        <div className="text-center text-gray-500 py-8 border border-dashed rounded-md">
          <Calculator className="h-8 w-8 mx-auto mb-2 text-gray-400" />
          <p className="text-sm">Belum ada HSD kategori Alat</p>
          <p className="text-xs mt-1">Import HSD terlebih dahulu di menu AHSP</p>
        </div>
      )}

      {/* List */}
      {hsdList.length > 0 && (
        <div className="border rounded-md overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-gray-100 text-gray-600">
              <tr>
                <th className="text-left px-3 py-2 w-20">Kode</th>
                <th className="text-left px-3 py-2">Nama Alat</th>
                <th className="text-center px-3 py-2 w-16">Sat</th>
                <th className="text-right px-3 py-2 w-32">HSD / Jam</th>
                <th className="text-center px-3 py-2 w-24">Status</th>
                <th className="text-center px-3 py-2 w-24">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {hsdList.map((row) => {
                const status = getStatus(row);
                const detail = getDetail(row);

                // Hitung HSD final (merge master + override)
                let displayHsd = row.actual_price || 0;
                if (status === 'override' && row.override_calculated_hsd != null) {
                  displayHsd = Number(row.override_calculated_hsd);
                } else if (status === 'auto' && detail) {
                  const merged = mergeWithOverride(detail, null);
                  displayHsd = calculateHsdAlat(merged).calculated_hsd;
                }

                return (
                  <tr key={row.id} className="border-t hover:bg-gray-50">
                    <td className="px-3 py-2 font-mono text-[10px] text-gray-500">
                      {row.code}
                    </td>
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2 text-center text-gray-500">{row.unit}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {status === 'placeholder'
                        ? <span className="text-gray-400">—</span>
                        : fmtIDR(displayHsd)
                      }
                    </td>
                    <td className="px-3 py-2 text-center">
                      <StatusBadge status={status} />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(row)}
                        className="h-6 px-2"
                      >
                        <Settings2 className="h-3.5 w-3.5 mr-1" />
                        {status === 'placeholder' ? 'Isi' : 'Edit'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Dialog */}
      {editing && (
        <HsdAlatOverrideDialog
          hsdId={editing.id}
          hsdCode={editing.code}
          hsdName={editing.name}
          projectId={projectId}
          initialParams={{
            ...DEFAULT_HSD_ALAT_PARAMS,
            ...(getDetail(editing) || {}),
            ...(editing.override_params || {}),
          }}
          hasOverride={editing.has_override === true}
          onSave={editing.has_override ? handleSaveOverride : handleSaveOverride}
          onDelete={editing.has_override ? handleDeleteOverride : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}