export const revalidate = 60;
import { getProjectById } from '@/app/actions/projects';
import { countTasksByProject } from '@/app/actions/project-delete';
import { listContracts } from '@/app/actions/contracts';
import { ProjectForm } from '@/components/settings/ProjectForm';
import { CompanyLogoUpload } from '@/components/settings/CompanyLogoUpload';
import { ProjectsDangerZone } from '@/components/settings/ProjectsDangerZone';
import ContractTab from '@/components/contracts/ContractTab';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChevronLeft, Calculator, Users } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) notFound();

  const taskCount = await countTasksByProject(project.id);
  const contractsRes = await listContracts(project.id);
  const initialContracts = contractsRes.ok ? contractsRes.data : [];

  return (
    <div className="container mx-auto py-6 px-4 max-w-4xl space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div>
          <Link href="/settings/projects" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2">
            <ChevronLeft className="h-3 w-3" /> Kembali ke Daftar Proyek
          </Link>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          <p className="text-sm text-muted-foreground font-mono">
            [{project.code}] - {project.status}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link href={`/settings/projects/${project.id}/resources`}>
            <Button variant="outline"><Users className="h-4 w-4 mr-1" /> Resources</Button>
          </Link>
          <Link href={`/calculator?project=${project.id}`}>
            <Button variant="outline"><Calculator className="h-4 w-4 mr-1" /> Buka di Calculator</Button>
          </Link>
        </div>
      </div>

      <Tabs defaultValue="umum" className="w-full">
        <TabsList>
          <TabsTrigger value="umum">Umum</TabsTrigger>
          <TabsTrigger value="contracts">Kontrak &amp; Adendum</TabsTrigger>
        </TabsList>

        <TabsContent value="umum" className="space-y-6 mt-4">
          <div className="bg-white border rounded-lg p-6">
            <ProjectForm mode="edit" projectId={project.id} initial={project} />
          </div>
          <CompanyLogoUpload
            projectId={project.id}
            currentLogoUrl={(project as any).company_logo_url ?? null}
          />
          <ProjectsDangerZone
            projectId={project.id}
            projectName={project.name}
            taskCount={taskCount}
          />
        </TabsContent>

        <TabsContent value="contracts" className="mt-4">
          <ContractTab projectId={project.id} initialContracts={initialContracts as any} />
        </TabsContent>
      </Tabs>
    </div>
  );
}