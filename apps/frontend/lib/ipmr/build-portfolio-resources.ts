import { createAdminClient } from '@/lib/supabase/admin';
import type {
  PortfolioResourceData,
  ResourceFamilyRow,
  PortfolioResourceWeek,
  ResourceOverAllocationAlert,
} from './types-portfolio-resources';

function startOfWeek(d: Date): Date {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date;
}

function addDays(d: Date, n: number): Date {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
}

function fmtISO(d: Date): string {
  return d.toISOString().split('T')[0];
}

function weekLabel(d: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return String(d.getDate()).padStart(2, '0') + ' ' + months[d.getMonth()];
}

function monthKeyOf(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function monthLabelFromKey(key: string): string {
  const parts = key.split('-');
  const y = parts[0];
  const m = parts[1];
  const idx = Number(m) - 1;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return (names[idx] || m) + ' ' + y;
}

function normalizeFamily(name: string): string {
  return String(name || '').toLowerCase().trim().replace(/\s+/g, ' ').replace(/[^a-z0-9 ]/g, '');
}

function categorizeFamily(cat: string | null): 'upah' | 'bahan' | 'alat' | 'other' {
  if (!cat) return 'other';
  const c = cat.toLowerCase();
  if (c === 'upah' || c === 'labor') return 'upah';
  if (c === 'bahan' || c === 'material') return 'bahan';
  if (c === 'alat' || c === 'equipment') return 'alat';
  return 'other';
}

export async function buildPortfolioResources(
  projectIds: string[]
): Promise<PortfolioResourceData | null> {
  try {
    const empty: PortfolioResourceData = {
      generated_at: new Date().toISOString(),
      period_label: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      weeks: [],
      families: [],
      by_category: {
        upah: { family_count: 0, total_units: 0, total_cost: 0 },
        bahan: { family_count: 0, total_units: 0, total_cost: 0 },
        alat: { family_count: 0, total_units: 0, total_cost: 0 },
        other: { family_count: 0, total_units: 0, total_cost: 0 },
      },
      top_overlap: [],
      overallocation_alerts: [],
      overallocation_summary: {
        total_alerts: 0, families_affected: 0,
        worst_utilization_pct: 0, worst_family_name: null,
      },
    };

    if (!projectIds || projectIds.length === 0) return empty;

    const admin = createAdminClient();

    // 1. Fetch resources (dengan max_units untuk capacity)
    const { data: resources } = await (admin.from('resources') as any)
      .select('id, project_id, name, category, unit, std_rate, max_units, is_active')
      .in('project_id', projectIds)
      .eq('is_active', true);

    if (!resources || resources.length === 0) return empty;

    const resourceMap = new Map<string, any>();
    (resources as any[]).forEach((r) => resourceMap.set(r.id, r));

    // 2. Fetch tasks
    const { data: tasks } = await (admin.from('tasks') as any)
      .select('id, project_id, start_date, finish_date, duration_days')
      .in('project_id', projectIds)
      .not('start_date', 'is', null)
      .not('finish_date', 'is', null);

    if (!tasks || tasks.length === 0) return empty;
    const taskMap = new Map<string, any>();
    (tasks as any[]).forEach((t) => taskMap.set(t.id, t));

    // 3. Fetch assignments
    const taskIds = (tasks as any[]).map((t) => t.id);
    const { data: assigns } = await (admin.from('assignments') as any)
      .select('id, task_id, resource_id, units')
      .in('task_id', taskIds);

    if (!assigns || assigns.length === 0) return empty;

    // 4. Build weeks (existing behavior)
    const starts = (tasks as any[]).map((t) => new Date(t.start_date));
    const finishes = (tasks as any[]).map((t) => new Date(t.finish_date));
    const minDate = new Date(Math.min(...starts.map((d: Date) => d.getTime())));
    const maxDate = new Date(Math.max(...finishes.map((d: Date) => d.getTime())));

    const weekStart = startOfWeek(minDate);
    const weekEnd = startOfWeek(maxDate);

    const weeks: (PortfolioResourceWeek & { start: Date })[] = [];
    let cur = new Date(weekStart);
    let safety = 0;
    while (cur <= weekEnd && safety < 200) {
      weeks.push({ week_start: fmtISO(cur), week_label: weekLabel(cur), start: new Date(cur) });
      cur = addDays(cur, 7);
      safety++;
    }

    // 5. Build months (untuk overallocation detection bulanan)
    const monthKeys: string[] = [];
    const curMonth = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    const endMonth = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
    let safetyM = 0;
    while (curMonth <= endMonth && safetyM < 60) {
      monthKeys.push(monthKeyOf(curMonth));
      curMonth.setMonth(curMonth.getMonth() + 1);
      safetyM++;
    }

    // 6. Aggregate family data
    interface FamilyBucket {
      family_key: string;
      family_name: string;
      category: string;
      unit: string | null;
      weekly: number[];
      monthly: number[];
      total_units: number;
      total_cost: number;
      projectSet: Set<string>;
      assignment_count: number;
      capacity_units: number;
      monthly_contributions: Map<string, Map<string, number>>; // month_key -> project_id -> units
    }

    const familyMap = new Map<string, FamilyBucket>();

    // First pass: sum capacity (max_units) per family
    (resources as any[]).forEach((r) => {
      const normName = normalizeFamily(r.name);
      const cat = r.category || 'other';
      const familyKey = cat + '::' + normName;
      const maxUnits = Number(r.max_units) || 100;

      let entry = familyMap.get(familyKey);
      if (!entry) {
        entry = {
          family_key: familyKey,
          family_name: r.name,
          category: cat,
          unit: r.unit || null,
          weekly: new Array(weeks.length).fill(0),
          monthly: new Array(monthKeys.length).fill(0),
          total_units: 0,
          total_cost: 0,
          projectSet: new Set<string>(),
          assignment_count: 0,
          capacity_units: 0,
          monthly_contributions: new Map(),
        };
        familyMap.set(familyKey, entry);
      }
      entry.capacity_units += maxUnits;
    });

    // Second pass: aggregate assignments
    assigns.forEach((a: any) => {
      const r = resourceMap.get(a.resource_id);
      if (!r) return;
      const t = taskMap.get(a.task_id);
      if (!t) return;

      const normName = normalizeFamily(r.name);
      const cat = r.category || 'other';
      const familyKey = cat + '::' + normName;

      const entry = familyMap.get(familyKey);
      if (!entry) return;

      const units = Number(a.units) || 0;
      const rate = Number(r.std_rate) || 0;
      entry.total_units += units;
      entry.total_cost += units * rate;
      entry.assignment_count += 1;
      entry.projectSet.add(r.project_id);

      const tStart = new Date(t.start_date);
      const tFinish = new Date(t.finish_date);
      const durationDays = Math.max(1, Number(t.duration_days) || 1);
      const unitsPerDay = units / durationDays;

      // Weekly distribution
      weeks.forEach((w, wIdx) => {
        const wEnd = addDays(w.start, 6);
        const overlapStart = tStart > w.start ? tStart : w.start;
        const overlapEnd = tFinish < wEnd ? tFinish : wEnd;
        if (overlapEnd >= overlapStart) {
          const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          if (days > 0) entry!.weekly[wIdx] += unitsPerDay * days;
        }
      });

      // Monthly distribution + contributions
      monthKeys.forEach((mk, mIdx) => {
        const [y, m] = mk.split('-').map(Number);
        const mStart = new Date(y, m - 1, 1);
        const mEnd = new Date(y, m, 0, 23, 59, 59);
        const overlapStart = tStart > mStart ? tStart : mStart;
        const overlapEnd = tFinish < mEnd ? tFinish : mEnd;
        if (overlapEnd >= overlapStart) {
          const days = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          if (days > 0) {
            const contribution = unitsPerDay * days;
            entry!.monthly[mIdx] += contribution;

            let projectContrib = entry!.monthly_contributions.get(mk);
            if (!projectContrib) {
              projectContrib = new Map();
              entry!.monthly_contributions.set(mk, projectContrib);
            }
            projectContrib.set(r.project_id, (projectContrib.get(r.project_id) || 0) + contribution);
          }
        }
      });
    });

    // 7. Build families array dengan overallocation detection
    const overallocationAlerts: ResourceOverAllocationAlert[] = [];

    const families: ResourceFamilyRow[] = Array.from(familyMap.values())
      .map((f) => {
        let peakIdx = 0;
        let peakVal = 0;
        f.weekly.forEach((v, i) => { if (v > peakVal) { peakVal = v; peakIdx = i; } });

        // Compute utilization per month
        let maxUtil = 0;
        const overallocatedMonths: string[] = [];

        f.monthly.forEach((allocated, mIdx) => {
          if (f.capacity_units <= 0) return;
          const utilPct = (allocated / f.capacity_units) * 100;
          if (utilPct > maxUtil) maxUtil = utilPct;
          if (utilPct > 100) {
            overallocatedMonths.push(monthKeys[mIdx]);

            // Build alert dengan project breakdown
            const contribMap = f.monthly_contributions.get(monthKeys[mIdx]) || new Map();
            const projectBreakdown = Array.from(contribMap.entries())
              .map(([pid, u]) => ({
                project_id: pid,
                project_name: '',
                units: Math.round(u * 100) / 100,
                pct: allocated > 0 ? Math.round((u / allocated) * 1000) / 10 : 0,
              }))
              .sort((a, b) => b.units - a.units);

            overallocationAlerts.push({
              family_key: f.family_key,
              family_name: f.family_name,
              category: f.category,
              month_key: monthKeys[mIdx],
              month_label: monthLabelFromKey(monthKeys[mIdx]),
              utilization_pct: Math.round(utilPct * 10) / 10,
              allocated_units: Math.round(allocated * 100) / 100,
              capacity_units: Math.round(f.capacity_units * 100) / 100,
              project_breakdown: projectBreakdown,
            });
          }
        });

        return {
          family_key: f.family_key,
          family_name: f.family_name,
          category: f.category,
          unit: f.unit,
          total_units: Math.round(f.total_units * 100) / 100,
          total_cost: f.total_cost,
          project_count: f.projectSet.size,
          projects: Array.from(f.projectSet),
          weekly: f.weekly.map((v) => Math.round(v * 100) / 100),
          peak_week_idx: peakIdx,
          peak_units: Math.round(peakVal * 100) / 100,
          assignment_count: f.assignment_count,
          capacity_units: Math.round(f.capacity_units * 100) / 100,
          max_utilization_pct: Math.round(maxUtil * 10) / 10,
          is_overallocated: overallocatedMonths.length > 0,
          overallocated_months: overallocatedMonths,
        };
      })
      .sort((a, b) => b.total_units - a.total_units);

    // 8. Resolve project names untuk alerts (batch lookup)
    const allProjectIds = new Set<string>();
    overallocationAlerts.forEach((a) => a.project_breakdown.forEach((p) => allProjectIds.add(p.project_id)));
    if (allProjectIds.size > 0) {
      const { data: projs } = await (admin.from('projects') as any)
        .select('id, name')
        .in('id', Array.from(allProjectIds));
      const projNameMap = new Map<string, string>();
      (projs || []).forEach((p: any) => projNameMap.set(p.id, p.name));
      overallocationAlerts.forEach((a) => {
        a.project_breakdown.forEach((p) => {
          p.project_name = projNameMap.get(p.project_id) || p.project_id.slice(0, 8);
        });
      });
    }

    // 9. Sort alerts by utilization desc
    overallocationAlerts.sort((a, b) => b.utilization_pct - a.utilization_pct);

    // 10. By category
    const byCat = {
      upah: { family_count: 0, total_units: 0, total_cost: 0 },
      bahan: { family_count: 0, total_units: 0, total_cost: 0 },
      alat: { family_count: 0, total_units: 0, total_cost: 0 },
      other: { family_count: 0, total_units: 0, total_cost: 0 },
    };
    families.forEach((f) => {
      const key = categorizeFamily(f.category);
      byCat[key].family_count += 1;
      byCat[key].total_units += f.total_units;
      byCat[key].total_cost += f.total_cost;
    });

    // 11. Top overlap
    const topOverlap = families
      .filter((f) => f.project_count >= 2)
      .sort((a, b) => {
        if (b.project_count !== a.project_count) return b.project_count - a.project_count;
        return b.total_units - a.total_units;
      })
      .slice(0, 10);

    // 12. Summary
    const familiesAffected = new Set(overallocationAlerts.map((a) => a.family_key)).size;
    const worst = overallocationAlerts[0] || null;

    return {
      generated_at: new Date().toISOString(),
      period_label: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
      weeks: weeks.map((w) => ({ week_start: w.week_start, week_label: w.week_label })),
      families,
      by_category: byCat,
      top_overlap: topOverlap,
      overallocation_alerts: overallocationAlerts.slice(0, 30),
      overallocation_summary: {
        total_alerts: overallocationAlerts.length,
        families_affected: familiesAffected,
        worst_utilization_pct: worst ? worst.utilization_pct : 0,
        worst_family_name: worst ? worst.family_name : null,
      },
    };
  } catch (err) {
    console.error('[buildPortfolioResources]', err);
    return null;
  }
}