import * as XLSX from 'xlsx';
// ============================================================================
// PARSER RAB EXCEL -> ParsedRABRow[]
// Fase 8.f Ã¢â‚¬â€ auto-detect sheet utama + deteksi hierarki via dots
// ============================================================================

import type { ParsedRABRow, ParsedRABResult } from './types';


/**
 * Parse angka dengan format Indonesia (1.234.567,89)
 */
function parseNumber(v: any): number {
  if (typeof v === 'number') return v;
  if (v === null || v === undefined || v === '') return 0;

  let s = String(v).trim();

  // Kalau ada formula error (#REF!, #VALUE!, dll) -> 0
  if (s.startsWith('#')) return 0;

  // Handle format ID: titik = thousand, koma = decimal
  // Contoh: "54450000,00" -> 54450000.00
  //         "337.482.700.000" -> 337482700000
  //         "1,5" -> 1.5
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    // "1.234,56" -> thousand=dot, decimal=comma
    const dotIdx = s.lastIndexOf('.');
    const commaIdx = s.lastIndexOf(',');
    if (commaIdx > dotIdx) {
      // format ID: 1.234,56
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // format EN: 1,234.56
      s = s.replace(/,/g, '');
    }
  } else if (hasComma && !hasDot) {
    // Cuma ada koma: bisa decimal (1,5) atau thousand (1,234)?
    // Heuristic: kalau ada 2+ digit setelah koma -> decimal
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasDot && !hasComma) {
    // Cuma ada titik: thousand (1.234) atau decimal (1.5)?
    const parts = s.split('.');
    if (parts.length === 2 && parts[1].length <= 2) {
      // anggap decimal (1.5)
      // no-op
    } else {
      // anggap thousand (1.234.567)
      s = s.replace(/\./g, '');
    }
  }

  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

/**
 * Deteksi outline level dari wbs_code dengan dots.
 *   "1"     -> level 1
 *   "1.1"   -> level 2
 *   "1.1.1" -> level 3
 */
function detectOutlineLevel(wbs_code: string): number {
  if (!wbs_code) return 1;
  const parts = wbs_code.split('.').filter(p => p.trim().length > 0);
  return Math.max(1, Math.min(parts.length, 5)); // cap 5 level
}

/**
 * Cari baris header (yang punya "No" + "Uraian" + "Satuan" + "Volume")
 */
