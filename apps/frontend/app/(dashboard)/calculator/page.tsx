export const revalidate = 60;

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';
import { listMasterAHSP, listWorkingAHSP } from '@/app/actions/ahsp';
import { getCurrentProject } from '@/lib/supabase/project';
import { getKategoriSdaList } from '@/app/actions/kategori-sda';

import { AHSPTabsSwitcher } from '@/components/ahsp/AHSPTabsSwitcher';
import { AHSPImportDialog } from '@/components/ahsp/AHSPImportDialog';
import { BulkAddAHSPDialog } from '@/components/ahsp/BulkAddAHSPDialog';
import { AHSPFormDialog } from '@/components/ahsp/AHSPFormDialog';

export default async function CalculatorPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('org_id, role').eq('id', user.id).single();
  if (!profile?.org_id) redirect('/onboarding');

  const currentProjectEarly = await getCurrentProject();
  
  const [masterList, workingList, hsdRes, projRes, kategoriList] = await Promise.all([
    listMasterAHSP(),
    listWorkingAHSP(),
    (admin.from('master_hsd') as any)
      .select('id, code, name, unit, base_price, actual_price, category, org_id, project_id, is_project_specific')
      .or(`org_id.is.null,org_id.eq.${profile.org_id}`)
      .or(`is_project_specific.is.null,is_project_specific.eq.false,project_id.is.null,project_id.eq.${currentProjectEarly?.id || 'NONE'}`)
      .order('category', { ascending: true })
      .order('code', { ascending: true }),
    (admin.from('projects') as any)
      .select('id, code, name')
      .eq('org_id', profile.org_id)
      .order('created_at', { ascending: false }),
    getKategoriSdaList(),
  ]);

  const hsdList = hsdRes.data || [];
  const projects = projRes.data || [];
  const currentProject = currentProjectEarly;
  const defaultProjectId = currentProject?.id || null;

  return (
    <div className="container mx-auto py-6 px-4 space-y-6 max-w-7xl">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">AHSP</h1>
          <p className="text-sm text-muted-foreground">
            Analisa Harga Satuan Pekerjaan sesuai SE DJBK No. 47/SE/Dk/2026
          </p>
        </div>
        <div className="flex gap-2">
          <AHSPFormDialog
            mode="working"
            projects={projects as any}
            hsdList={hsdList}
            kategoriList={kategoriList as any}
            defaultProjectId={currentProject?.id || ''}
          />
          <BulkAddAHSPDialog projectId={currentProject?.id || ''} />
          <AHSPImportDialog mode="working" projectId={currentProject?.id || undefined} />
        </div>
      </div>

      {/* Key ditambahkan di sini untuk mencegah Error #412 */}
      <AHSPTabsSwitcher
        key={defaultProjectId || 'default'}
        masterList={masterList}
        workingList={workingList}
        hsdList={hsdList}
        projects={projects}
        defaultProjectId={defaultProjectId}
      />
    </div>
  );
}
