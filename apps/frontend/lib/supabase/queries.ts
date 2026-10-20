import { createClient } from './server';

/**
 * Get profile user yang login
 */
export async function getCurrentProfile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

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

/**
 * Get organization user
 */
export async function getCurrentOrganization() {
  const profile = await getCurrentProfile();
  if (!profile || !profile.org_id) return null;

  const supabase = await createClient();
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