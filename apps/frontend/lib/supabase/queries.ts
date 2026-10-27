import { auth } from '@/auth';
import { createAdminClient } from './admin';

export async function getCurrentProfile() {
  const session = await auth();
  const user = session?.user as any;
  if (!user) return null;

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) {
    console.error('[getCurrentProfile]', error.message);
    return null;
  }
  return data;
}

export async function getCurrentOrganization() {
  const profile = await getCurrentProfile();
  if (!profile || !profile.org_id) return null;

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', profile.org_id)
    .single();

  if (error) {
    console.error('[getCurrentOrganization]', error.message);
    return null;
  }
  return data;
}
