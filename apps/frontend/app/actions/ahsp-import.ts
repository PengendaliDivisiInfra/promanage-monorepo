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
  harsat?: number;      // Harga Satuan — dipakai untuk auto-create HSD jika nama tidak match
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
export async function importAHSPFromRows(
  rows: ImportAHSPRow[],
  opts?: { mode?: 'master' | 'working'; projectId?: string }
): Promise<ImportResult> {
  const mode = opts?.mode || 'master';
  const projectId = opts?.projectId || null;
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

    // GUARD: working copy butuh projectId + akses verifikasi
    if (mode === 'working') {
      if (!projectId) {
        return { ...result, errors: [{ row: 0, message: 'Import working copy butuh projectId' }] };
      }
      const { assertProjectAccess } = await import('@/lib/auth/project-access');
      const access = await assertProjectAccess(user.id, projectId, 'member');
      if (!access.ok) {
        return { ...result, errors: [{ row: 0, message: access.error }] };
      }
    }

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
            // MODE-AWARE: master vs working copy
            is_master: mode === 'master',
            is_template: mode === 'master',
            is_normative: false,
            parent_ahsp_id: null,
            ...(mode === 'working' ? {
              working_owner_id: user.id,
              project_id: projectId,
              version: 1,
              related_ahsp_code: null,
            } : {}),
            // audit trail (Fase 8.c.2)
            estimated: isEstimated || false,
            estimated_from: isEstimated ? (r.estimated_from || 'Import file') : null,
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
    let existingQuery = (adminClient.from('master_ahsp') as any)
      .select('ahsp_code')
      .eq('org_id', orgId)
      .in('ahsp_code', codes);
    if (mode === 'working') {
      existingQuery = existingQuery.eq('project_id', projectId).eq('is_master', false);
    } else {
      existingQuery = existingQuery.eq('is_master', true);
    }
    const { data: existingList } = await existingQuery;
    const existingCodes = new Set((existingList || []).map((x: any) => x.ahsp_code));
    result.ahsp_created = codes.filter((c) => !existingCodes.has(c)).length;

    // ----- 3. BULK INSERT/UPSERT master_ahsp (mode-aware)
    // NOTE: unique constraint di DB hanya (org_id, ahsp_code) — TIDAK ADA (org_id, project_id, ahsp_code)
    // Master mode  → upsert by (org_id, ahsp_code) — constraint ada
    // Working mode → manual: delete existing by (project_id, code) lalu insert fresh
    const headers = codes.map((c) => grouped[c].header);
    let upsertErr: any = null;

    if (mode === 'master') {
      const { error } = await (adminClient.from('master_ahsp') as any)
        .upsert(headers, { onConflict: 'org_id,ahsp_code', ignoreDuplicates: false });
      upsertErr = error;
    } else {
      // Working: hapus working copy lama dengan kode sama di project ini (idempotent)
      const { error: delOldErr } = await (adminClient.from('master_ahsp') as any)
        .delete()
        .eq('org_id', orgId)
        .eq('project_id', projectId)
        .eq('is_master', false)
        .in('ahsp_code', codes);
      if (delOldErr) {
        result.errors.push({ row: 0, message: `Delete existing working copies: ${delOldErr.message}` });
        return result;
      }
      // Insert fresh
      const { error } = await (adminClient.from('master_ahsp') as any).insert(headers);
      upsertErr = error;
    }

    if (upsertErr) {
      result.errors.push({ row: 0, message: `Save master_ahsp (${mode}): ${upsertErr.message}` });
      return result;
    }

    // ----- 4. Ambil semua ahsp_id
    let ahspFetchQuery = (adminClient.from('master_ahsp') as any)
      .select('id, ahsp_code')
      .eq('org_id', orgId)
      .in('ahsp_code', codes);
    if (mode === 'working') {
      ahspFetchQuery = ahspFetchQuery.eq('project_id', projectId).eq('is_master', false);
    } else {
      ahspFetchQuery = ahspFetchQuery.eq('is_master', true);
    }
    const { data: ahspList, error: fetchErr } = await ahspFetchQuery;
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
          is_master: mode === 'master',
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
    const hsdNames = [...new Set(rows.map(r => String(r.hsd_code || '').trim().toLowerCase()).filter(Boolean))];

    // Fetch by code OR by name (name match untuk PUPR format)
    const { data: hsdList } = await (adminClient.from('master_hsd') as any)
      .select('id, code, name')
      .or(`org_id.is.null,org_id.eq.${orgId}`)
      .or(`code.in.(${hsdCodes.map((c) => `"${c}"`).join(',') || '""'}),name.ilike.*${(hsdNames[0] || '').replace(/[%_]/g, '\\$&')}*`);

    // Manual map: code + name (lowercase trimmed)
    const hsdByCode: Record<string, string> = {};
    const hsdByName: Record<string, string> = {};
    (hsdList || []).forEach((h: any) => {
      if (h.code) hsdByCode[h.code] = h.id;
      if (h.name) hsdByName[String(h.name).toLowerCase().trim()] = h.id;
    });

    const resolveHSD = (key: string): string | null => {
      if (!key) return null;
      const k = String(key).trim();
      // try exact code
      if (hsdByCode[k]) return hsdByCode[k];
      // try exact name (lowercase)
      const kl = k.toLowerCase();
      if (hsdByName[kl]) return hsdByName[kl];
      // try partial contains
      for (const [name, id] of Object.entries(hsdByName)) {
        if (name.includes(kl) || kl.includes(name)) return id;
      }
      return null;
    };

    // ----- 6b. AUTO-CREATE HSD untuk nama yang belum ada (mode: working)
    // Strategi: kumpulkan semua HSD name unik yang tidak match, insert sekaligus
    // dengan is_project_specific=true + project_id (scoped, TIDAK ganggu Master global).
    const unmatchedMap: Record<string, { name: string; unit: string; category: string; harsat: number }> = {};
    if (mode === 'working') {
      for (const code of codes) {
        for (const c of grouped[code].components) {
          const key = String(c.hsd_code || '').trim();
          if (!key) continue;
          if (resolveHSD(key)) continue; // sudah match
          if (!unmatchedMap[key.toLowerCase()]) {
            unmatchedMap[key.toLowerCase()] = {
              name: key,
              unit: String((c as any).unit || '').trim() || 'unit',
              category: c.component_type, // Upah/Bahan/Alat
              harsat: Number((c as any).harsat) || 0,
            };
          }
        }
      }
    }

    const unmatchedKeys = Object.keys(unmatchedMap);
    if (unmatchedKeys.length > 0) {
      // Generate kode HSD otomatis: prefix L/M/E + timestamp suffix
      const prefixFor = (cat: string) =>
        cat === 'Upah' ? 'L' : cat === 'Bahan' ? 'M' : cat === 'Alat' ? 'E' : 'X';

      // Cek existing kode supaya tidak tabrakan
      const { data: existingCodes } = await (adminClient.from('master_hsd') as any)
        .select('code')
        .or(`org_id.is.null,org_id.eq.${orgId}`)
        .like('code', '%-PUPR-%');
      const codeSet = new Set((existingCodes || []).map((x: any) => x.code));

      const newHsdRows = unmatchedKeys.map((k) => {
        const u = unmatchedMap[k];
        let code = '';
        let n = 1;
        const prefix = prefixFor(u.category);
        do {
          code = `${prefix}-PUPR-${String(n).padStart(3, '0')}`;
          n++;
        } while (codeSet.has(code));
        codeSet.add(code);

        return {
          org_id: orgId,
          code,
          name: u.name,
          unit: u.unit,
          category: u.category,
          base_price: Number((u as any).harsat) || 0,
          actual_price: Number((u as any).harsat) || 0,
          is_project_specific: true,
          project_id: projectId,
          created_by: user.id,
        };
      });

      const { data: insertedHsd, error: insHsdErr } = await (adminClient.from('master_hsd') as any)
        .insert(newHsdRows)
        .select('id, name');

      if (insHsdErr) {
        result.errors.push({ row: 0, message: `Auto-create HSD gagal: ${insHsdErr.message}` });
        return result;
      }

      // Daftarkan ke hsdByName
      (insertedHsd || []).forEach((h: any) => {
        if (h.name) hsdByName[String(h.name).toLowerCase().trim()] = h.id;
      });

      // Update warn
      result.errors.push({
        row: 0,
        message: `INFO: ${unmatchedKeys.length} HSD baru dibuat sebagai project-specific (harga Rp 0, perlu diisi manual di /hsd)`,
      });
    }

    // ----- 7. Build components array
    const componentRows: any[] = [];
    for (const code of codes) {
      const ahspId = codeToId[code];
      if (!ahspId) continue;
      for (const c of grouped[code].components) {
        const hsdId = resolveHSD(String(c.hsd_code).trim());
        if (!hsdId) {
          result.errors.push({ row: 0, message: `[${code}] HSD "${c.hsd_code}" tidak bisa di-resolve setelah auto-create` });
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