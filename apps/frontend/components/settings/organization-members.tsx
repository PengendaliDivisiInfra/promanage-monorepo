'use client';

import { useTransition } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, User, UserX } from 'lucide-react';
import { toast } from 'sonner';
import type { OrgMember } from '@/lib/org/members';
import { promoteToAdmin, demoteToMember, removeUserFromOrg } from '@/lib/org/members-actions';

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-amber-100 text-amber-900',
  admin: 'bg-blue-100 text-blue-900',
  member: 'bg-gray-100 text-gray-900',
};

export function OrganizationMembers({
  members,
  currentUserId,
  canManage,
}: {
  members: OrgMember[];
  currentUserId: string;
  canManage: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  function handlePromote(id: string) {
    startTransition(async () => {
      const res = await promoteToAdmin(id);
      if (!res.ok) toast.error(res.error);
      else toast.success('User dipromosikan jadi admin');
    });
  }

  function handleDemote(id: string) {
    startTransition(async () => {
      const res = await demoteToMember(id);
      if (!res.ok) toast.error(res.error);
      else toast.success('User diturunkan jadi member');
    });
  }

  function handleRemove(id: string) {
    if (!confirm('Hapus user ini dari organisasi? Aksi tidak bisa dibatalkan.')) return;
    startTransition(async () => {
      const res = await removeUserFromOrg(id);
      if (!res.ok) toast.error(res.error);
      else toast.success('User dihapus dari organisasi');
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Anggota Organisasi ({members.length})</CardTitle>
        <CardDescription>Kelola anggota, role, dan akses mereka.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {members.map((m) => {
            const isSelf = m.id === currentUserId;
            const display = m.full_name || m.email || '?';
            const isOwner = m.role === 'owner';
            const canAct = canManage && !isSelf && !isOwner;

            return (
              <div key={m.id} className="flex items-center justify-between rounded border p-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={m.avatar_url || undefined} />
                    <AvatarFallback>{display[0]?.toUpperCase() || '?'}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium flex items-center gap-2">
                      {display}
                      {isSelf && <span className="text-xs text-muted-foreground">(Anda)</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={ROLE_COLORS[m.role] || ''}>
                    {isOwner ? <Shield className="h-3 w-3 mr-1" /> : null}
                    {m.role}
                  </Badge>
                  {canAct && m.role === 'member' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handlePromote(m.id)}
                    >
                      <Shield className="h-3 w-3 mr-1" /> Promote
                    </Button>
                  )}
                  {canAct && m.role === 'admin' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDemote(m.id)}
                    >
                      <User className="h-3 w-3 mr-1" /> Demote
                    </Button>
                  )}
                  {canAct && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleRemove(m.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <UserX className="h-3 w-3 mr-1" /> Hapus
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
