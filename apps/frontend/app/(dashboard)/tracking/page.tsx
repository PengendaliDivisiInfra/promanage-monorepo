export const revalidate = 60;
import { BarChart3, AlertTriangle, Flag } from 'lucide-react';
import { getCurrentProject } from '@/lib/supabase/project';
import { getTasksByProject } from '@/lib/supabase/tasks';
import { PageHeader } from '@/components/shared/page-header';
import { TrackingTable } from '@/components/tracking/TrackingTable';
import { MilestoneTracker } from '@/components/tracking/MilestoneTracker';
import { EvmSummaryCards } from '@/components/tracking/EvmSummaryCards';
import { DecisionMatrix } from '@/components/tracking/DecisionMatrix';
import { calculateEvm, getDecisionQuadrant } from '@/lib/tracking/evm';
import type { MilestoneRow } from '@/lib/tracking/types';

export const dynamic = 'force-dynamic';

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function diffDays(a: Date, b: Date) {
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

export default async function TrackingPage() {
  const project = await getCurrentProject();

  if (!project) {
    return (
      <div className="p-6">
        <PageHeader title="Tracking" description="Belum ada project aktif." />
      </div>
    );
  }

  const tasks = await getTasksByProject(project.id);
  const t = todayStart();

  // ==== EVM kalkulasi ====
  const evmInput = tasks.map((task: any) => {
    const vol = Number(task.volume) || 0;
    const cost = Number(task.cost) || 0;
    const up =
      task.unit_price != null
        ? Number(task.unit_price)
        : vol > 0 && cost > 0
          ? cost / vol
          : 0;

    return {
      id: task.id,
      wbs: String(task.wbs || ''),
      volume: task.volume ?? null,
      unit_price: up || null,
      duration_days: Number(task.duration_days || 0),
      progress_pct: Number(task.progress_pct || 0),
      is_summary: Boolean(task.is_summary),
      start_date: task.start_date ?? null,
      finish_date: task.finish_date ?? null,
    };
  });
  const { per_task, summary } = calculateEvm(evmInput, t);
  const decision = getDecisionQuadrant(summary);

  // ==== Row untuk tabel ====
  const rows = tasks.map((task: any) => {
    const start = task.start_date ? new Date(task.start_date) : null;
    const finish = task.finish_date ? new Date(task.finish_date) : null;
    const pct = Number(task.progress_pct || 0);

    let expected = 0;
    if (start && finish && finish > start) {
      const total = diffDays(finish, start) + 1;
      const elapsed = Math.max(0, Math.min(total, diffDays(t, start) + 1));
      expected = Math.round((elapsed / total) * 100);
    }

    const variance = pct - expected;

    let status = 'Belum Mulai';
    let statusColor = 'bg-gray-100 text-gray-700';
    if (pct >= 100) {
      status = 'Selesai';
      statusColor = 'badge-soft badge-soft-emerald';
    } else if (pct > 0) {
      status = 'Berjalan';
      statusColor = 'badge-soft badge-soft-blue';
      if (finish && finish < t) {
        status = 'Terlambat';
        statusColor = 'badge-soft badge-soft-red';
      }
    } else if (finish && finish < t) {
      status = 'Overdue';
      statusColor = 'badge-soft badge-soft-red';
    }

    return {
      ...task,
      wbs: String(task.wbs || ''),
      outline_level: Number(task.outline_level || 0),
      is_summary: Boolean(task.is_summary),
      expected,
      variance,
      status,
      statusColor,
    };
  });

  const stats = {
    total: rows.length,
    notStarted: rows.filter((r: any) => r.status === 'Belum Mulai').length,
    inProgress: rows.filter((r: any) => r.status === 'Berjalan').length,
    done: rows.filter((r: any) => r.status === 'Selesai').length,
    late: rows.filter((r: any) => r.status === 'Terlambat' || r.status === 'Overdue').length,
  };

  const delays = rows
    .filter((r: any) => r.finish_date && new Date(r.finish_date) < t && Number(r.progress_pct || 0) < 100)
    .map((r: any) => ({
      id: r.id,
      task_code: r.task_code,
      name: r.name,
      finish_date: r.finish_date as string,
      delay_days: Math.abs(diffDays(t, new Date(r.finish_date))),
      progress_pct: Number(r.progress_pct || 0),
    }))
    .sort((a, b) => b.delay_days - a.delay_days);

  const milestones: MilestoneRow[] = rows
    .filter((r: any) => Number(r.duration_days || 0) === 0)
    .map((r: any) => {
      const pct = Number(r.progress_pct || 0);
      const finish = r.finish_date ? new Date(r.finish_date) : null;
      let st: MilestoneRow['status'] = 'planned';
      if (pct >= 100) st = 'done';
      else if (finish && finish < t) st = 'late';
      else if (pct > 0) st = 'in_progress';
      return {
        id: r.id,
        task_code: r.task_code,
        name: r.name,
        wbs: r.wbs ?? r.task_code,
        start_date: r.start_date ?? null,
        finish_date: r.finish_date ?? null,
        progress_pct: pct,
        status: st,
        variance_days: finish ? diffDays(finish, t) : 0,
      };
    });

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Tracking"
        description={'EVM Analysis - ' + project.name}
        icon={BarChart3}
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total Task" value={stats.total} color="blue" />
        <StatCard label="Belum Mulai" value={stats.notStarted} color="gray" />
        <StatCard label="Berjalan" value={stats.inProgress} color="blue" />
        <StatCard label="Selesai" value={stats.done} color="emerald" />
        <StatCard label="Terlambat" value={stats.late} color="red" />
      </div>

      <EvmSummaryCards summary={summary} />

      <DecisionMatrix decision={decision} />

      {delays.length > 0 && (
        <div className="card-accent card-accent-red overflow-hidden">
          <div className="px-4 py-2 flex items-center gap-2 border-b border-border/60">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <span className="font-semibold text-sm text-red-800">
              Delay Analysis - {delays.length} task melewati deadline
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 border-b border-border">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold w-24">Kode</th>
                  <th className="text-left px-3 py-2 font-semibold">Nama</th>
                  <th className="text-left px-3 py-2 font-semibold w-28">Deadline</th>
                  <th className="text-right px-3 py-2 font-semibold w-24">Delay</th>
                  <th className="text-right px-3 py-2 font-semibold w-20">Progress</th>
                </tr>
              </thead>
              <tbody>
                {delays.map((d) => (
                  <tr key={d.id} className="border-b last:border-0">
                    <td className="px-3 py-2 font-mono text-[10px] text-red-600">{d.task_code}</td>
                    <td className="px-3 py-2 truncate max-w-xs">{d.name}</td>
                    <td className="px-3 py-2 text-red-700">{d.finish_date}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-red-700">
                      +{d.delay_days}d
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{d.progress_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {milestones.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-violet-600" />
            <h3 className="font-semibold text-sm">Milestone Tracker</h3>
          </div>
          <MilestoneTracker milestones={milestones} />
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Progress per Task (EVM)</h3>
        <TrackingTable rows={rows} evmMap={per_task} />
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    blue: 'card-accent card-accent-blue',
    gray: 'card-clean',
    emerald: 'card-accent card-accent-emerald',
    red: 'card-accent card-accent-crimson',
  };
  return (
    <div className={'border rounded-lg p-3 ' + (colors[color] || colors.gray)}>
      <div className="text-[10px] uppercase tracking-wider opacity-80">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}
