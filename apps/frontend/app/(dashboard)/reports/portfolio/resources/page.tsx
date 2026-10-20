export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Users, ShieldAlert, Info, ArrowLeft, AlertTriangle, CheckCircle2, TrendingUp, Building2 } from 'lucide-react';
import { getVisibleProjects, userIsSuperAdmin } from '@/lib/projects/queries';
import { buildPortfolioResources } from '@/lib/ipmr/build-portfolio-resources';
import { PageHeader } from '@/components/shared/page-header';
import { ResourceOverAllocationChart } from '@/components/reports/ResourceOverAllocationChart';
import { ResourceProjectFilter } from '@/components/reports/ResourceProjectFilter';

export default async function PortfolioResourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  // RBAC: Cross-Project Resource hanya untuk SuperAdmin
  const isSuperAdmin = await userIsSuperAdmin();
  if (!isSuperAdmin) {
    redirect('/resources');
  }

  const sp = await searchParams;
  const selectedProjectId = sp?.project?.trim() || null;

  const projects = await getVisibleProjects();

  // Validasi: project harus ada di list visible projects
  const validProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId)
    : null;
  const activeProjectId = validProject ? validProject.id : null;

  // Filter: kalau ada selected -> 1 project saja; kalau tidak -> semua
  const projectIds = activeProjectId
    ? [activeProjectId]
    : projects.map((p) => p.id);

  const data = await buildPortfolioResources(projectIds);

  const fmtRp = (n: number) =>
    'Rp ' + Math.round(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const fmtNum = (n: number) => Math.round(n).toLocaleString('id-ID');

  const hasAlerts = data && data.overallocation_summary.total_alerts > 0;

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <Link
          href="/reports/portfolio"
          className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> Kembali ke Portfolio Report
        </Link>
        <PageHeader
          title={activeProjectId && validProject ? 'Resource Utilization & Capacity' : 'Cross-Project Resource Capacity'}
          description={
            (activeProjectId && validProject
              ? 'Per Proyek: ' + validProject.name + ' - Resource Utilization & Capacity - '
              : 'Cross-Project Aggregate - ' + projects.length + ' proyek - deteksi over-allocation - '
            ) + (data?.period_label || '')
          }
          icon={Users}
        />
      </div>

      {/* Project Filter Dropdown */}
      <div className="rounded-lg border bg-card p-3">
        <ResourceProjectFilter
          projects={projects.map((p) => ({ id: p.id, name: p.name, code: p.code || '-' }))}
          currentProjectId={activeProjectId}
        />
      </div>

      {/* Banner Mode Isolasi Proyek */}
      {activeProjectId && validProject && (
        <div className="rounded-lg border border-blue-300 bg-blue-50 p-3 text-xs">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <div>
              <p className="font-medium text-blue-900">
                Mode Per Proyek: {validProject.name} [{validProject.code || '-'}]
              </p>
              <p className="mt-0.5 text-blue-800">
                Tampilan <strong>resource utilization &amp; capacity lokal</strong> â€” hanya proyek ini.
                Berguna untuk PM menjadwalkan kapan alat berat/tim disewa atau dipulangkan.
                Untuk deteksi benturan lintas-portofolio, pilih <strong>&quot;Semua Proyek (Cross-Project Aggregate)&quot;</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 text-xs">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-bold text-amber-900">PORTFOLIO VIEW - NOT AN OFFICIAL IPMR</p>
            <p className="mt-1 text-amber-800">
              {activeProjectId
                ? 'Tampilan resource lokal untuk 1 proyek. Untuk audit per kontrak, gunakan Resource Sheet / Resource Graph.'
                : 'Halaman ini menggabungkan resource dari semua proyek untuk deteksi benturan jadwal SDM/alat. Untuk analisa per kontrak, gunakan halaman Resource Sheet atau Resource Graph per proyek.'}
            </p>
          </div>
        </div>
      </div>

      {!data || data.families.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Belum ada resource ter-assign</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {activeProjectId
              ? 'Proyek ini belum punya assignment resource. Isi task + AHSP explosion dulu.'
              : 'Resource akan muncul setelah task punya assignment (AHSP explosion atau manual).'}
          </p>
        </div>
      ) : (
        <>
          {/* Category summary */}
          <div className="grid gap-3 md:grid-cols-4">
            <CatStat label="Upah" count={data.by_category.upah.family_count} units={data.by_category.upah.total_units} cost={data.by_category.upah.total_cost} color="text-blue-700" />
            <CatStat label="Bahan" count={data.by_category.bahan.family_count} units={data.by_category.bahan.total_units} cost={data.by_category.bahan.total_cost} color="text-amber-700" />
            <CatStat label="Alat" count={data.by_category.alat.family_count} units={data.by_category.alat.total_units} cost={data.by_category.alat.total_cost} color="text-emerald-700" />
            <CatStat label="Lain-lain" count={data.by_category.other.family_count} units={data.by_category.other.total_units} cost={data.by_category.other.total_cost} color="text-slate-700" />
          </div>

          {/* Overallocation alert */}
          {hasAlerts ? (
            <div className="rounded-lg border-2 border-red-300 bg-red-50 p-4">
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                <h3 className="text-sm font-bold text-red-900">
                  RESOURCE OVER-ALLOCATED - {data.overallocation_summary.families_affected} family, {data.overallocation_summary.total_alerts} bulan
                </h3>
                <span className="ml-auto text-[10px] text-red-700">
                  Worst: {data.overallocation_summary.worst_utilization_pct.toFixed(1)}%
                </span>
              </div>
              <p className="mb-3 text-xs text-red-800">
                Terdeteksi {data.overallocation_summary.total_alerts} bulan dengan utilization &gt; 100%.
                Family terparah: <strong>{data.overallocation_summary.worst_family_name}</strong>.
              </p>

              <div className="space-y-2">
                {data.overallocation_alerts.slice(0, 8).map((a, i) => (
                  <div key={a.family_key + '-' + a.month_key + '-' + i} className="rounded border border-red-200 bg-white p-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        {a.utilization_pct.toFixed(1)}%
                      </span>
                      <span className="font-medium">{a.family_name}</span>
                      <span className="text-[10px] text-muted-foreground">{a.month_label}</span>
                      <span className="ml-auto font-mono text-[10px]">
                        {fmtNum(a.allocated_units)} / {fmtNum(a.capacity_units)} {a.category === 'upah' ? 'OH' : ''}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[10px]">
                      {a.project_breakdown.slice(0, 4).map((p, j) => (
                        <span key={j} className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5">
                          <span className="font-medium">{p.project_name.slice(0, 30)}</span>
                          <span className="text-muted-foreground">{p.pct.toFixed(0)}%</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                {data.overallocation_alerts.length > 8 && (
                  <p className="text-center text-[10px] text-red-700">
                    +{data.overallocation_alerts.length - 8} alert lainnya
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-medium text-emerald-900">Tidak ada over-allocation terdeteksi</p>
                  <p className="mt-0.5 text-emerald-800">
                    Semua resource family berada di bawah kapasitas (&le; 100%). Kapasitas SDM &amp; alat aman.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Stacked chart */}
          <div className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-semibold">Resource Utilization vs Capacity (Top 3)</h3>
              <span className="ml-auto text-[10px] text-muted-foreground">
                Stacked bar per proyek - garis merah = capacity
              </span>
            </div>
            <ResourceOverAllocationChart data={data} />
          </div>

          {/* Top overlap warning - HANYA tampil kalau cross-project mode */}
          {!activeProjectId && data.top_overlap.length > 0 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4">
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-blue-900">
                  Resource Dipakai di Multi-Proyek ({data.top_overlap.length})
                </h3>
                <span className="ml-auto text-[10px] text-blue-700">Potensi benturan jadwal</span>
              </div>
              <div className="space-y-1.5">
                {data.top_overlap.map((f) => (
                  <div key={f.family_key} className="flex flex-wrap items-center gap-3 rounded border border-blue-200 bg-white p-2 text-xs">
                    <span className={'inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold ' + catBadge(f.category)}>
                      {f.category.toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{f.family_name}</span>
                    <span className="shrink-0 font-mono text-[11px]">
                      <strong>{fmtNum(f.total_units)}</strong> unit
                    </span>
                    <span className="shrink-0 inline-flex items-center rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                      {f.project_count} proyek
                    </span>
                    {f.is_overallocated && (
                      <span className="shrink-0 inline-flex items-center rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                        OVER {f.max_utilization_pct.toFixed(0)}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full table */}
          <div className="overflow-hidden rounded-lg border bg-white">
            <div className="border-b bg-gray-50 px-4 py-2">
              <h3 className="text-sm font-semibold">
                {activeProjectId ? 'Resource Family - Proyek Ini' : 'Resource Family Konsolidasi'}
              </h3>
              <p className="text-[10px] text-muted-foreground">
                {data.families.length} family - group by kategori + nama resource
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-gray-50 text-[10px] uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Resource</th>
                    <th className="w-20 px-2 py-2 text-center font-semibold">Kategori</th>
                    <th className="w-24 px-2 py-2 text-right font-semibold">Unit Total</th>
                    <th className="w-24 px-2 py-2 text-right font-semibold">Capacity</th>
                    <th className="w-20 px-2 py-2 text-right font-semibold">Utilisasi</th>
                    <th className="w-20 px-2 py-2 text-right font-semibold">Proyek</th>
                    <th className="w-28 px-2 py-2 text-right font-semibold">Biaya Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.families.map((f) => (
                    <tr
                      key={f.family_key}
                      className={'border-b last:border-0 ' + (f.is_overallocated ? 'bg-red-50/40 ' : 'hover:bg-slate-50')}
                    >
                      <td className="px-3 py-2">
                        <div className="font-medium flex items-center gap-2">
                          {f.family_name}
                          {f.is_overallocated && (
                            <span className="inline-flex items-center rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold text-red-700">
                              OVER
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {f.assignment_count} assignment - {f.unit || 'unit'}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <span className={'inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold ' + catBadge(f.category)}>
                          {f.category}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{fmtNum(f.total_units)}</td>
                      <td className="px-2 py-2 text-right font-mono text-muted-foreground">{fmtNum(f.capacity_units)}</td>
                      <td className={'px-2 py-2 text-right font-mono font-semibold ' + (f.max_utilization_pct > 100 ? 'text-red-600' : f.max_utilization_pct > 70 ? 'text-amber-600' : 'text-emerald-600')}>
                        {f.max_utilization_pct > 0 ? f.max_utilization_pct.toFixed(1) + '%' : '--'}
                      </td>
                      <td className={'px-2 py-2 text-right font-mono ' + (f.project_count >= 2 ? 'font-bold text-blue-600' : '')}>
                        {f.project_count}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{fmtRp(f.total_cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium text-foreground">
                  {activeProjectId ? 'Cara baca (Mode Per Proyek)' : 'Cara baca (Mode Cross-Project)'}
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {activeProjectId ? (
                    <>
                      <li>Tampilan ini untuk <strong>PM menjadwalkan resource lokal proyek</strong>.</li>
                      <li><strong>Utilisasi</strong> = (units / capacity) x 100%. Kalau &gt; 100% = over-allocated.</li>
                      <li>Berguna untuk cek kapan alat berat / tim harus disewa atau dipulangkan.</li>
                      <li>Untuk melihat benturan lintas-proyek, switch dropdown ke &quot;Semua Proyek (Cross-Project Aggregate)&quot;.</li>
                    </>
                  ) : (
                    <>
                      <li>Resource digabung berdasarkan <strong>kategori + nama</strong> (case-insensitive) untuk deteksi benturan antar proyek.</li>
                      <li><strong>Capacity</strong> = sum <code>max_units</code> dari semua resource dengan nama sama.</li>
                      <li><strong>Utilisasi</strong> = (units teralokasi / capacity) x 100%. &gt; 100% = OVER-ALLOCATED.</li>
                      <li>Perhatian khusus: <strong>Sub-kontraktor utama / alat berat kritis</strong> yang dipakai 2+ proyek pada bulan yang sama.</li>
                    </>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function CatStat({ label, count, units, cost, color }: { label: string; count: number; units: number; cost: number; color?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={'mt-1 text-base font-bold ' + (color || '')}>{count} family</p>
      <p className="mt-0.5 text-[10px] text-muted-foreground">
        {Math.round(units).toLocaleString('id-ID')} unit - Rp {Math.round(cost).toLocaleString('id-ID')}
      </p>
    </div>
  );
}

function catBadge(cat: string): string {
  const c = (cat || '').toLowerCase();
  if (c === 'upah') return 'bg-blue-100 text-blue-800';
  if (c === 'bahan') return 'bg-amber-100 text-amber-800';
  if (c === 'alat') return 'bg-emerald-100 text-emerald-800';
  return 'bg-slate-100 text-slate-700';
}