function findHeaderRow(rows: any[][]): number {
  const maxScan = Math.min(30, rows.length);
  for (let i = 0; i < maxScan; i++) {
    const r = rows[i] || [];
    const joined = r.map(x => String(x || '').toLowerCase()).join('|');
    if (
      joined.includes('uraian') &&
      joined.includes('satuan') &&
      joined.includes('volume') &&
      (joined.includes('no') || joined.includes('harga'))
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * Cari sheet utama (yang punya header RAB di 30 baris pertama)
 */
function findMainSheet(wb: XLSX.WorkBook): { name: string; rows: any[][] } | null {
  // Priority: cari nama yang mengandung "kantong" / "rab" / "dkh" dulu
  const priorityNames = wb.SheetNames.filter(n => {
    const l = n.toLowerCase();
    return l.includes('kantong') || l.includes('dkh') || l.includes('rab');
  });
  const otherNames = wb.SheetNames.filter(n => !priorityNames.includes(n));

  for (const name of [...priorityNames, ...otherNames]) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (findHeaderRow(rows) >= 0) {
      return { name, rows };
    }
  }
  return null;
}

/**
 * Parse Excel RAB -> ParsedRABResult
 */
export async function parseRABExcel(buffer: ArrayBuffer): Promise<ParsedRABResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const XLSX = await import('xlsx');
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(buffer, { type: 'array' });
  } catch (err: any) {
    return {
      sheetName: '',
      rows: [],
      total: 0,
      errors: [`Gagal membaca file Excel: ${err.message}`],
      warnings: [],
    };
  }

  const main = findMainSheet(wb);
  if (!main) {
    return {
      sheetName: '',
      rows: [],
      total: 0,
      errors: ['Tidak dapat menemukan sheet RAB. Pastikan ada sheet dengan header "No | Uraian | Satuan | Volume".'],
      warnings: [],
    };
  }

  const { name: sheetName, rows } = main;
  const headerIdx = findHeaderRow(rows);

  // Setelah header, biasanya ada baris numbering (1 2 3 4) lalu baru data
  // Skip 1-2 baris setelah header kalau isinya cuma angka
  let dataStartIdx = headerIdx + 1;
  for (let i = headerIdx + 1; i < Math.min(headerIdx + 4, rows.length); i++) {
    const r = rows[i] || [];
    const joined = r.map(x => String(x || '').trim()).join('');
    // Kalau isinya cuma angka 1-9 dan kosong -> itu baris numbering, skip
    if (/^[1-9\s]*$/.test(joined) && joined.length > 0 && joined.length < 30) {
      dataStartIdx = i + 1;
    } else {
      break;
    }
  }

  const parsedRows: ParsedRABRow[] = [];
  const seenWbs = new Set<string>();

  for (let i = dataStartIdx; i < rows.length; i++) {
    const r = rows[i] || [];

    // Cari uraian di kolom yang paling mungkin (C = idx 2, fallback D = idx 3)
    let uraian = String(r[2] || '').trim();
    if (!uraian) uraian = String(r[3] || '').trim();

    if (!uraian) continue;
    const uraianLower = uraian.toLowerCase();

    // Skip baris footer
    if (
      uraianLower.includes('jumlah harga') ||
      uraianLower.includes('dibulatkan') ||
      uraianLower.includes('terbilang') ||
      uraianLower.includes('ppn') ||
      uraianLower.includes('surabaya,') ||
      uraianLower.includes('pt. bangun') ||
      uraianLower.includes('direktur') ||
      uraianLower.includes('disetujui') ||
      uraianLower.includes('diperiksa') ||
      uraianLower.includes('dibuat oleh')
    ) {
      continue;
    }

    // Ambil no dari kolom B (idx 1). Kalau bukan angka, skip.
    const noRaw = r[1];
    const no = typeof noRaw === 'number' ? noRaw : parseNumber(noRaw);
    if (!no || no <= 0) continue;

    // Volume di kolom G (idx 6)
    const volume = parseNumber(r[6]);

    // Satuan di kolom F (idx 5)
    const satuan = String(r[5] || '').trim();

    // Harga satuan H (idx 7)
    const harga_satuan = parseNumber(r[7]);

    // Pajak % I (idx 8) Ã¢â‚¬â€ biasanya 11
    const pajak_pct = parseNumber(r[8]);

    // Harga + Pajak J (idx 9)
    let harga_plus_pajak = parseNumber(r[9]);
    if (!harga_plus_pajak && harga_satuan) {
      harga_plus_pajak = harga_satuan * (1 + pajak_pct / 100);
    }

    // Jumlah Harga K (idx 10)
    let jumlah_harga = parseNumber(r[10]);
    if (!jumlah_harga && volume && harga_plus_pajak) {
      jumlah_harga = volume * harga_plus_pajak;
    }

    // Kode AHSP dari kolom A (idx 0)
    const ahsp_code = String(r[0] || '').trim();

    // WBS code: pakai no sebagai string (bisa juga dari kolom A kalau ada dots)
    let wbs_code = String(no);
    // Kalau kolom A punya format WBS dengan dots (e.g. "1.1"), pakai itu
    if (ahsp_code && /^\d+(\.\d+)+$/.test(ahsp_code)) {
      wbs_code = ahsp_code;
    }

    // Hindari duplikat wbs
    if (seenWbs.has(wbs_code)) {
      warnings.push(`Baris ${i + 1}: WBS "${wbs_code}" duplikat, skip`);
      continue;
    }
    seenWbs.add(wbs_code);

    parsedRows.push({
      no,
      wbs_code,
      uraian,
      satuan,
      volume,
      harga_satuan,
      pajak_pct,
      harga_plus_pajak,
      jumlah_harga,
      ahsp_code,
      outline_level: detectOutlineLevel(wbs_code),
    });
  }

  if (parsedRows.length === 0) {
    errors.push('Tidak ada baris data RAB yang bisa di-parse.');
  }

  const total = parsedRows.reduce((sum, r) => sum + r.jumlah_harga, 0);

  return {
    sheetName,
    rows: parsedRows,
    total,
    errors,
    warnings,
  };
}

