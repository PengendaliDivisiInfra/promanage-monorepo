export const revalidate = 60;
import { notFound } from 'next/navigation';
import { getProjectMembers, getProjectInvites } from '@/lib/invites/queries';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { InviteDialog } from '@/components/invites/invite-dialog';
import { MemberList } from '@/components/invites/member-list';
import { InviteList } from '@/components/invites/invite-list';

export default async function MembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = await params;

  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;

  const { data: project } = await supabase
    .from('projects')
    .select('id, name, code')
    .eq('id', projectId)
    .single();

  if (!project) notFound();

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user!.id)
    .single();

  const viewerRole = (profile?.role || 'member') as 'owner' | 'admin' | 'member';

  const [members, invites] = await Promise.all([
    getProjectMembers(projectId),
    getProjectInvites(projectId),
  ]);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Anggota Proyek</h1>
          <p className="text-sm text-muted-foreground">
            {project.name} {project.code ? '(' + project.code + ')' : ''}
          </p>
        </div>
        {viewerRole !== 'member' && <InviteDialog projectId={projectId} />}
      </div>

      <MemberList projectId={projectId} members={members} />
      <InviteList projectId={projectId} invites={invites} viewerRole={viewerRole} />
    </div>
  );
}
