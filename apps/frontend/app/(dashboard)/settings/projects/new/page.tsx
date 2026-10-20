export const revalidate = 60;
import { ProjectForm } from '@/components/settings/ProjectForm';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function NewProjectPage() {
  return (
    <div className="container mx-auto py-6 px-4 max-w-3xl space-y-6">
      <div>
        <Link href="/settings/projects" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2">
          <ChevronLeft className="h-3 w-3" /> Kembali ke Daftar Proyek
        </Link>
        <h1 className="text-2xl font-bold">Proyek Baru</h1>
        <p className="text-sm text-muted-foreground">Isi detail proyek â€” bisa dilengkapi nanti</p>
      </div>
      <div className="bg-white border rounded-lg p-6">
        <ProjectForm mode="create" />
      </div>
    </div>
  );
}
