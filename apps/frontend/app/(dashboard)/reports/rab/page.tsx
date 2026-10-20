export const revalidate = 60;
import { redirect } from 'next/navigation';
import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import Link from 'next/link';
import { FolderKanban } from 'lucide-react';

// dynamic force-dynamic removed for ISR

export default async function RabIndexPage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6 space-y-6">
        <PageHeader
          title="RAB â€” Rencana Anggaran Biaya"
          description="Belum ada project aktif"
        />
        <div className="text-center py-12 border border-dashed rounded-md">
          <FolderKanban className="h-10 w-10 mx-auto mb-3 text-gray-400" />
          <p className="text-sm font-medium">Belum ada project</p>
          <Link href="/settings/projects/new" className="text-xs text-blue-600 mt-2 inline-block">
            Buat project baru
          </Link>
        </div>
      </div>
    );
  }

  redirect(`/reports/rab/${project.id}`);
}
