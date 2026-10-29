import { ReactNode } from 'react';
import { PageHeader } from './page-header';

interface PageLayoutProps {
  title: string;
  description?: string;
  actions?: ReactNode; // Tempat tombol "Tambah", "Export", dll
  children: ReactNode;
}

export function PageLayout({ title, description, actions, children }: PageLayoutProps) {
  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <PageHeader title={title} description={description} />
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}