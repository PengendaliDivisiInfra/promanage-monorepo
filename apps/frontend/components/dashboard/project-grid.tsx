'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FolderKanban, Lock, ArrowRight } from 'lucide-react';
import type { VisibleProject } from '@/lib/projects/queries';
import type { ProjectDashboardStats } from '@/app/actions/dashboard';
import { Clock } from 'lucide-react';

export function ProjectGrid({
  projects, viewerRole, currentUserId, stats = {},
}: {
  projects: VisibleProject[];
  viewerRole: 'owner' | 'admin' | 'member';
  currentUserId: string;
  stats?: Record<string, ProjectDashboardStats>;
}) {
  if (projects.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <FolderKanban className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold">Belum Ada Proyek</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {viewerRole === 'member'
              ? 'Buat proyek pertama Anda untuk memulai.'
              : 'Belum ada user yang membuat proyek.'}
          </p>
          {viewerRole === 'member' && (
            <Link href="/settings/projects/new" className="mt-4">
              <Button>Buat Proyek Pertama</Button>
            </Link>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {projects.map((p) => {
        const isOwner = p.created_by === currentUserId;
        const showReadOnly = viewerRole === 'admin' && !isOwner;
        return (
          <Card key={p.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base truncate">{p.name}</CardTitle>
                  {p.code && <p className="text-xs text-muted-foreground mt-1">{p.code}</p>}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  {isOwner && viewerRole === 'member' && (
                    <Badge variant="secondary" className="text-xs">Milik saya</Badge>
                  )}
                  {showReadOnly && (
                    <Badge variant="outline" className="text-xs gap-1">
                      <Lock className="h-3 w-3" /> Read-only
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                {p.description || 'Tidak ada deskripsi'}
              </p>
              {/* Progress bar */}
              {stats[p.id] && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Progres</span>
                    <span className="font-medium tabular-nums">{stats[p.id].progress_pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: stats[p.id].progress_pct + '%' }}
                    />
                  </div>
                </div>
              )}

              {/* Metadata + Avatar */}
              {stats[p.id] && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="tabular-nums">{stats[p.id].task_count} task</span>
                    {stats[p.id].deadline && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(stats[p.id].deadline!).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                      </span>
                    )}
                  </div>
                  {(stats[p.id]?.members || []).length > 0 && (
                    <div className="flex -space-x-1.5">
                      {(stats[p.id]?.members || []).slice(0, 3).map((m: any, i: number) => (
                        <div
                          key={i}
                          className="h-6 w-6 rounded-full bg-primary/15 text-primary border-2 border-card flex items-center justify-center text-[9px] font-semibold"
                          title={m}
                        >
                          {m}
                        </div>
                      ))}
                      {(stats[p.id]?.members || []).length > 3 && (
                        <div className="h-6 w-6 rounded-full bg-muted text-muted-foreground border-2 border-card flex items-center justify-center text-[9px] font-medium">
                          +{(stats[p.id]?.members || []).length - 3}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between">
                <Badge variant={p.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                  {p.status || 'active'}
                </Badge>
                <Link href={`/settings/projects/${p.id}`}>
                  <Button variant="ghost" size="sm" className="gap-1">
                    Buka <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

