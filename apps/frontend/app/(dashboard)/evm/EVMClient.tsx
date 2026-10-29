'use client';

import { useState, useEffect } from 'react';
import { getCurrentUserEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButton } from '@/components/shared/ExportButton';
import { 
  DollarSign, Calendar, Activity, Target, 
  ArrowUpRight, ArrowDownRight 
} from 'lucide-react';
import dynamic from 'next/dynamic';

// Register Chart.js secara global
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler,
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
        if (!cancelled) { setMetrics(result); setSCurve(curve); }
      } catch (err) { console.error('[EVMClient]', err); } 
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [projectId, initialMetrics]);

  if (loading) return <div className="p-6 text-muted-foreground animate-pulse">Memuat data EVM...</div>;
  if (!metrics) return <div className="p-6 text-muted-foreground">Data tidak ditemukan. Pastikan Anda sudah memiliki proyek.</div>;

  const fmtRp = (val: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  const fmtIdx = (val: number) => val.toFixed(3);

  const exportData = [
    { Metrik: 'Budget (BAC)', Nilai: fmtRp(metrics.bac) },
    { Metrik: 'Planned Value (PV)', Nilai: fmtRp(metrics.pv) },
    { Metrik: 'Earned Value (EV)', Nilai: fmtRp(metrics.ev) },
    { Metrik: 'Actual Cost (AC)', Nilai: fmtRp(metrics.ac) },
    { Metrik: 'Schedule Variance (SV)', Nilai: fmtRp(metrics.sv) },
    { Metrik: 'Cost Variance (CV)', Nilai: fmtRp(metrics.cv) },
    { Metrik: 'SPI', Nilai: fmtIdx(metrics.spi) },
    { Metrik: 'CPI', Nilai: metrics.cpi_valid ? fmtIdx(metrics.cpi) : 'Belum Valid' },
    { Metrik: 'EAC', Nilai: fmtRp(metrics.eac) },
    { Metrik: 'Status', Nilai: metrics.status },
  ];

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <PageHeader title="EVM Dashboard" description={'Analisis Kinerja Proyek: ' + (metrics.projectName || '')} />
        <ExportButton data={exportData} filename="EVM-Report" title="EVM Report" />
      </div>

      {/* KONSOLIDASI CARD (Pola Pasangan Tier-1) */}
      <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Budget & Rencana */}
        <GroupMetricCard 
          title1="BAC (Anggaran)" val1={fmtRp(metrics.bac)}
          title2="PV (Rencana)" val2={fmtRp(metrics.pv)}
          icon={DollarSign}
        />
        {/* Card 2: Realisasi & Biaya Aktual */}
        <GroupMetricCard 
          title1="EV (Realisasi)" val1={fmtRp(metrics.ev)}
          title2="AC (Aktual)" val2={fmtRp(metrics.ac)}
          icon={Activity}
        />
        {/* Card 3: Kinerja Jadwal */}
        <GroupMetricCard 
          title1="SV (Jadwal)" val1={fmtRp(metrics.sv)} trend1={metrics.sv >= 0 ? 'up' : 'down'} isDanger1={metrics.sv < 0}
          title2="SPI (Indeks)" val2={fmtIdx(metrics.spi)} trend2={metrics.spi >= 1 ? 'up' : 'down'} isDanger2={metrics.spi < 1}
          icon={Calendar}
        />
        {/* Card 4: Kinerja Biaya */}
        <GroupMetricCard 
          title1="CV (Biaya)" val1={fmtRp(metrics.cv)} trend1={metrics.cv >= 0 ? 'up' : 'down'} isDanger1={metrics.cv < 0}
          title2="CPI (Indeks)" val2={metrics.cpi_valid ? fmtIdx(metrics.cpi) : 'N/A'} trend2={metrics.cpi >= 1 ? 'up' : 'down'} isDanger2={metrics.cpi_valid && metrics.cpi < 1}
          icon={Target}
        />
      </div>

      {/* S-CURVE CHART */}
      <Card className="border-border/60 shadow-sm bg-card overflow-hidden">
        <CardHeader className="pb-2 border-b border-border/40 bg-muted/10">
          <CardTitle className="text-sm font-semibold tracking-tight text-muted-foreground uppercase">S-Curve Progress (%)</CardTitle>
        </CardHeader>
        <CardContent className="h-[450px] pt-6 pb-2">
          <SCurveChart data={sCurve} />
        </CardContent>
      </Card>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
        <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">EAC (Estimate at Completion)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">{fmtRp(metrics.eac)}</p>
          </div>
          <DollarSign className="h-8 w-8 text-muted-foreground/30" />
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status Proyek</p>
            <div className="mt-2 inline-flex items-center rounded-full px-3 py-1 text-sm font-bold border" style={{
              backgroundColor: metrics.status === 'On Track' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              color: metrics.status === 'On Track' ? 'rgb(16, 185, 129)' : 'rgb(239, 68, 68)',
              borderColor: metrics.status === 'On Track' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            }}>
              {metrics.status}
            </div>
          </div>
          <Target className="h-8 w-8 text-muted-foreground/30" />
        </div>
      </div>
    </div>
  );
}

