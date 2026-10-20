import { cache } from 'react';
import { createAdminClient } from '@/lib/supabase/admin';

const DEFAULT_ORG_SLUG =
  process.env.DEFAULT_ORG_SLUG || 'pt-bangun-konstruksi-persada';

export const getDefaultOrgId = cache(async (): Promise<string | null> => {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from('organizations')
    .select('id')
    .eq('slug', DEFAULT_ORG_SLUG)
    .maybeSingle();

  if (error) {
    console.error('[getDefaultOrgId]', error.message);
    return null;
  }
  if (!data) {
    console.error('[getDefaultOrgId] Org not found for slug:', DEFAULT_ORG_SLUG);
    return null;
  }
  return data.id;
});
