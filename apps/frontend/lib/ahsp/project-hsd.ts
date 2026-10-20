import { createAdminClient } from '@/lib/supabase/admin';

// ============================================================
// Ambil semua HSD untuk project (merge master + override)
// ============================================================
export async function getProjectHSDBook(projectId: string) {
  const admin = createAdminClient();

  // 1. Ambil org_id dari project
  const { data: proj } = await (admin.from('projects') as any)
    .select('org_id').eq('id', projectId).single();
  if (!proj?.org_id) return [];
  const orgId = proj.org_id;

  // 2. Ambil master HSD (nasional + project-specific dari project ini)
  const { data: masterHSD } = await (admin.from('master_hsd') as any)
    .select('id, code, name, category, unit, base_price, actual_price, is_project_specific, project_id')
    .eq('org_id', orgId)
    .or(`is_project_specific.eq.false,project_id.eq.${projectId}`)
    .order('code', { ascending: true });

  // 2. Ambil override project
  const { data: overrides } = await (admin.from('project_hsd_overrides') as any)
    .select('hsd_id, override_base_price, override_actual_price, notes')
    .eq('project_id', projectId);

  const overrideMap: Record<string, any> = {};
  (overrides || []).forEach((o: any) => {
    overrideMap[o.hsd_id] = o;
  });

  // 3. Merge
  return (masterHSD || []).map((h: any) => {
    const o = overrideMap[h.id];
    return {
      ...h,
      base_price: o ? Number(o.override_base_price) : Number(h.base_price),
      actual_price: o ? Number(o.override_actual_price) : Number(h.actual_price),
      has_override: !!o,
      master_base_price: Number(h.base_price),
      master_actual_price: Number(h.actual_price),
      is_custom: h.is_project_specific === true,
    };
  });
}

// ============================================================
// Group HSD by kategori (untuk UI tab: Upah | Bahan | Alat)
// ============================================================
export function groupHSDByCategory(hsdList: any[]) {
  return {
    Upah: hsdList.filter(h => h.category === 'Upah'),
    Bahan: hsdList.filter(h => h.category === 'Bahan'),
    Alat: hsdList.filter(h => h.category === 'Alat'),
  };
}

// ============================================================
// Unit Conversion: merge master + project override
// ============================================================
export async function getProjectUnitConversions(projectId: string) {
  const admin = createAdminClient();

  // 1. Default org-wide
  const { data: profile } = await (admin.from('projects') as any)
    .select('org_id').eq('id', projectId).single();
  if (!profile?.org_id) return [];

  const { data: defaults } = await (admin.from('master_unit_conversion') as any)
    .select('*').eq('org_id', profile.org_id);

  // 2. Override project
  const { data: overrides } = await (admin.from('project_unit_conversion_overrides') as any)
    .select('*').eq('project_id', projectId);

  // 3. Merge by key (from_unit, to_unit, material_type)
  const map: Record<string, any> = {};
  (defaults || []).forEach((d: any) => {
    const key = `${d.from_unit}|${d.to_unit}|${d.material_type || ''}`;
    map[key] = { ...d, has_override: false };
  });
  (overrides || []).forEach((o: any) => {
    const key = `${o.from_unit}|${o.to_unit}|${o.material_type || ''}`;
    map[key] = { ...o, has_override: true };
  });

  return Object.values(map);
}

// ============================================================
// Convert nilai dari satuan asli ke satuan target
// ============================================================
export function convertUnit(
  value: number,
  fromUnit: string,
  toUnit: string,
  materialType: string | null,
  conversions: any[]
): { value: number; factor: number; found: boolean } {
  if (fromUnit === toUnit) return { value, factor: 1, found: true };

  const match = conversions.find(c =>
    c.from_unit === fromUnit &&
    c.to_unit === toUnit &&
    (c.material_type === materialType || c.material_type === null)
  );

  if (!match) return { value: NaN, factor: 0, found: false };
  return { value: value * Number(match.factor), factor: Number(match.factor), found: true };
}

// ============================================================
// Normalize unit untuk resource: target standar
// ============================================================
export function getNormalizedUnit(hsdCategory: string, hsdName: string, hsdUnit: string): { unit: string; material: string | null } {
  // Upah → OH
  if (hsdCategory === 'Upah') return { unit: 'OH', material: 'tenaga' };
  // Alat → Jam
  if (hsdCategory === 'Alat') return { unit: 'Jam', material: null };

  // Bahan → deteksi material type dari nama
  const name = hsdName.toLowerCase();
  if (name.includes('pasir')) return { unit: 'm3', material: 'pasir' };
  if (name.includes('timbunan') || name.includes('tanah urug')) return { unit: 'm3', material: 'timbunan' };
  if (name.includes('chipping') || name.includes('split') || name.includes('kerikil')) return { unit: 'm3', material: 'batu_chipping' };
  if (name.includes('semen') || name.includes('portland') || name.includes('pc')) return { unit: 'kg', material: 'semen' };  // PC native kg
  if (name.includes('batu') || name.includes('kerakal') || name.includes('coble')) return { unit: 'm3', material: 'batu_chipping' };
  if (hsdUnit === 'liter') return { unit: 'liter', material: null };

  // Default: pakai unit asli
  return { unit: hsdUnit, material: null };
}