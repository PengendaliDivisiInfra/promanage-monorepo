'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

export interface ProfileFormData {
  full_name: string;
  avatar_url?: string;
}

export async function updateProfile(data: ProfileFormData) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;

  if (!user) {
    return { ok: false, error: 'Not authenticated' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: data.full_name,
      avatar_url: data.avatar_url || null,
    })
    .eq('id', user.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/settings/profile');
  return { ok: true };
}