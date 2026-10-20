// ============================================================================
// MATCH RAB URAIAN -> Master AHSP (Fase 8.f — hybrid 3-tier)
// 1. Exact by ahsp_code
// 2. Fuzzy by uraian description (token overlap)
// 3. None (manual)
// ============================================================================

import type { AHSPMatch } from './types';

interface MasterAHSP {
  id: string;
  ahsp_code: string;
  description: string;
}

/**
 * Tokenize: lowercase, split by non-alphanumeric, filter short tokens.
 */
function tokenize(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\u00C0-\u024F]+/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 3)
  );
}

/**
 * Match uraian RAB ke master_ahsp list.
 * Priority:
 *  1. exact by ahsp_code (kalau ada)
 *  2. fuzzy by description (token overlap >= 50%)
 */
export function matchAHSP(
  uraian: string,
  ahsp_code: string | null | undefined,
  masterAHSP: MasterAHSP[]
): AHSPMatch | null {
  // === Tier 1: exact by ahsp_code ===
  if (ahsp_code) {
    const code = ahsp_code.trim().toLowerCase();
    const exact = masterAHSP.find(a => a.ahsp_code.toLowerCase() === code);
    if (exact) {
      return {
        ahsp_id: exact.id,
        ahsp_code: exact.ahsp_code,
        description: exact.description,
        confidence: 1.0,
        source: 'code',
      };
    }
  }

  // === Tier 2: fuzzy by description ===
  if (!uraian) return null;
  const needle = uraian.toLowerCase().trim();
  const needleTokens = tokenize(needle);
  if (needleTokens.size === 0) return null;

  let bestMatch: MasterAHSP | null = null;
  let bestScore = 0;

  for (const ahsp of masterAHSP) {
    const desc = ahsp.description.toLowerCase();

    // Quick: kalau salah satu mengandung yang lain -> confidence tinggi
    if (desc.includes(needle) || needle.includes(desc)) {
      return {
        ahsp_id: ahsp.id,
        ahsp_code: ahsp.ahsp_code,
        description: ahsp.description,
        confidence: 0.95,
        source: 'fuzzy',
      };
    }

    // Token overlap
    const descTokens = tokenize(desc);
    if (descTokens.size === 0) continue;

    let overlap = 0;
    for (const t of needleTokens) {
      if (descTokens.has(t)) overlap++;
    }

    const score = overlap / needleTokens.size;
    if (score > bestScore) {
      bestScore = score;
      bestMatch = ahsp;
    }
  }

  if (bestMatch && bestScore >= 0.5) {
    return {
      ahsp_id: bestMatch.id,
      ahsp_code: bestMatch.ahsp_code,
      description: bestMatch.description,
      confidence: bestScore,
      source: 'fuzzy',
    };
  }

  return null;
}

/**
 * Batch match untuk banyak rows sekaligus.
 * Return map: wbs_code -> AHSPMatch | null
 */
export function matchAHSPBatch(
  rows: { wbs_code: string; uraian: string; ahsp_code: string }[],
  masterAHSP: MasterAHSP[]
): Record<string, AHSPMatch | null> {
  const result: Record<string, AHSPMatch | null> = {};
  for (const row of rows) {
    result[row.wbs_code] = matchAHSP(row.uraian, row.ahsp_code, masterAHSP);
  }
  return result;
}