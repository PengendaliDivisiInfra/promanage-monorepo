import { createAdminClient } from '@/lib/supabase/admin';

// ============================================================
// TYPES
// ============================================================
export interface ProjectResource {
  id: string;
  project_id: string;
  hsd_id: string | null;
  code: string | null;
  name: string;
  category: string | null;
  type: string;
  unit: string | null;
  std_rate: number;
  source: string;
  is_active: boolean;
  assignment_count: number;
}

// ============================================================
// LIST semua resources per project (dengan hitung assignment)
// ============================================================
export async function getProjectResources(projectId: string): Promise<ProjectResource[]> {
  const admin = createAdminClient();

  const { data: resources } = await (admin.from('resources') as any)
    .select('id, project_id, hsd_id, code, resource_code, name, category, type, unit, std_rate, source, is_active')
    .eq('project_id', projectId)
    .eq('is_active', true)
    .order('category', { ascending: true })
    .order('code', { ascending: true });

  if (!resources || resources.length === 0) return [];

  // Count assignments per resource
  const resourceIds = resources.map((r: any) => r.id);
  const { data: assigns } = await (admin.from('assignments') as any)
    .select('resource_id')
    .in('resource_id', resourceIds);

  const countMap = new Map<string, number>();
  (assigns || []).forEach((a: any) => {
    countMap.set(a.resource_id, (countMap.get(a.resource_id) || 0) + 1);
  });

  return resources.map((r: any) => ({
    id: r.id,
    project_id: r.project_id,
    hsd_id: r.hsd_id,
    code: r.code || r.resource_code || null,
    name: r.name,
    category: r.category,
    type: r.type,
    unit: r.unit,
    std_rate: Number(r.std_rate) || 0,
    source: r.source || 'manual',
    is_active: r.is_active !== false,
    assignment_count: countMap.get(r.id) || 0,
  }));
}

// ============================================================
// GET rollup cost: resource x total units x std_rate
// ============================================================
export async function getProjectCostRollup(projectId: string) {
  const admin = createAdminClient();

  const { data: assigns } = await (admin.from('assignments') as any)
    .select(`
      units,
      resource:resources (id, code, name, category, unit, std_rate, source)
    `)
    .in('resource_id', (
      await (admin.from('resources') as any).select('id').eq('project_id', projectId)
    ).data?.map((r: any) => r.id) || []);

  if (!assigns || assigns.length === 0) {
    return { total: 0, by_category: { Upah: 0, Bahan: 0, Alat: 0 } };
  }

  let total = 0;
  const by_category: Record<string, number> = { Upah: 0, Bahan: 0, Alat: 0 };

  for (const a of assigns) {
    const r = (a as any).resource;
    if (!r) continue;
    const cost = Number(a.units || 0) * Number(r.std_rate || 0);
    total += cost;
    const cat = r.category || 'Bahan';
    if (!by_category[cat]) by_category[cat] = 0;
    by_category[cat] += cost;
  }

  return { total, by_category };
}