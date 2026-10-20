'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { MAX_OVERHEAD_PCT, MAX_SMKK_PCT } from '@/lib/ahsp/types';
import { logAhspAuditBatch, snapshotAhsp } from '@/lib/audit/logger';

export interface ImportAHSPRow {
  ahsp_code: string;
  description: string;
  unit: string;
  sda_category?: string;
  overhead_pct?: number;
  smkk_pct?: number;
  component_type: 'Bahan' | 'Upah' | 'Alat' | 'INFORMATIONAL';
  hsd_code: string;
  coefficient: number;
  // NEW â€” Fase 8.c.2
  estimated?: boolean;
  estimated_from?: string;
}

export interface ImportResult {
  ok: boolean;
  total: number;
  ahsp_created: number;
  components_added: number;
  estimated_count: number;   // NEW
  verified_count: number;    // NEW
  errors: { row: number; message: string }[];
}

// ============================================================================
// BATCH import â€” ~10 query bulk total.
// Fase 8.c.2: terima AHSP tanpa komponen + simpan flag estimated/estimated_from.
// ============================================================================
export async function importAHSPFromRows(rows: ImportAHSPRow[]): Promise<ImportResult> {
  const result: ImportResult = {
    ok: false,
    total: rows.length,
    ahsp_created: 0,
    components_added: 0,
    estimated_count: 0,
    verified_count: 0,
    errors: [],
  };

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ...result, errors: [{ row: 0, message: 'Not authenticated' }] };

    const adminClient = createAdminClient();
    const { data: profile } = await (adminClient.from('profiles') as any)
      .select('org_id').eq('id', user.id).single();
    if (!profile?.org_id) return { ...result, errors: [{ row: 0, message: 'No organization' }] };

    const orgId = profile.org_id;

    // ----- 1. Group rows by ahsp_code
    const grouped: Record<string, { header: any; components: ImportAHSPRow[] }> = {};
    rows.forEach((r, idx) => {
      const code = String(r.ahsp_code || '').trim();
      if (!code) {
        result.errors.push({ row: idx + 1, message: 'ahsp_code kosong' });
        return;
      }
      if (!grouped[code]) {
        const isEstimated = Boolean(r.estimated);
        grouped[code] = {
          header: {
            org_id: orgId,
            ahsp_code: code,
            description: String(r.description || '').trim(),
            unit: String(r.unit || '').trim(),
            sda_category: r.sda_category || null,
            overhead_pct: Math.min(Number(r.overhead_pct) || 10, MAX_OVERHEAD_PCT),
            smkk_pct: Math.min(Number(r.smkk_pct) || 0, MAX_SMKK_PCT),
            regulation_ref: 'SE DJBK No. 47/SE/Dk/2026',
            is_template: true,
            // NEW â€” audit trail (Fase 8.c.2)
            estimated: isEstimated,
            estimated_from: isEstimated ? (r.estimated_from || null) : null,
          },
          components: [],
        };
        if (isEstimated) result.estimated_count++;
        else result.verified_count++;
      }
      // Skip INFORMATIONAL & baris tanpa hsd_code â€” header tetap dibuat
      const isInformational =
        r.component_type === 'INFORMATIONAL' ||
        !r.hsd_code ||
        !r.component_type;
      if (!isInformational) {
        grouped[code].components.push(r);
      }
    });

    const codes = Object.keys(grouped);
    if (codes.length === 0) {
      result.ok = true;
      return result;
    }

    // ----- 2. Cek existing untuk laporan ahsp_created yang akurat
    const { data: existingList } = await (adminClient.from('master_ahsp') as any)
      .select('ahsp_code')
      .eq('org_id', orgId)
      .in('ahsp_code', codes);
    const existingCodes = new Set((existingList || []).map((x: any) => x.ahsp_code));
    result.ahsp_created = codes.filter((c) => !existingCodes.has(c)).length;

    // ----- 3. BULK UPSERT master_ahsp
    const headers = codes.map((c) => grouped[c].header);
    const { error: upsertErr } = await (adminClient.from('master_ahsp') as any)
      .upsert(headers, { onConflict: 'org_id,ahsp_code', ignoreDuplicates: false });
    if (upsertErr) {
      result.errors.push({ row: 0, message: `Upsert master_ahsp: ${upsertErr.message}` });
      return result;
    }

    // ----- 4. Ambil semua ahsp_id
    const { data: ahspList, error: fetchErr } = await (adminClient.from('master_ahsp') as any)
      .select('id, ahsp_code')
      .eq('org_id', orgId)
      .in('ahsp_code', codes);
    if (fetchErr || !ahspList) {
      result.errors.push({ row: 0, message: `Fetch ahsp_ids: ${fetchErr?.message}` });
      return result;
    }
    const codeToId: Record<string, string> = {};
    (ahspList as any[]).forEach((a) => { codeToId[a.ahsp_code] = a.id; });

    // ----- 4b. Kumpulkan audit items (Fase 8.j) — log per AHSP
    const auditItems: Array<{
      ahspId: string;
      action: 'CREATE';
      changedBy: string;
      oldValue: null;
      newValue: Record<string, unknown>;
    }> = [];
    for (const code of codes) {
      const ahspId = codeToId[code];
      if (!ahspId) continue;
      auditItems.push({
        ahspId,
        action: 'CREATE',
        changedBy: user.id,
        oldValue: null,
        newValue: snapshotAhsp({
          ...grouped[code].header,
          id: ahspId,
          is_master: true,
          is_normative: false,
        }),
      });
    }

    const allAhspIds = Object.values(codeToId);
    if (allAhspIds.length === 0) {
      result.errors.push({ row: 0, message: 'Tidak ada ahsp_id yang didapat setelah upsert' });
      return result;
    }

    // ----- 5. BULK DELETE existing components
    const { error: delErr } = await (adminClient.from('ahsp_components') as any)
      .delete()
      .in('ahsp_id', allAhspIds);
    if (delErr) {
      result.errors.push({ row: 0, message: `Delete existing components: ${delErr.message}` });
      return result;
    }

    // ----- 6. Fetch HSD mapping
    const hsdCodes = [...new Set(rows.map(r => String(r.hsd_code || '').trim()).filter(Boolean))];
    const { data: hsdList } = await (adminClient.from('master_hsd') as any)
      .select('id, code')
      .eq('org_id', orgId)
      .in('code', hsdCodes);
    const hsdMap: Record<string, string> = {};
    (hsdList || []).forEach((h: any) => { hsdMap[h.code] = h.id; });

    // ----- 7. Build components array
    const componentRows: any[] = [];
    for (const code of codes) {
      const ahspId = codeToId[code];
      if (!ahspId) continue;
      for (const c of grouped[code].components) {
        const hsdId = hsdMap[String(c.hsd_code).trim()];
        if (!hsdId) {
          result.errors.push({ row: 0, message: `[${code}] HSD "${c.hsd_code}" tidak ditemukan di master_hsd` });
          continue;
        }
        componentRows.push({
          ahsp_id: ahspId,
          hsd_id: hsdId,
          component_type: c.component_type,
          coefficient: Number(c.coefficient) || 0,
        });
      }
    }

    // ----- 8. BULK INSERT components (chunk 500)
    const CHUNK = 500;
    for (let i = 0; i < componentRows.length; i += CHUNK) {
      const chunk = componentRows.slice(i, i + CHUNK);
      const { error: insErr } = await (adminClient.from('ahsp_components') as any).insert(chunk);
      if (insErr) {
        result.errors.push({
          row: 0,
          message: `Insert components [${i}-${i + chunk.length}]: ${insErr.message}`,
        });
      } else {
        result.components_added += chunk.length;
      }
    }

    // ----- 9. Log audit batch (Fase 8.j)
    if (auditItems.length > 0) {
      logAhspAuditBatch(auditItems);
    }

    result.ok = result.errors.length === 0;
    revalidatePath('/calculator');
    return result;
  } catch (err: any) {
    result.errors.push({ row: 0, message: err.message });
    return result;
  }
}