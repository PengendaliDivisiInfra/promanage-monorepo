import { cookies } from 'next/headers';
import { CURRENT_PROJECT_COOKIE } from '@/lib/supabase/project';
import EVMClient from './EVMClient';

export const dynamic = 'force-dynamic';

export default async function EVMPage() {
  const cookieStore = await cookies();
  const projectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value || '';

  // Cukup oper projectId. EVMClient akan mengambil data secara otomatis di browser.
  return <EVMClient projectId={projectId} />;
}