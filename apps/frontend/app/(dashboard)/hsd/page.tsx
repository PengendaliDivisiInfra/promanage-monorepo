import { getProjectHSDFromComponents } from '@/app/actions/hsd';
import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import { AddManualHSDDialog } from '@/components/hsd/AddManualHSDDialog';
import { EditableHSDPrice } from '@/components/hsd/EditableHSDPrice';
import { EmptyState } from '@/components/shared/empty-state';
import { FileSpreadsheet, DollarSign, AlertCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function fmtRp(v: number | null | undefined): string {
  if (v == null) return '-';
  return 'Rp ' + Number(v).toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

export default async function HSDPage() {
  const project = await getCurrentProject();
  const { items, summary } = await getProjectHSDFromComponents();

  // Group by category
  const grouped: Record<string, typeof items> = {};
  items.forEach((it) => {
    if (!grouped[it.category]) grouped[it.category] = [];
    grouped[it.category].push(it);
  });

  const categories: Array<{ key: string; tone: string; icon: any }> = [
    { key: 'Upah', tone: 'card-accent-emerald', icon: null },
    { key: 'Bahan', tone: 'card-accent-blue', icon: null },
    { key: 'Alat', tone: 'card-accent-amber', icon: null },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <PageHeader
          title="HSD Proyek"
          description={'Harga Satuan Dasar yang dipakai di AHSP proyek: ' + (project?.name || '-')}
          icon={DollarSign}
        />
        {project && (
          <AddManualHSDDialog projectId={project.id} projectName={project.name} />
        )}
      </div>

      {/* Info: hanya HSD yang dipakai AHSP */}
      <div className="card-accent card-accent-blue p-3 flex items-start gap-2 text-xs">
        <AlertCircle className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-medium text-blue-800">
            HSD ini otomatis di-filter dari komponen AHSP Working Copy proyek
          </div>
          <div className="text-muted-foreground mt-0.5">
            Hanya menampilkan HSD yang benar-benar dipakai di AHSP proyek ini.
            Untuk mengubah harga per-proyek, edit <b>Harga Aktual</b> di kolom kanan.
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card-clean p-3">
          <div className="metric-label">Total HSD</div>
          <div className="metric-lg text-2xl mt-1">{summary.total}</div>
        </div>
        <div className="card-accent card-accent-emerald p-3">
          <div className="metric-label">Upah</div>
          <div className="metric-lg text-2xl mt-1 text-emerald-700">{summary.upah}</div>
        </div>
        <div className="card-accent card-accent-blue p-3">
          <div className="metric-label">Bahan</div>
          <div className="metric-lg text-2xl mt-1 text-blue-700">{summary.bahan}</div>
        </div>
        <div className="card-accent card-accent-amber p-3">
          <div className="metric-label">Alat</div>
          <div className="metric-lg text-2xl mt-1 text-amber-700">{summary.alat}</div>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Belum ada HSD di proyek ini"
          description="Tambahkan AHSP Working Copy di halaman AHSP Proyek terlebih dahulu. HSD akan auto-populate dari komponen AHSP."
          icon={FileSpreadsheet}
        />
      ) : (
        Object.entries(grouped).map(([cat, list]) => {
          const catMeta = categories.find((c) => c.key === cat) || categories[1];
          return (
            <div key={cat} className="rounded-lg border bg-white overflow-hidden">
              <div className={'px-4 py-2 border-b ' + catMeta.tone.replace('card-accent-', 'bg-')}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wider">
                    {cat} <span className="text-muted-foreground font-normal">({list.length} item)</span>
                  </h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="table-clean">
                  <thead>
                    <tr>
                      <th className="w-24">Kode</th>
                      <th>Nama</th>
                      <th className="w-20">Satuan</th>
                      <th className="w-20 text-center">Dipakai</th>
                      <th className="w-32 text-right">Harga Dasar</th>
                      <th className="w-32 text-right">Harga Aktual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((item) => (
                      <tr key={item.id}>
                        <td className="font-mono text-xs">{item.code}</td>
                        <td className="text-sm">
                          {item.name}
                          {item.has_override && (
                            <span className="badge-soft badge-soft-amber text-[9px] ml-2">OVR</span>
                          )}
                        </td>
                        <td className="text-xs text-muted-foreground">{item.unit}</td>
                        <td className="text-xs text-center text-muted-foreground tabular-nums">
                          {item.usage_count}x
                        </td>
                        <td className="text-right font-mono text-xs">
                          {fmtRp(item.effective_base)}
                        </td>
                        <td className="text-right">
                          <EditableHSDPrice
                            projectId={project.id}
                            hsdId={item.id}
                            currentPrice={item.effective_actual}
                            hasOverride={item.has_override}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}

      <div className="text-xs text-muted-foreground text-center">
        HSD otomatis di-refresh saat komponen AHSP proyek berubah.
        Untuk override harga per-proyek, gunakan <b>Settings → Projects → [Proyek] → HSD</b>.
      </div>
    </div>
  );
}