import { Suspense } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { AuditLogClient } from '@/components/audit/AuditLogClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Audit Log AHSP',
  description: 'Riwayat perubahan master AHSP',
};

export default function AuditAhspPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log AHSP"
        description="Riwayat perubahan master AHSP — create, update, delete"
      />
      <Suspense fallback={<div className="text-sm text-muted-foreground">Memuat...</div>}>
        <AuditLogClient />
      </Suspense>
    </div>
  );
}