import { ReactNode } from 'react';
import { PageHeader } from './page-header';

interface PageLayoutProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function PageLayout({ title, description, actions, children }: PageLayoutProps) {
  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <PageHeader title={title} description={description} />
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      
      {/* Konten dibungkus panel kaca tipis agar menyatu dengan background */}
      <div className="relative rounded-2xl pm-glass-panel p-4 md:p-6 shadow-sm border border-border/30">
        {children}
      </div>
    </div>
  );
}