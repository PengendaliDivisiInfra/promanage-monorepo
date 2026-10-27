import { cookies } from 'next/headers';
import { DashboardClient } from '@/components/dashboard/DashboardClient';
import { CURRENT_PROJECT_COOKIE } from '@/lib/config/constants';

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const projectId = cookieStore.get(CURRENT_PROJECT_COOKIE)?.value || null;

  return <DashboardClient projectId={projectId} />;
}
