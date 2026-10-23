'use client';

import { useState, useEffect } from 'react';
import { getCurrentUserEVMMetrics } from '@/app/actions/evm';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButton } from '@/components/shared/ExportButton';
import { TrendingUp, TrendingDown, DollarSign, Calendar, Activity, Target, AlertTriangle } from 'lucide-react';

interface Props {
  projectId: string;
}

export default function EVMClient({ projectId }: Props) {
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getCurrentUserEVMMetrics();
        if (!cancelled) setMetrics(result);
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