// KOMPONEN CARD GABUNGAN
function GroupMetricCard({ title1, val1, trend1, isDanger1, title2, val2, trend2, isDanger2, icon: Icon }: any) {
  return (
    <Card className="border-border/60 shadow-sm bg-card transition-all hover:shadow-md hover:border-border/80">
      <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b border-border/30 bg-muted/10">
        <CardTitle className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{title1}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground/60" />
      </CardHeader>
      <CardContent className="p-0">
        <div className="p-4 flex items-center justify-between border-b border-border/30">
          <p className="text-xl font-bold tabular-nums tracking-tight">{val1}</p>
          {trend1 && <TrendBadge trend={trend1} isDanger={isDanger1} />}
        </div>
        <div className="p-4 flex items-center justify-between bg-muted/5">
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase">{title2}</p>
            <p className={`text-lg font-bold tabular-nums ${isDanger2 ? 'text-red-500 dark:text-red-400' : 'text-foreground'}`}>{val2}</p>
          </div>
          {trend2 && <TrendBadge trend={trend2} isDanger={isDanger2} />}
        </div>
      </CardContent>
    </Card>
  );
}

function TrendBadge({ trend, isDanger }: { trend: 'up' | 'down', isDanger: boolean }) {
  const Icon = trend === 'up' ? ArrowUpRight : ArrowDownRight;
  const colorClass = isDanger 
    ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' 
    : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
    
  return (
    <div className={`flex h-6 w-6 items-center justify-center rounded-full border ${colorClass}`}>
      <Icon className="h-3.5 w-3.5" />
    </div>
  );
}

// S-CURVE CHART (TEMA DEEP CHARCOAL + GLASS TOOLTIP)
function SCurveChart({ data }: { data: any[] }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const checkDark = () => setIsDark(document.documentElement.classList.contains('dark'));
    checkDark(); 
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  if (!data || data.length === 0) return <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Data S-Curve belum tersedia.</div>;

  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
  const textColor = isDark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)';

  return (
    <Line
      data={{
        labels: data.map(d => d.month),
        datasets: [
          {
            label: 'Rencana (%)',
            data: data.map(d => d.plannedPct),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.05)',
            fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5,
          },
          {
            label: 'Realisasi (%)',
            data: data.map(d => d.actualPct),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.05)',
            fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5,
          }
        ]
      }}
      options={{
        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { color: textColor, usePointStyle: true, boxWidth: 8, font: { size: 11, weight: 'bold' } } },
          tooltip: {
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.85)',
            titleColor: isDark ? '#f8fafc' : '#0f172a',
            bodyColor: isDark ? '#cbd5e1' : '#334155',
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
            borderWidth: 1, padding: 12, cornerRadius: 8,
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
          y: { beginAtZero: true, max: 100, border: { display: false }, grid: { color: gridColor, lineWidth: 1 }, ticks: { color: textColor, font: { size: 11 } } }
        }
      }}
    />
  );
}