'use client';

import dynamicImport from 'next/dynamic';
import { PageLayout } from '@/components/shared/page-layout';
import { Button } from '@/components/ui/button';
import { Plus, UploadCloud } from 'lucide-react';

const AHSPTabsSwitcher = dynamicImport(
  () => import('@/components/ahsp/AHSPTabsSwitcher').then((mod) => mod.AHSPTabsSwitcher),
  { ssr: false, loading: () => <div className="p-8 text-center text-muted-foreground animate-pulse">Memuat daftar AHSP...</div> }
);

const AHSPImportDialog = dynamicImport(
  () => import('@/components/ahsp/AHSPImportDialog').then((mod) => mod.AHSPImportDialog),
  { ssr: false }
);

const BulkAddAHSPDialog = dynamicImport(
  () => import('@/components/ahsp/BulkAddAHSPDialog').then((mod) => mod.BulkAddAHSPDialog),
  { ssr: false }
);

const AHSPFormDialog = dynamicImport(
  () => import('@/components/ahsp/AHSPFormDialog').then((mod) => mod.AHSPFormDialog),
  { ssr: false }
);

export function CalculatorClient({
  masterList,
  workingList,
  hsdList,
  projects,
  kategoriList,
  defaultProjectId,
}: {
  masterList: any[];
  workingList: any[];
  hsdList: any[];
  projects: any[];
  kategoriList: any[];
  defaultProjectId: string | null;
}) {
  return (
    <PageLayout
      title="AHSP"
      description="Analisa Harga Satuan Pekerjaan sesuai SE DJBK No. 47/SE/Dk/2026"
      actions={
        <div className="flex flex-wrap gap-2">
          <AHSPFormDialog
            mode="working"
            projects={projects as any}
            hsdList={hsdList}
            kategoriList={kategoriList as any}
            defaultProjectId={defaultProjectId || ''}
          />
          <BulkAddAHSPDialog projectId={defaultProjectId || ''} />
          <AHSPImportDialog mode="working" projectId={defaultProjectId || undefined} />
        </div>
      }
    >
      <AHSPTabsSwitcher
        key={defaultProjectId || 'default'}
        masterList={masterList}
        workingList={workingList}
        hsdList={hsdList}
        projects={projects}
        defaultProjectId={defaultProjectId}
      />
    </PageLayout>
  );
}