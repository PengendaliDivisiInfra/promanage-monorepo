'use client';

import dynamic from 'next/dynamic';
import { DashboardProjectSync } from '@/components/dashboard/DashboardProjectSync';
import { Loader2 } from 'lucide-react';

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
  return <DashboardClient />;
}
