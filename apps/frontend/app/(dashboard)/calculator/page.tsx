export const dynamic = 'force-dynamic';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';
import { listMasterAHSP, listWorkingAHSP } from '@/app/actions/ahsp';
import { getCurrentProject } from '@/lib/supabase/project';
import { getKategoriSdaList } from '@/app/actions/kategori-sda';
import { CalculatorClient } from './CalculatorClient';

export default async function CalculatorPage() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const { data: profile } = await (admin.from('profiles') as any)
    .select('org_id, role').eq('id', user.id).single();
  if (!profile?.org_id) redirect('/onboarding');

  const currentProjectEarly = await getCurrentProject();
  
  const [masterList, workingList, hsdRes, projRes, kategoriList] = await Promise.all([
    listMasterAHSP(),
    listWorkingAHSP(currentProjectEarly?.id), // <-- PERBAIKAN: Kirim ID Proyek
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
    <CalculatorClient
      masterList={masterList}
      workingList={workingList}
      hsdList={hsdList}
      projects={projects}
      kategoriList={kategoriList as any[]}
      defaultProjectId={defaultProjectId}
    />
  );
}