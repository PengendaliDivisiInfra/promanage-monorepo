'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export interface SCurveData {
  labels: string[];
  pv: number[];
  ev: number[];
  ac: number[];
}

export async function getSCurveData(projectId: string): Promise<SCurveData> {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { labels: [], pv: [], ev: [], ac: [] };

  const { data, error } = await (supabase.rpc as any)('get_scurve_data_rpc', { p_project_id: projectId });
  if (error || !data) return { labels: [], pv: [], ev: [], ac: [] };
  return data as any;
}
