'use client';

import dynamicImport from 'next/dynamic';

const AHSPTabsSwitcher = dynamicImport(
  () => import('@/components/ahsp/AHSPTabsSwitcher').then((mod) => mod.AHSPTabsSwitcher),
  { ssr: false, loading: () => <div className="p-8 text-center text-muted-foreground">Memuat daftar AHSP...</div> }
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
    <div className="container mx-auto py-6 px-4 space-y-6 max-w-7xl">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">AHSP</h1>
          <p className="text-sm text-muted-foreground">
            Analisa Harga Satuan Pekerjaan sesuai SE DJBK No. 47/SE/Dk/2026
          </p>
        </div>
        <div className="flex gap-2">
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
      </div>

      <AHSPTabsSwitcher
        key={defaultProjectId || 'default'}
        masterList={masterList}
        workingList={workingList}
        hsdList={hsdList}
        projects={projects}
        defaultProjectId={defaultProjectId}
      />
    </div>
  );
}