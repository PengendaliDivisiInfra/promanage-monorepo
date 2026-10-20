import { Suspense } from 'react';
import { DashboardShell } from './dashboard-shell';

export const dynamic = 'force-dynamic';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={
      <div className="flex h-screen w-full items-center justify-center bg-slate-950 text-white">
        Memuat Dashboard...
      </div>
    }>
      <DashboardShell>
        {children}
      </DashboardShell>
    </Suspense>
  );
}
