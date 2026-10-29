'use client';

import { useState, useEffect } from 'react';
import { getCurrentUserEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButton } from '@/components/shared/ExportButton';
import { 
  TrendingUp, TrendingDown, DollarSign, Calendar, Activity, Target, 
  ArrowUpRight, ArrowDownRight 
} from 'lucide-react';
import dynamic from 'next/dynamic';

// Register Chart.js secara global
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

const Line = dynamic(() => import('react-chartjs-2').then((mod) => mod.Line), { ssr: false });

interface Props {
  projectId: string;
  initialMetrics?: any;
  initialSCurve?: any[];
}

export default function EVMClient({ projectId, initialMetrics, initialSCurve }: Props) {
  const [metrics, setMetrics] = useState<any>(initialMetrics || null);
  const [sCurve, setSCurve] = useState<any[]>(initialSCurve || []);
  const [loading, setLoading] = useState(!initialMetrics);

  useEffect(() => {
    if (initialMetrics) return;
    let cancelled = false;
    (async () => {
      try {
        const [result, curve] = await Promise.all([
          getCurrentUserEVMMetrics(projectId),
          getProjectSCurveData(projectId)
        ]);
        if (!cancelled) {
          setMetrics(result);
          setSCurve(curve);
        }
      } catch (err) {
        console.error('[EVMClient]', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, initialMetrics]);

  if (loading) return <div className="p-6 text-muted-foreground animate-pulse">Memuat data EVM...</div>;
  if (!metrics) return <div className="p-6 text-muted-foreground">Data tidak ditemukan. Pastikan Anda sudah memiliki proyek.</div>;

  const formatCurrency = (val: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  const formatIndex = (val: number) => val.toFixed(2);

  const exportData = [
    { Metrik: 'Budget (BAC)', Nilai: formatCurrency(metrics.bac) },
    { Metrik: 'Planned Value (PV)', Nilai: formatCurrency(metrics.pv) },
    { Metrik: 'Earned Value (EV)', Nilai: formatCurrency(metrics.ev) },
    { Metrik: 'Actual Cost (AC)', Nilai: formatCurrency(metrics.ac) },
    { Metrik: 'Schedule Variance (SV)', Nilai: formatCurrency(metrics.sv) },
    { Metrik: 'Cost Variance (CV)', Nilai: formatCurrency(metrics.cv) },
    { Metrik: 'SPI', Nilai: formatIndex(metrics.spi) },
    { Metrik: 'CPI', Nilai: metrics.cpi_valid ? formatIndex(metrics.cpi) : 'Belum Valid' },
    { Metrik: 'EAC', Nilai: formatCurrency(metrics.eac) },
    { Metrik: 'Status', Nilai: metrics.status },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <PageHeader
          title="EVM Dashboard"
          description={'Analisis Kinerja Proyek: ' + (metrics.projectName || '')}
        />
        <ExportButton data={exportData} filename="EVM-Report" title="EVM Report" />
      </div>

      {/* GRID METRIK PADAT */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4 xl:grid-cols-8">
        <MetricCard label="BAC" value={formatCurrency(metrics.bac)} icon={DollarSign} />
        <MetricCard label="PV" value={formatCurrency(metrics.pv)} icon={Calendar} />
        <MetricCard label="EV" value={formatCurrency(metrics.ev)} icon={TrendingUp} />
        <MetricCard label="AC" value={formatCurrency(metrics.ac)} icon={TrendingDown} />
        
        <MetricCard 
          label="SV" 
          value={formatCurrency(metrics.sv)} 
          icon={TrendingDown} 
          tone={metrics.sv >= 0 ? 'emerald' : 'red'} 
          trend={metrics.sv >= 0 ? 'up' : 'down'}
        />
        <MetricCard 
          label="CV" 
          value={formatCurrency(metrics.cv)} 
          icon={TrendingDown} 
          tone={metrics.cv >= 0 ? 'emerald' : 'red'} 
          trend={metrics.cv >= 0 ? 'up' : 'down'}
        />
        <MetricCard 
          label="SPI" 
          value={formatIndex(metrics.spi)} 
          icon={Activity} 
          tone={metrics.spi >= 1 ? 'emerald' : 'red'} 
          trend={metrics.spi >= 1 ? 'up' : 'down'}
        />
        <MetricCard 
          label={metrics.cpi_valid ? "CPI" : "CPI (N/A)"} 
          value={metrics.cpi_valid ? formatIndex(metrics.cpi) : "--"} 
          icon={Activity} 
          tone={metrics.cpi_valid ? (metrics.cpi >= 1 ? 'emerald' : 'red') : 'gray'} 
          trend={!metrics.cpi_valid ? undefined : (metrics.cpi >= 1 ? 'up' : 'down')}
        />
      </div>

      {/* S-CURVE CHART */}
      <Card className="border-border/50 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">S-Curve Progress (%)</CardTitle>
        </CardHeader>
        <CardContent className="h-[400px] pt-4">
          <SCurveChart data={sCurve} />
        </CardContent>
      </Card>

      {/* STATUS BAWAH */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <MetricCard label="EAC" value={formatCurrency(metrics.eac)} icon={DollarSign} />
        <MetricCard label="Status Proyek" value={metrics.status} icon={Target} tone={metrics.status === 'On Track' ? 'emerald' : metrics.status === 'Critical Delay' ? 'red' : 'amber'} />
      </div>
    </div>
  );
}

// ==========================================
// KOMPONEN METRIC CARD ENTERPRISE
// ==========================================
function MetricCard({ 
  label, value, icon: Icon, tone = 'gray', trend 
}: { 
  label: string; value: string; icon: any; tone?: string; trend?: 'up' | 'down' 
}) {
  const toneMap: Record<string, { text: string; bg: string; border: string }> = {
    gray: { text: 'text-foreground', bg: 'bg-muted/50', border: 'border-border/50' },
    emerald: { text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
    red: { text: 'text-red-600 dark:text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20' },
    amber: { text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
  };
  const style = toneMap[tone] || toneMap.gray;

  return (
    <Card className={`border ${style.border} shadow-sm transition-all hover:shadow-md`}>
      <CardHeader className="pb-1.5 pt-4 px-4 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          {label}
        </CardTitle>
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <div className="flex items-center justify-between">
          <p className={`text-lg sm:text-xl xl:text-2xl font-bold tabular-nums tracking-tight ${style.text}`}>
            {value}
          </p>
          {trend && (
            <div className={`flex h-6 w-6 items-center justify-center rounded-full ${style.bg} ${style.text}`}>
              {trend === 'up' ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ==========================================
// S-CURVE CHART (Custom Theme Compatible)
// ==========================================
function SCurveChart({ data }: { data: any[] }) {
  // Menggunakan state lokal untuk mendeteksi dark mode (tanpa next-themes)
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Cek apakah class 'dark' ada di tag <html>
    const checkDark = () => setIsDark(document.documentElement.classList.contains('dark'));
    checkDark(); // Cek saat komponen mount

    // (Opsional) Observer jika user mengganti tema secara live
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  if (!data || data.length === 0) return <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Data S-Curve belum tersedia.</div>;

  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
  const textColor = isDark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)';

  return (
    <Line
      data={{
        labels: data.map(d => d.month),
        datasets: [
          {
            label: 'Rencana (%)',
            data: data.map(d => d.plannedPct),
            borderColor: '#3b82f6', // Blue
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 2,
          },
          {
            label: 'Realisasi (%)',
            data: data.map(d => d.actualPct),
            borderColor: '#10b981', // Emerald
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            fill: true,
            tension: 0.4,
            pointRadius: 2,
          }
        ]
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { 
            position: 'top',
            labels: { color: textColor, usePointStyle: true, boxWidth: 8, font: { size: 11 } }
          },
          tooltip: {
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
            titleColor: isDark ? '#f8fafc' : '#0f172a',
            bodyColor: isDark ? '#cbd5e1' : '#334155',
            borderColor: isDark ? '#334155' : '#e2e8f0',
            borderWidth: 1,
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { size: 10 } }
          },
          y: {
            beginAtZero: true,
            max: 100,
            // PERBAIKAN: 'drawBorder' dihapus karena tidak dikenali di Chart.js v4
            grid: { color: gridColor }, 
            ticks: { color: textColor, font: { size: 10 } }
          }
        }
      }}
    />
  );
}