export const revalidate = 60;
import Link from 'next/link';
import { listProjects } from '@/app/actions/projects';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, FolderKanban, Calendar, MapPin, Building2, ArrowRight } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage() {
  const projects = await listProjects();

  const statusColor: Record<string, string> = {
    active: 'bg-green-100 text-green-700',
    completed: 'bg-blue-100 text-blue-700',
    'on-hold': 'bg-yellow-100 text-yellow-700',
    cancelled: 'bg-red-100 text-red-700',
  };

  const fmtDate = (d: any) => d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
  const fmtRp = (n: any) => n ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n) : '-';

  return (
    <div className="container mx-auto py-6 px-4 space-y-6 max-w-6xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FolderKanban className="h-6 w-6" /> Manajemen Proyek
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola semua proyek â€” {projects.length} total
          </p>
        </div>
        <Link href="/settings/projects/new">
          <Button>
            <Plus className="h-4 w-4 mr-1" /> Proyek Baru
          </Button>
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed rounded-lg">
          <FolderKanban className="h-10 w-10 mx-auto text-gray-400 mb-3" />
          <p className="text-gray-500 mb-4">Belum ada proyek</p>
          <Link href="/settings/projects/new">
            <Button><Plus className="h-4 w-4 mr-1" /> Buat Proyek Pertama</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p: any) => (
            <Link
              key={p.id}
              href={`/settings/projects/${p.id}`}
              className="block bg-white border rounded-lg p-4 hover:shadow-md hover:border-blue-300 transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-semibold">
                      {p.code}
                    </span>
                    <Badge variant="secondary" className={statusColor[p.status] || ''}>
                      {p.status}
                    </Badge>
                  </div>
                  <h3 className="font-semibold truncate">{p.name}</h3>
                </div>
                <ArrowRight className="h-4 w-4 text-gray-400 shrink-0 mt-1" />
              </div>

              <div className="space-y-1.5 text-xs text-gray-600">
                {p.location && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{p.location}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3 w-3 shrink-0" />
                  {fmtDate(p.project_start)} â†’ {fmtDate(p.project_finish)}
                </div>
                {p.owner_name && (
                  <div className="flex items-center gap-1.5">
                    <Building2 className="h-3 w-3 shrink-0" /> <span className="truncate">{p.owner_name}</span>
                  </div>
                )}
                {p.contract_value && (
                  <div className="font-mono text-blue-700 font-semibold pt-1 border-t mt-2">
                    {fmtRp(p.contract_value)}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
