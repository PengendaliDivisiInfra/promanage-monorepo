'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FolderKanban, Lock, ArrowRight, Clock } from 'lucide-react';
import type { VisibleProject } from '@/lib/projects/queries';
import type { ProjectDashboardStats } from '@/app/actions/dashboard';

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
      <Card className="border-border/60 shadow-sm">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <FolderKanban className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold text-foreground">Belum Ada Proyek</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {viewerRole === 'member'
              ? 'Buat proyek pertama Anda untuk memulai.'
              : 'Belum ada user yang membuat proyek.'}
          </p>
          {viewerRole === 'member' && (
            <Link href="/settings/projects/new" className="mt-4">
              <Button size="sm">Buat Proyek Pertama</Button>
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
          <Card key={p.id} className="border-border/60 shadow-sm hover:shadow-md transition-shadow bg-card">
            <CardHeader className="pb-3 border-b border-border/40 bg-muted/10">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0 pr-2">
                  <CardTitle className="text-sm font-bold tracking-tight text-foreground truncate">{p.name}</CardTitle>
                  {p.code && <p className="text-[11px] text-muted-foreground mt-1 font-mono">{p.code}</p>}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  {isOwner && viewerRole === 'member' && (
                    <Badge variant="secondary" className="text-[9px] uppercase tracking-wider">Milik saya</Badge>
                  )}
                  {showReadOnly && (
                    <Badge variant="outline" className="text-[9px] uppercase tracking-wider gap-1">
                      <Lock className="h-2.5 w-2.5" /> Read-only
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-[11px] text-muted-foreground line-clamp-2 min-h-[2rem] mb-3">
                {p.description || 'Tidak ada deskripsi'}
              </p>
              
              {/* Progress bar */}
              {stats[p.id] && (
                <div className="mb-4">
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <span className="text-muted-foreground font-medium uppercase tracking-wider">Progres</span>
                    <span className="font-mono font-bold text-foreground tabular-nums">{stats[p.id].progress_pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: stats[p.id].progress_pct + '%' }}
                    />
                  </div>
                </div>
              )}

              {/* Metadata + Avatar */}
              {stats[p.id] && (
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-medium">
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
                          className="h-6 w-6 rounded-full bg-primary/10 text-primary border-2 border-card flex items-center justify-center text-[9px] font-bold"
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

              <div className="flex items-center justify-between pt-3 border-t border-border/40">
                <Badge variant={p.status === 'active' ? 'default' : 'secondary'} className="text-[9px] uppercase tracking-wider">
                  {p.status || 'active'}
                </Badge>
                <Link href={`/settings/projects/${p.id}`}>
                  <Button variant="ghost" size="sm" className="h-7 text-[11px] gap-1 hover:bg-primary/10 hover:text-primary">
                    Buka Proyek <ArrowRight className="h-3 w-3" />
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