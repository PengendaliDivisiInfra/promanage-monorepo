'use client';

import { useState, useEffect } from 'react';
import { getCurrentUserEVMMetrics, getProjectSCurveData } from '@/app/actions/evm';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButton } from '@/components/shared/ExportButton';
<<<<<<< HEAD
import { TrendingUp, TrendingDown, DollarSign, Calendar, Activity, Target, AlertTriangle } from 'lucide-react';
=======
import { TrendingUp, TrendingDown, DollarSign, Calendar, Activity, Target } from 'lucide-react';
import dynamic from 'next/dynamic';

const Line = dynamic(() => import('react-chartjs-2').then((mod) => mod.Line), { ssr: false });
>>>>>>> 6d6759c (feat(evm): implement S-Curve line chart using chart.js)

interface Props {
  projectId: string;
}

export default function EVMClient({ projectId }: Props) {
  const [metrics, setMetrics] = useState<any>(null);
  const [sCurve, setSCurve] = useState<{ month: string, plannedPct: number, actualPct: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [result, curve] = await Promise.all([
          getCurrentUserEVMMetrics(),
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
  }, [projectId]);

  if (loading) return <div className="p-6">Memuat data EVM...</div>;
  if (!metrics) return <div className="p-6">Data tidak ditemukan. Pastikan Anda sudah memiliki proyek.</div>;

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
    { Metrik: 'CPI', Nilai: metrics.cpi_valid ? formatIndex(metrics.cpi) : 'Belum Valid (AC < 20%)' },
    { Metrik: 'EAC', Nilai: formatCurrency(metrics.eac) },
    { Metrik: 'VAC', Nilai: formatCurrency(metrics.vac) },
    { Metrik: 'Status', Nilai: metrics.status },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <PageHeader
          title="EVM Dashboard"
          description={'Analisis Kinerja Proyek: ' + (metrics.projectName || '')}
        />
        <ExportButton data={exportData} filename="EVM-Report" title="EVM Report" />
      </div>

      {/* BARIS 1: Data Makro Keuangan */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Budget (BAC)" value={formatCurrency(metrics.bac)} icon={DollarSign} />
        <MetricCard label="Planned Value (PV)" value={formatCurrency(metrics.pv)} icon={Calendar} />
        <MetricCard label="Earned Value (EV)" value={formatCurrency(metrics.ev)} icon={TrendingUp} />
        <MetricCard label="Actual Cost (AC)" value={formatCurrency(metrics.ac)} icon={TrendingDown} />
      </div>

<<<<<<< HEAD
      {/* BARIS 2: Indeks & Variance */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard 
          label="SPI" 
          value={formatIndex(metrics.spi)} 
          icon={Activity} 
          tone={metrics.spi >= 1 ? 'emerald' : 'red'} 
        />
        <MetricCard 
          label={metrics.cpi_valid ? "CPI" : "CPI (Belum Valid)"} 
          value={metrics.cpi_valid ? formatIndex(metrics.cpi) : "N/A"} 
          icon={Activity} 
          tone={metrics.cpi_valid ? (metrics.cpi >= 1 ? 'emerald' : 'red') : 'amber'} 
        />
        <MetricCard label="Schedule Variance (SV)" value={formatCurrency(metrics.sv)} icon={TrendingDown} tone={metrics.sv >= 0 ? 'emerald' : 'red'} />
        <MetricCard label="Cost Variance (CV)" value={formatCurrency(metrics.cv)} icon={TrendingDown} tone={metrics.cv >= 0 ? 'emerald' : 'red'} />
      </div>

      {/* BARIS 3: Status & EAC */}
=======
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">S-Curve Progress (%)</CardTitle>
        </CardHeader>
        <CardContent className="h-[400px] pt-4">
          <SCurveChart data={sCurve} />
        </CardContent>
      </Card>

>>>>>>> 6d6759c (feat(evm): implement S-Curve line chart using chart.js)
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="EAC" value={formatCurrency(metrics.eac)} icon={DollarSign} />
        <MetricCard label="Status Proyek" value={metrics.status} icon={Target} tone={metrics.status === 'On Track' ? 'emerald' : metrics.status === 'Critical Delay' ? 'red' : 'amber'} />
      </div>

      {/* SLOT KURVA-S (Persiapan Direktorat) */}
      <div className="rounded-lg border bg-white p-4 mt-8">
         <div className="flex items-center gap-2 mb-4">
           <AlertTriangle className="h-4 w-4 text-amber-500" />
           <h3 className="text-sm font-semibold text-gray-700">Grafik Kurva S (Rencana vs Aktual)</h3>
         </div>
         <div className="h-64 flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-muted/20">
            <span className="text-sm font-medium text-muted-foreground">Integrasi S-Curve</span>
            <span className="text-xs text-muted-foreground mt-1">Akan diimplementasikan pada iterasi berikutnya sesuai standar PUPR/BUMN.</span>
         </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, icon: Icon, tone = 'gray' }: { label: string; value: string; icon: any; tone?: string }) {
  const toneMap: Record<string, string> = {
    gray: '',
    emerald: 'text-emerald-600',
    red: 'text-destructive',
    amber: 'text-amber-600',
  };
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className={'text-2xl font-bold tabular-nums ' + (toneMap[tone] || '')}>{value}</p>
      </CardContent>
    </Card>
  );
}
function SCurveChart({ data }: { data: any[] }) {
  useEffect(() => {
    import('chart.js').then(({ Chart, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend }) => {
      Chart.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);
    });
  }, []);

  if (!data || data.length === 0) return <div className="flex h-full items-center justify-center text-muted-foreground">Data S-Curve belum tersedia.</div>;

  return (
    <Line
      data={{
        labels: data.map(d => d.month),
        datasets: [
          {
            label: 'Rencana (%)',
            data: data.map(d => d.plannedPct),
            borderColor: 'rgb(59, 130, 246)',
            backgroundColor: 'rgba(59, 130, 246, 0.5)',
            tension: 0.3,
          },
          {
            label: 'Realisasi (%)',
            data: data.map(d => d.actualPct),
            borderColor: 'rgb(16, 185, 129)',
            backgroundColor: 'rgba(16, 185, 129, 0.5)',
            tension: 0.3,
          }
        ]
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' },
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            title: { display: true, text: 'Progress (%)' }
          }
        }
      }}
    />
  );
}