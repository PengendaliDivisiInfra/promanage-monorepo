'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProjectGrid } from '@/components/dashboard/project-grid';
import { HealthDonut } from '@/components/dashboard/HealthDonut';
import { AchievementBar } from '@/components/dashboard/AchievementBar';
import { CompactGantt } from '@/components/dashboard/CompactGantt';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { EvmTrendChart } from '@/components/dashboard/EvmTrendChart';
import { FolderKanban, CheckSquare, AlertTriangle, DollarSign, Plus, Info, Loader2 } from 'lucide-react';
import { useRealtimeTable } from '@/hooks/use-realtime'; // <-- IMPORT REALTIME

interface Props {
  projectId?: string | null;
}

export function DashboardClient({ projectId }: Props) {
  // TAMBAHKAN BARIS INI UNTUK REALTIME
  useRealtimeTable('tasks', projectId ? `project_id=eq.${projectId}` : undefined);
  useRealtimeTable('evm_snapshots', projectId ? `project_id=eq.${projectId}` : undefined);

  const [viewMode, setViewMode] = useState<'portfolio' | 'project'>(
    projectId ? 'project' : 'portfolio'
  );
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (projectId) {
      setViewMode('project');
    }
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

    const url = isProjectMode 
      ? `/api/dashboard?projectId=${projectId}` 
      : '/api/dashboard';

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
      <div className="flex h-96 w-full items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span>Memuat data dashboard...</span>
      </div>
    );
  }

  if (!data || data.error) {
    return (
      <div className="p-6 text-center text-red-500">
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
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="mt-1 text-gray-500">Selamat datang kembali, {user?.email || 'Admin'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-md border bg-muted p-1">
            <button
              onClick={() => setViewMode('portfolio')}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-all ${
                viewMode === 'portfolio' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:bg-gray-200'
              }`}
            >
              Semua Proyek
            </button>
            <button
              onClick={() => setViewMode('project')}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-all ${
                viewMode === 'project' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:bg-gray-200'
              }`}
            >
              Proyek Aktif
            </button>
          </div>

          <Link href="/settings/projects/new">
            <Button className="gap-1"><Plus className="h-4 w-4" /> Proyek Baru</Button>
          </Link>
        </div>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            {viewMode === 'portfolio' ? (
              <>
                <p className="font-medium text-blue-900">Portfolio View - konsolidasi multi-proyek</p>
                <p className="mt-0.5 text-blue-800">
                  Anda sedang melihat agregat <strong>{projects?.length || 0} proyek</strong>.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-blue-900">Project View - Data Spesifik</p>
                <p className="mt-0.5 text-blue-800">
                  Anda sedang melihat data untuk proyek: <strong>{activeProjectName}</strong>.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="pm-kpi-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Proyek</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalProjects || 0}</div>
            <p className="text-xs text-muted-foreground">Proyek aktif</p>
          </CardContent>
        </Card>
        <Card className="pm-kpi-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Task</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalTasks || 0}</div>
            <p className="text-xs text-muted-foreground">Task terdaftar</p>
          </CardContent>
        </Card>
        <Card className="pm-kpi-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Task Kritis</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.criticalTasks || 0}</div>
            <p className="text-xs text-muted-foreground">Memerlukan perhatian</p>
          </CardContent>
        </Card>
        <Card className="pm-kpi-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Biaya</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(metrics?.totalCost)}</div>
            <p className="text-xs text-muted-foreground">Rencana anggaran</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Kesehatan Proyek</CardTitle></CardHeader>
          <CardContent>
            <HealthDonut
              notStarted={health?.not_started || 0}
              onTrack={health?.on_track || 0}
              behind={health?.behind || 0}
              critical={health?.critical || 0}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Pencapaian Anggaran</CardTitle></CardHeader>
          <CardContent>
            <AchievementBar rab={totalRab || 0} rap={totalRap || 0} lap={totalLap || 0} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Tren EVM (SPI / CPI)</CardTitle></CardHeader>
          <CardContent>
            <EvmTrendChart data={evmTrend || { labels: ["Jan"], datasets: [{ label: "SPI", data: [1] }] }} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Timeline Proyek (8 Task Teratas)</CardTitle></CardHeader>
          <CardContent>
            <CompactGantt tasks={topTasks || []} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Aktivitas Terbaru</CardTitle></CardHeader>
          <CardContent>
            <ActivityFeed items={activity || []} />
          </CardContent>
        </Card>
      </div>

      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card-accent card-accent-blue p-4">
          <div className="metric-label">Total RAB (Rencana PUPR)</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">{formatCurrency(totalRab)}</div>
          <div className="mt-1 text-xs text-muted-foreground">Harga katalog PUPR</div>
        </div>
        <div className="card-accent card-accent-amber p-4">
          <div className="metric-label">Total RAP (Rencana Pelaksanaan)</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">{formatCurrency(totalRap)}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {varRapRab >= 0 ? '+' : ''}{varRapRab.toFixed(2)}% vs RAB
          </div>
        </div>
        <div className="card-accent card-accent-emerald p-4">
          <div className="metric-label">Total Cost Lap (Realisasi)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{formatCurrency(totalLap)}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {varLapRap >= 0 ? '+' : ''}{varLapRap.toFixed(2)}% vs RAP
          </div>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-semibold">
            {viewMode === 'portfolio' ? 'Semua Proyek' : 'Proyek Terpilih'}
          </h2>
          <span className="text-sm text-muted-foreground">{projects?.length || 0} proyek</span>
        </div>
        <ProjectGrid
          projects={projects || []}
          viewerRole={role || 'member'}
          currentUserId={user?.id ?? ''}
          stats={stats || { projects: [], tasks: [], health: [], status: [], priority: [] }} 
        />
      </div>
    </div>
  );
}