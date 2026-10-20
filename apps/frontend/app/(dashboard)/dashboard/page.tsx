'use client';

import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

const DashboardClient = dynamic(
  () => import('@/components/dashboard/DashboardClient').then((mod) => mod.DashboardClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-96 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    ),
  }
);

export default function DashboardPage() {
  const [projectId, setProjectId] = useState<string | null>(null);

  // Membaca cookie 'pm_current_project' yang di-set oleh Project Switcher
  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )pm_current_project=([^;]*)/);
    setProjectId(match ? decodeURIComponent(match[1]) : null);
  }, []);

  return <DashboardClient projectId={projectId} />;
}