
import { getCurrentProject } from '@/lib/supabase/project';
import EVMClient from './EVMClient';

export const dynamic = 'force-static';
export const revalidate = 300;

export default async function EVMPage() {
  const project = await getCurrentProject();
  return <EVMClient key={project?.id || 'no-project'} projectId={project?.id || ''} />;
}
