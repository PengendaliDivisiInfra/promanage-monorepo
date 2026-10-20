'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { ProjectMember } from '@/lib/invites/queries';

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-amber-100 text-amber-900',
  member: 'bg-blue-100 text-blue-900',
  viewer: 'bg-gray-100 text-gray-900',
};

export function MemberList({ members }: { projectId: string; members: ProjectMember[] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <h2 className="mb-4 text-sm font-semibold">Anggota ({members.length})</h2>
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada anggota.</p>
        ) : (
          <div className="space-y-2">
            {members.map((m) => {
              const display = m.profile?.full_name || m.profile?.email || '?';
              return (
                <div key={m.id} className="flex items-center justify-between rounded border p-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={m.profile?.avatar_url || undefined} />
                      <AvatarFallback>{display[0].toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">{display}</p>
                      <p className="text-xs text-muted-foreground">{m.profile?.email}</p>
                    </div>
                  </div>
                  <Badge className={ROLE_COLORS[m.role] || ''}>{m.role}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
