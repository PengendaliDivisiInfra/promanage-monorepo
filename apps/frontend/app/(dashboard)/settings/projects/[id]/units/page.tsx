export const revalidate = 60;
import { getProjectById } from '@/app/actions/projects';
import { getConversions } from '@/app/actions/project-hsd';
import { ProjectDensityConfig } from '@/components/settings/ProjectDensityConfig';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Settings2 } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ProjectUnitsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [project, conversions] = await Promise.all([
    getProjectById(id),
    getConversions(id),
  ]);
  if (!project) notFound();

  return (
    <div className="container mx-auto py-6 px-4 space-y-6 max-w-5xl">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div>
          <Link
            href={`/settings/projects/${project.id}`}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2"
          >
            <ChevronLeft className="h-3 w-3" /> Kembali ke {project.name}
          </Link>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings2 className="h-6 w-6" /> Density & Konversi Satuan
          </h1>
          <p className="text-sm text-muted-foreground">
            Pengaturan konversi satuan untuk proyek <strong>{project.code}</strong> — {project.name}
          </p>
        </div>
      </div>

      <ProjectDensityConfig
        projectId={project.id}
        projectCode={project.code}
        initialData={(conversions as any) || []}
      />
    </div>
  );
}