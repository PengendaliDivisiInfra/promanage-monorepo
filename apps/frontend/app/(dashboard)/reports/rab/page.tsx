export const revalidate = 60;
import { redirect } from 'next/navigation';
import { getCurrentProject } from '@/lib/supabase/project';
import { PageLayout } from '@/components/shared/page-layout';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { FolderKanban } from 'lucide-react';

export default async function RabIndexPage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <PageLayout
        title="RAB — Rencana Anggaran Biaya"
        description="Belum ada project aktif"
      >
        <EmptyState
          icon={FolderKanban}
          title="Belum ada project"
          description="Silakan buat project baru terlebih dahulu untuk melihat Rencana Anggaran Biaya."
          action={
            <Link href="/settings/projects/new">
              <Button size="sm">Buat Project Baru</Button>
            </Link>
          }
        />
      </PageLayout>
    );
  }

  redirect(`/reports/rab/${project.id}`);
}