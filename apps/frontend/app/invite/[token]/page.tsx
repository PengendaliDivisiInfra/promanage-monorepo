export const revalidate = 60;
import { redirect } from 'next/navigation';
import { getInviteByToken } from '@/lib/invites/queries';
import { isInviteExpired } from '@/lib/invites/token';
import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { AcceptButton } from './accept-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await getInviteByToken(token);

  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;

  if (!user) {
    redirect('/login?returnTo=/invite/' + token);
  }

  if (!invite) return <InviteShell title="Undangan tidak ditemukan" />;
  if (invite.revoked_at) return <InviteShell title="Undangan sudah dicabut" />;
  if (invite.used_at) return <InviteShell title="Undangan sudah digunakan" />;
  if (isInviteExpired(invite.expires_at)) return <InviteShell title="Undangan sudah kadaluarsa" />;

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Undangan Bergabung</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">Anda diundang ke proyek:</p>
            <p className="mt-1 text-lg font-semibold">{invite.project?.name}</p>
            {invite.project?.code && (
              <p className="text-xs text-muted-foreground">{invite.project.code}</p>
            )}
          </div>
          <div className="rounded bg-muted p-3 text-sm">
            <p><strong>Role:</strong> {invite.role}</p>
            <p><strong>Berlaku sampai:</strong> {new Date(invite.expires_at).toLocaleString('id-ID')}</p>
          </div>
          <AcceptButton token={token} />
        </CardContent>
      </Card>
    </div>
  );
}

function InviteShell({ title }: { title: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-red-600">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Minta admin proyek untuk mengirim ulang undangan.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
