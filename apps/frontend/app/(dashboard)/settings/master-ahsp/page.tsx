export const revalidate = 60;
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Layers, Lock } from 'lucide-react';
import { AHSPImportDialog } from '@/components/ahsp/AHSPImportDialog';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function MasterAHSPPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('org_id, role').eq('id', user.id).single();
  if (!profile?.org_id) redirect('/onboarding');
  if (!['owner', 'admin'].includes(profile.role)) redirect('/dashboard');

  // Master AHSP sekarang global (org_id = NULL). Tidak filter org_id.
  const { data: masterAHSP } = await (admin.from('master_ahsp') as any)
    .select('id, ahsp_code, description, unit, sda_category, is_normative, estimated')
    .eq('is_master', true)
    .order('ahsp_code', { ascending: true });

  const list = (masterAHSP as any[]) || [];
  const normativeCount = list.filter((a) => a.is_normative).length;
  const estimatedCount = list.filter((a) => a.estimated).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <PageHeader
          title="Master AHSP"
          description="Analisa Harga Satuan Pekerjaan â€” SE DJBK No. 47/SE/Dk/2026 (read-only reference)"
          icon={Layers}
        />
        <div className="flex items-center gap-2 self-start">
          <AHSPImportDialog mode="master" />
          <Badge variant="secondary" className="gap-1.5">
            <Lock className="h-3 w-3" /> Master Reference
          </Badge>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card-clean p-3">
          <div className="metric-label">Total AHSP</div>
          <div className="metric-lg text-2xl mt-1">{list.length}</div>
        </div>
        <div className="card-clean p-3">
          <div className="metric-label">Normatif</div>
          <div className="metric-lg text-2xl mt-1 text-emerald-700">{normativeCount}</div>
        </div>
        <div className="card-clean p-3">
          <div className="metric-label">Estimated</div>
          <div className="metric-lg text-2xl mt-1 text-amber-700">{estimatedCount}</div>
        </div>
        <div className="card-clean p-3">
          <div className="metric-label">Kategori</div>
          <div className="metric-lg text-2xl mt-1">
            {new Set(list.map((a) => a.sda_category).filter(Boolean)).size}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="card-accent card-accent-blue p-3 text-xs">
        <div className="font-medium">Master tidak bisa di-edit langsung</div>
        <div className="text-muted-foreground mt-0.5">
          Untuk custom/modifikasi, gunakan tombol <b>Duplikat</b> di halaman AHSP Proyek â†’ akan membuat Working Copy per-proyek.
        </div>
      </div>

      {/* List */}
      <div className="rounded-lg border bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-clean">
            <thead>
              <tr>
                <th className="w-32">Kode</th>
                <th>Deskripsi</th>
                <th className="w-20">Satuan</th>
                <th className="w-32">Kategori SDA</th>
                <th className="w-24 text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-muted-foreground">
                    Belum ada Master AHSP. Import via halaman AHSP Proyek.
                  </td>
                </tr>
              ) : (
                list.map((a: any) => (
                  <tr key={a.id}>
                    <td className="font-mono text-xs text-blue-700 font-medium">{a.ahsp_code}</td>
                    <td className="text-sm">{a.description}</td>
                    <td className="text-xs text-muted-foreground">{a.unit || '-'}</td>
                    <td className="text-xs text-muted-foreground">{a.sda_category || '-'}</td>
                    <td className="text-center">
                      {a.is_normative ? (
                        <span className="badge-soft badge-soft-emerald">Normatif</span>
                      ) : (
                        <span className="badge-soft badge-soft-gray">Informatif</span>
                      )}
                      {a.estimated && (
                        <span className="badge-soft badge-soft-amber ml-1">Est.</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
