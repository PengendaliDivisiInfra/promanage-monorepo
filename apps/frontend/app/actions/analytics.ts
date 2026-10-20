'use server';

import { createClient } from '@/lib/supabase/server';

export interface SCurveData {
  labels: string[];
  pv: number[];
  ev: number[];
  ac: number[];
}

export async function getSCurveData(projectId: string): Promise<SCurveData> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { labels: [], pv: [], ev: [], ac: [] };

  const { data, error } = await (supabase.rpc as any)('get_scurve_data_rpc', { p_project_id: projectId });
  if (error || !data) return { labels: [], pv: [], ev: [], ac: [] };
  return data as any;
}
