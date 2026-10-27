export const revalidate = 60;
// dynamic force-dynamic removed for ISR

import Link from 'next/link';
import { cookies } from 'next/headers';
import { getVisibleProjects } from '@/lib/projects/queries';
import { getCurrentProject } from '@/lib/supabase/project';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, ArrowRight, ShieldCheck, Info } from 'lucide-react';

export default async function IpmrIndexPage() {
  const projects = await getVisibleProjects();
  const cookieStore = await cookies();
  const currentId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value;
  await getCurrentProject();

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6">
      <PageHeader
        title="IPMR Report Generator"
        description="Integrated Program Management Report -- standar NDIA / ANSI-EIA-748 / PMBOK"
      />

      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <p className="font-medium text-emerald-900">Format 1-5 Compliant (NDIA / ANSI-EIA-748)</p>
            <p className="mt-0.5 text-emerald-700">
              SPI/CPI guard (PMI early-stage rule + AC completeness). Watermark otomatis DRAFT / APPROVED / UNVERIFIED_COST_DATA.
              Hybrid baseline change log (auto-diff + SK/Adendum). Mandatory narrative enforcement. Snapshot freeze (immutable).
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            <p className="font-medium text-blue-900">Dokumen IPMR resmi = 1 proyek = 1 nomor kontrak</p>
            <p className="mt-0.5 text-blue-800">
              Setiap dokumen IPMR Format 1-5 mengikuti standar NDIA/ANSI-EIA-748 dan mengikat satu nomor kontrak proyek.
              Untuk kebutuhan audit atau pelaporan ke owner, pilih proyek di bawah dan unduh laporan per proyek.
              Laporan gabungan multi-proyek tidak diakui sebagai dokumen IPMR resmi -- itu adalah <em>Portfolio Performance Report</em>.
            </p>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Pilih Proyek untuk Dokumen IPMR Resmi</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const isCurrent = p.id === currentId;
            return (
              <Link key={p.id} href={'/reports/ipmr/' + p.id}>
                <Card className="transition hover:border-blue-400 hover:shadow-md">
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <FileText className="h-5 w-5 shrink-0 text-blue-600" />
                      {isCurrent && (
                        <Badge variant="outline" className="border-blue-300 bg-blue-50 text-[10px] text-blue-700">
                          Aktif
                        </Badge>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">[{p.code || '-'}]</p>
                    </div>
                    <div className="flex items-center justify-end pt-1 text-xs text-blue-600">
                      Buka laporan <ArrowRight className="ml-1 h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

