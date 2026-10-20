'use server';

import { createClient } from '@/lib/supabase/server';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { getResourceWorkload } from '@/lib/resources/workload';

export async function getResourceWorkloadAction(projectId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'viewer');
    if (!access.ok) return { ok: false, error: access.error };

    const data = await getResourceWorkload(projectId);
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}