import { NextResponse } from 'next/server';
import { 
  getDashboardMetrics, 
  getProjectHealth, 
  getProjectsDashboardStats, 
  getTopTasks, 
  getRecentActivity, 
  getEvmTrend 
} from '@/app/actions/dashboard';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    // 1. TANGKAP projectId DARI URL (ditambahkan)
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    // LOG DEBUG: Cek di terminal Vercel apakah projectId masuk
    console.log('[API Dashboard] projectId received:', projectId);

    const admin = createAdminClient();

    // 2. FILTER QUERY BERDASARKAN projectId (ditambahkan)
    let query = (admin.from('projects') as any).select('*');
    
    if (projectId) {
      // Jika ada projectId (Single Project View), ambil hanya proyek itu
      query = query.eq('id', projectId);
    }
    // Jika tidak ada projectId (Portfolio View), ambil semua proyek

    const { data: projList, error: projError } = await query;

    // LOG DEBUG: Cek jumlah proyek yang ditarik dari database
    console.log('[API Dashboard] Projects found:', projList?.length || 0);

    if (projError) throw projError;

    const projectIds = (projList || []).map((p: any) => p.id);

    // 3. Jalankan semua query secara paralel
    const [metrics, health, stats, topTasks, activity, evmTrend] = await Promise.all([
      // Passing projectIds ke fungsi metrics (sesuaikan jika action Anda tidak menerima argumen)
      getDashboardMetrics(projectIds), 
      getProjectHealth(projectIds),
      getProjectsDashboardStats(projectIds),
      getTopTasks(projectIds, 8),
      getRecentActivity(projectIds, 8),
      getEvmTrend(projectIds)
    ]);

    // Hitung total anggaran dari stats
    let totalRab = 0, totalRap = 0, totalLap = 0;
    Object.values(stats || {}).forEach((s: any) => {
      totalRab += s.total_rab || 0;
      totalRap += s.total_rap || 0;
      totalLap += s.total_lap || 0;
    });

    return NextResponse.json({
      user: { email: 'Admin', id: '1' },
      role: 'super_admin',
      metrics: metrics || { totalProjects: 0, totalTasks: 0, criticalTasks: 0, totalCost: 0 },
      health: health || { not_started: 0, on_track: 0, behind: 0, critical: 0 },
      stats: stats || {},
      totalRab,
      totalRap,
      totalLap,
      topTasks: topTasks || [],
      activity: activity || [],
      evmTrend: evmTrend || { labels: [], spi: [], cpi: [], current_spi: null, current_cpi: null, spi_valid: false, spi_reason: null, cpi_valid: false, cpi_reason: null, ac_ratio: 0, pv_ratio: 0, data_quality: 'incomplete', is_estimated: false, source: 'estimate', contradiction: null },
      projects: projList || []
    });
  } catch (error: any) {
    console.error('API Dashboard Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}