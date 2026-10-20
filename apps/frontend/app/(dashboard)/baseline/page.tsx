export const revalidate = 60;
import { GitBranch, GitCompare, Plus, Trash2 } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/shared/page-header';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function BaselinePage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader title="Baseline" description="Belum ada project aktif." />
      </div>
    );
  }

  const admin = createAdminClient();
  const { data: slots } = await (admin.from('baseline_slots') as any)
    .select('id, slot, name, description, created_at, snapshot_data, is_active')
    .eq('project_id', project.id)
    .order('slot', { ascending: true });

  const slotsList = slots || [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <PageHeader
          title="Baseline"
          description={`Simpan & bandingkan snapshot jadwal: ${project.name}`}
          icon={GitBranch}
        />
        <div className="flex gap-2">
          <Link
            href="/baseline/compare"
            className="inline-flex items-center gap-1.5 px-3 py-2 border rounded-md text-sm hover:bg-gray-50"
          >
            <GitCompare className="h-4 w-4" />
            Bandingkan Baseline
          </Link>
        <Link
          href={`/baseline/new`}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Simpan Baseline Baru
        </Link>
        </div>
      </div>

      {slotsList.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed rounded-lg bg-white">
          <GitBranch className="h-12 w-12 mx-auto text-gray-400 mb-3" />
          <h3 className="font-semibold text-lg mb-1">Belum Ada Baseline</h3>
          <p className="text-sm text-gray-500 mb-4 max-w-md mx-auto">
            Snapshot jadwal akan tersimpan di sini. Berguna untuk membandingkan rencana vs aktual.
          </p>
          <Link
            href="/baseline/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
          >
            <Plus className="h-4 w-4" />
            Simpan Baseline Pertama
          </Link>
        </div>
      ) : (
        <div className="border rounded-md overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold w-16">Slot</th>
                  <th className="text-left px-3 py-2 font-semibold">Nama</th>
                  <th className="text-left px-3 py-2 font-semibold">Deskripsi</th>
                  <th className="text-right px-3 py-2 font-semibold w-24">Task Count</th>
                  <th className="text-left px-3 py-2 font-semibold w-32">Created</th>
                  <th className="text-right px-3 py-2 font-semibold w-24">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {slotsList.map((s: any) => {
                  const snap = s.snapshot_data || {};
                  return (
                    <tr key={s.id} className="border-b last:border-0 hover:bg-blue-50/40">
                      <td className="px-3 py-2 font-mono font-semibold text-blue-600">
                        #{s.slot}
                      </td>
                      <td className="px-3 py-2 font-medium">{s.name}</td>
                      <td className="px-3 py-2 text-gray-600">{s.description || '-'}</td>
                      <td className="px-3 py-2 text-right font-mono">{snap.task_count || 0}</td>
                      <td className="px-3 py-2 text-gray-600">
                        {s.created_at ? new Date(s.created_at).toLocaleDateString('id-ID') : '-'}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="text-[10px] text-gray-400">Detail via API</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

