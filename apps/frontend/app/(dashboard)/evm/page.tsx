import { getCurrentProject } from '@/lib/supabase/project';
import dynamic from 'next/dynamic';

// DYNAMIC IMPORT untuk EVMClient
const EVMClient = dynamic(() => import('./EVMClient'), {
  ssr: false,
  loading: () => (
    <div className="p-6 text-sm text-muted-foreground animate-pulse">
      Memuat data EVM Dashboard...
    </div>
  ),
});

export const dynamic = 'force-static';
export const revalidate = 300;

export default async function EVMPage() {
  const project = await getCurrentProject();
  return <EVMClient key={project?.id || 'no-project'} projectId={project?.id || ''} />;
}