export const revalidate = 60;
import { GitBranch } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import { createAdminClient } from '@/lib/supabase/admin';
import { NewBaselineClient } from './NewBaselineClient';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function NewBaselinePage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader title="Baseline Baru" description="Belum ada project aktif." />
      </div>
    );
  }

  // Cek slot terpakai
  const admin = createAdminClient();
  const { data: slots } = await (admin.from('baseline_slots') as any)
    .select('slot')
    .eq('project_id', project.id)
    .order('slot', { ascending: true });

  const usedSlots = (slots || []).map((s: any) => s.slot);
  const nextSlot = [1, 2, 3, 4, 5].find((n) => !usedSlots.includes(n)) || 5;

  return (
    <div className="p-6 space-y-6">
      <div>
        <Link
          href="/baseline"
          className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Baseline
        </Link>
        <PageHeader
          title="Simpan Baseline Baru"
          description={`Snapshot jadwal project ${project.name}`}
          icon={GitBranch}
        />
      </div>

      <NewBaselineClient
        projectId={project.id}
        projectName={project.name}
        usedSlots={usedSlots}
        defaultSlot={nextSlot}
      />
    </div>
  );
}
