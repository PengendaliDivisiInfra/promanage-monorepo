'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { getResourceWorkload } from '@/lib/resources/workload';

export async function getResourceWorkloadAction(projectId: string) {
  try {
    const supabase = createAdminClient();
    const session = await auth();
 const user = session?.user as any;
    if (!user) return { ok: false, error: 'Not authenticated' };

    const access = await assertProjectAccess(user.id, projectId, 'viewer');
    if (!access.ok) return { ok: false, error: access.error };

    const data = await getResourceWorkload(projectId);
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}