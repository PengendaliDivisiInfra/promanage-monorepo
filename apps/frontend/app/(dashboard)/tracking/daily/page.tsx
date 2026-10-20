export const revalidate = 60;
import { CalendarRange } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { PageHeader } from '@/components/shared/page-header';
import { DailyTargetConfigBar } from '@/components/tracking/DailyTargetConfigBar';
import { DailyMetricsCards } from '@/components/tracking/DailyMetricsCards';
import { DailyTargetTable } from '@/components/tracking/DailyTargetTable';
import {
  getDailyTargetsRange,
  getProjectDailyConfig,
} from '@/app/actions/daily-target';
import { DailyTrendChart } from '@/components/tracking/DailyTrendChart';
import { aggregateDailySeries } from '@/lib/tracking/daily-metrics-utils';
import { WeatherDowntimePanel } from '@/components/tracking/WeatherDowntimePanel';
import { ResourceDropAlert } from '@/components/tracking/ResourceDropAlert';
import { listWeatherDowntime, detectResourceDrop } from '@/app/actions/daily-target';

export const dynamic = 'force-dynamic';

function todayLocalIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return yy + '-' + mm + '-' + dd;
}

export default async function DailyTrackingPage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader title="Daily Target" description="Belum ada project aktif." />
      </div>
    );
  }

  const today = todayLocalIso();
  const from = addDays(today, -7);
  const to = addDays(today, 14);

  const [config, rows, downtimeList, dropResult] = await Promise.all([
    getProjectDailyConfig(project.id),
    getDailyTargetsRange(project.id, from, to),
    listWeatherDowntime(project.id, from, to),
    detectResourceDrop(project.id),
  ]);

  const downtimeDates = downtimeList.map((d) => d.calendar_date);
  const dropAlerts = dropResult.ok ? (dropResult.alerts ?? []) : [];

  const cfg = config ?? {
    workHoursPerDay: 8,
    efficiencyFactor: 0.85,
    workDaysPattern: 'mon-sat' as const,
  };

  // Aggregate metrics
  let targetToday = 0;
  let actualToday = 0;
  let targetRange = 0;
  let actualRange = 0;

  for (const r of rows) {
    const t = Number(r.target_volume) || 0;
    const a = Number(r.actual_volume) || 0;
    targetRange += t;
    actualRange += a;
    if (r.target_date === today) {
      targetToday += t;
      actualToday += a;
    }
  }

  const varianceToday = actualToday - targetToday;
  const efficiencyToday =
    targetToday > 0 ? (actualToday / targetToday) * 100 : null;
  const efficiencyRange =
    targetRange > 0 ? (actualRange / targetRange) * 100 : null;

  const series = aggregateDailySeries(
    rows.map((r: any) => ({
      target_date: r.target_date,
      target_volume: r.target_volume,
      actual_volume: r.actual_volume,
    })),
  );

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Daily Target"
        description={'Target vs Aktual Harian - ' + project.name}
        icon={CalendarRange}
      />

      <DailyTargetConfigBar
        projectId={project.id}
        initialWorkHours={cfg.workHoursPerDay}
        initialEfficiency={cfg.efficiencyFactor}
        initialPattern={cfg.workDaysPattern}
      />

      <WeatherDowntimePanel
        projectId={project.id}
        dates={series.dates}
        downtimeDates={downtimeDates}
      />

      <ResourceDropAlert alerts={dropAlerts} />

      <DailyMetricsCards
        metrics={{
          targetToday,
          actualToday,
          varianceToday,
          efficiencyToday,
          targetRange,
          actualRange,
          efficiencyRange,
        }}
      />

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Dashboard Pemantauan</h3>
        <DailyTrendChart series={series} />
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">
          Matriks Target {'&'} Aktual ({from} s/d {to})
        </h3>
        <DailyTargetTable rows={rows as any} />
      </div>
    </div>
  );
}
