'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProjectGrid } from '@/components/dashboard/project-grid';
import { AchievementBar } from '@/components/dashboard/AchievementBar';
import { CompactGantt } from '@/components/dashboard/CompactGantt';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { PageLayout } from '@/components/shared/page-layout';
import { FolderKanban, CheckSquare, AlertTriangle, DollarSign, Plus, Info, Loader2 } from 'lucide-react';
import { useRealtimeTable } from '@/hooks/use-realtime';

const HealthDonut = dynamic(() => import('@/components/dashboard/HealthDonut').then(mod => mod.HealthDonut), { ssr: false });
const EvmTrendChart = dynamic(() => import('@/components/dashboard/EvmTrendChart').then(mod => mod.EvmTrendChart), { 
  ssr: false,
  loading: () => <div className="h-44 w-full animate-pulse bg-muted/50 rounded-md" />
});

interface Props {
  projectId?: string | null;
}

export function DashboardClient({ projectId }: Props) {
  useRealtimeTable('tasks', projectId ? `project_id=eq.${projectId}` : undefined);
  useRealtimeTable('evm_snapshots', projectId ? `project_id=eq.${projectId}` : undefined);

  const [viewMode, setViewMode] = useState<'portfolio' | 'project'>(
    projectId ? 'project' : 'portfolio'
  );
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (projectId) setViewMode('project');
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    const isProjectMode = viewMode === 'project';

    if (isProjectMode && !projectId) {
      setData({
        user: { email: 'Admin', id: '1' }, role: 'super_admin',
        metrics: { totalProjects: 0, totalTasks: 0, criticalTasks: 0, totalCost: 0 },
        health: { not_started: 0, on_track: 0, behind: 0, critical: 0 },
        stats: {}, totalRab: 0, totalRap: 0, totalLap: 0,
        topTasks: [], activity: [],
        evmTrend: { labels: [], spi: [], cpi: [], current_spi: null, current_cpi: null, spi_valid: false, spi_reason: 'no_project', cpi_valid: false, cpi_reason: 'no_project', ac_ratio: 0, pv_ratio: 0, data_quality: 'incomplete', is_estimated: false, source: 'snapshots', contradiction: null },
        projects: []
      });
      setLoading(false);
      return;
    }

    const url = isProjectMode ? `/api/dashboard?projectId=${projectId}` : '/api/dashboard';

    fetch(url, { cache: 'no-store' })
      .then((res) => res.json())
      .then((resData) => {
        setData(resData);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load dashboard:', err);
        setLoading(false);
      });
  }, [projectId, viewMode]);

  if (loading) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span>Memuat data dashboard...</span>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="p-6 text-center text-destructive">
        Gagal memuat data dashboard. Silakan muat ulang halaman.
      </div>
    );
  }

  const {
    user, metrics, health, stats, totalRab, totalRap, totalLap,
    topTasks, activity, evmTrend, projects, role
  } = data;

  const varRapRab = (totalRab || 0) > 0 ? (((totalRap || 0) - (totalRab || 0)) / (totalRab || 0)) * 100 : 0;
  const varLapRap = (totalRap || 0) > 0 ? (((totalLap || 0) - (totalRap || 0)) / (totalRap || 0)) * 100 : 0;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val || 0);

  const activeProjectName = projects?.[0]?.name || 'Proyek Terpilih';

  return (
    <PageLayout
      title="Dashboard"
      description={`Selamat datang kembali, ${user?.email || 'Admin'}`}
      actions={
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-md border border-border bg-muted/30 backdrop-blur-sm p-1">
            <button
              onClick={() => setViewMode('portfolio')}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-all ${
                viewMode === 'portfolio' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              Semua Proyek
            </button>
            <button
              onClick={() => setViewMode('project')}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-all ${
                viewMode === 'project' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              Proyek Aktif
            </button>
          </div>
          <Link href="/settings/projects/new">
            <Button size="sm" className="gap-1">
              <Plus className="h-4 w-4" /> Proyek Baru
            </Button>
          </Link>
        </div>
      }
    >
      {/* Info Banner (Glass) */}
      <div className="rounded-lg border border-blue-500/20 bg-blue-500/10 p-3 text-xs mb-6 backdrop-blur-md">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <div>
            {viewMode === 'portfolio' ? (
              <>
                <p className="font-medium text-blue-900 dark:text-blue-300">Portfolio View - konsolidasi multi-proyek</p>
                <p className="mt-0.5 text-blue-800 dark:text-blue-400">
                  Anda sedang melihat agregat <strong>{projects?.length || 0} proyek</strong>.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-blue-900 dark:text-blue-300">Project View - Data Spesifik</p>
                <p className="mt-0.5 text-blue-800 dark:text-blue-400">
                  Anda sedang melihat data untuk proyek: <strong>{activeProjectName}</strong>.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards (GLASSMORPHISM) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card className="pm-glass-card pm-kpi-card border-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Total Proyek</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{metrics?.totalProjects || 0}</div>
            <p className="text-[11px] text-muted-foreground">Proyek aktif</p>
          </CardContent>
        </Card>
        <Card className="pm-glass-card pm-kpi-card border-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Total Task</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{metrics?.totalTasks || 0}</div>
            <p className="text-[11px] text-muted-foreground">Task terdaftar</p>
          </CardContent>
        </Card>
        <Card className="pm-glass-card pm-kpi-card border-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Task Kritis</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums text-destructive">{metrics?.criticalTasks || 0}</div>
            <p className="text-[11px] text-muted-foreground">Memerlukan perhatian</p>
          </CardContent>
        </Card>
        <Card className="pm-glass-card pm-kpi-card border-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Total Biaya</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{formatCurrency(metrics?.totalCost)}</div>
            <p className="text-[11px] text-muted-foreground">Rencana anggaran</p>
          </CardContent>
        </Card>
      </div>

      {/* Middle Row Charts (GLASSMORPHISM) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 mb-6">
        <Card className="pm-glass-card border-none">
          <CardHeader className="pb-3 border-b border-border/40 bg-muted/10 backdrop-blur-sm">
            <CardTitle className="text-sm font-semibold tracking-tight">Kesehatan Proyek</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <HealthDonut
              notStarted={health?.not_started || 0}
              onTrack={health?.on_track || 0}
              behind={health?.behind || 0}
              critical={health?.critical || 0}
            />
          </CardContent>
        </Card>
        <Card className="pm-glass-card border-none">
          <CardHeader className="pb-3 border-b border-border/40 bg-muted/10 backdrop-blur-sm">
            <CardTitle className="text-sm font-semibold tracking-tight">Pencapaian Anggaran</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <AchievementBar rab={totalRab || 0} rap={totalRap || 0} lap={totalLap || 0} />
          </CardContent>
        </Card>
        <Card className="pm-glass-card border-none">
          <CardHeader className="pb-3 border-b border-border/40 bg-muted/10 backdrop-blur-sm">
            <CardTitle className="text-sm font-semibold tracking-tight">Tren EVM (SPI / CPI)</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <EvmTrendChart data={evmTrend || { labels: ["Jan"], datasets: [{ label: "SPI", data: [1] }] }} />
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row Timeline & Activity (GLASSMORPHISM) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 mb-6">
        <Card className="pm-glass-card border-none">
          <CardHeader className="pb-3 border-b border-border/40 bg-muted/10 backdrop-blur-sm">
            <CardTitle className="text-sm font-semibold tracking-tight">Timeline Proyek (8 Task Teratas)</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <CompactGantt tasks={topTasks || []} />
          </CardContent>
        </Card>
        <Card className="pm-glass-card border-none">
          <CardHeader className="pb-3 border-b border-border/40 bg-muted/10 backdrop-blur-sm">
            <CardTitle className="text-sm font-semibold tracking-tight">Aktivitas Terbaru</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ActivityFeed items={activity || []} />
          </CardContent>
        </Card>
      </div>

      {/* Financial Summary (GLASSMORPHISM) */}
      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3 mb-6">
        <div className="pm-glass-card rounded-xl border-l-4 border-l-blue-500 p-4">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">Total RAB (Rencana PUPR)</div>
          <div className="mt-1 text-2xl font-bold text-blue-700 dark:text-blue-400 tabular-nums">{formatCurrency(totalRab)}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">Harga katalog PUPR</div>
        </div>
        <div className="pm-glass-card rounded-xl border-l-4 border-l-amber-500 p-4">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">Total RAP (Rencana Pelaksanaan)</div>
          <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">{formatCurrency(totalRap)}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {varRapRab >= 0 ? '+' : ''}{varRapRab.toFixed(2)}% vs RAB
          </div>
        </div>
        <div className="pm-glass-card rounded-xl border-l-4 border-l-emerald-500 p-4">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground">Total Cost Lap (Realisasi)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatCurrency(totalLap)}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {varLapRap >= 0 ? '+' : ''}{varLapRap.toFixed(2)}% vs RAP
          </div>
        </div>
      </div>

      {/* Project Grid */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight">
            {viewMode === 'portfolio' ? 'Semua Proyek' : 'Proyek Terpilih'}
          </h2>
          <span className="text-xs text-muted-foreground">{projects?.length || 0} proyek</span>
        </div>
        <ProjectGrid
          projects={projects || []}
          viewerRole={role || 'member'}
          currentUserId={user?.id ?? ''}
          stats={stats || { projects: [], tasks: [], health: [], status: [], priority: [] }} 
        />
      </div>
    </PageLayout>
  );
}