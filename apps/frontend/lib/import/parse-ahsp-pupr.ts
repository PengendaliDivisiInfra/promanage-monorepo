// ============================================================================
// PARSE AHSP FORMAT PUPR — dari Excel layout blok vertikal
// Deteksi: cell berisi "Kode Analisa"
// Output: PUPRParsedAHSP[] -> dikonversi ke ImportAHSPRow[] di dialog
// ============================================================================

import * as XLSX from 'xlsx';

export interface PUPRComponent {
  component_type: 'Upah' | 'Bahan' | 'Alat';
  name: string;
  unit: string;
  coefficient: number;
  unit_price: number;
  total_price: number;
}

export interface PUPRParsedAHSP {
  ahsp_code: string;
  description: string;
  unit: string;
  components: PUPRComponent[];
  biaya_umum_pct: number;
  keuntungan_pct: number;
  total_A: number;
  total_B: number;
  total_C: number;
  total_D: number;
  total_F: number;
}

export interface PUPRParseResult {
  format: 'pupr' | 'long';
  ahsp_list: PUPRParsedAHSP[];
  errors: string[];
  warnings: string[];
  sheets_scanned: string[];
}

// ---------- helpers ----------
function num(v: any): number {
  if (typeof v === 'number') return isNaN(v) ? 0 : v;
  if (v === null || v === undefined || v === '') return 0;
  let s = String(v).trim().replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function isEmptyRow(r: any[]): boolean {
  return !r || r.every((c) => c === '' || c === null || c === undefined);
}

function rowJoined(r: any[]): string {
  return (r || []).map((c) => String(c || '').toLowerCase().trim()).join(' | ');
}

function nextNonLabelValue(row: any[]): string {
  for (let k = 1; k < row.length; k++) {
    const v = String(row[k] || '').trim();
    if (v) return v;
  }
  return '';
}

// ---------- block parser ----------
function parseBlock(rows: any[][], startIdx: number): PUPRParsedAHSP | null {
  const block: PUPRParsedAHSP = {
    ahsp_code: '',
    description: '',
    unit: '',
    components: [],
    biaya_umum_pct: 0,
    keuntungan_pct: 0,
    total_A: 0, total_B: 0, total_C: 0, total_D: 0, total_F: 0,
  };

  // scan header (next 12 rows) untuk kode, nama, satuan
  const headerEnd = Math.min(startIdx + 12, rows.length);
  for (let i = startIdx; i < headerEnd; i++) {
    const r = rows[i] || [];
    const j = rowJoined(r);

    if (j.includes('kode analisa') && !block.ahsp_code) {
      const code = nextNonLabelValue(r);
      if (code) block.ahsp_code = code;
    }
    if (j.includes('nama pekerjaan') && !block.description) {
      const name = nextNonLabelValue(r);
      if (name) block.description = name;
    }
    // Satuan: hindari baris yang juga mengandung 'koefisien' (itu header tabel)
    if (j.includes('satuan') && !j.includes('koefisien') && !block.unit) {
      const u = nextNonLabelValue(r);
      if (u) block.unit = u;
    }
    if (block.ahsp_code && block.description && block.unit) break;
  }

  // cari header tabel komponen
  let compStart = -1;
  for (let i = startIdx; i < Math.min(startIdx + 30, rows.length); i++) {
    const r = rows[i] || [];
    const j = rowJoined(r);
    if (j.includes('komponen') && j.includes('koefisien')) {
      compStart = i + 1;
      break;
    }
  }
  if (compStart < 0) return null;

  // parse baris komponen
  let section: 'Upah' | 'Bahan' | 'Alat' | null = null;
  let i = compStart;
  while (i < rows.length) {
    const r = rows[i] || [];
    if (isEmptyRow(r)) { i++; continue; }

    const colA = String(r[0] || '').trim();
    const colB = String(r[1] || '').trim();
    const colC = String(r[2] || '').trim();
    const colD = r[3];
    const colE = r[4];
    const colF = r[5];
    const j = rowJoined(r);

    // stop: blok berikutnya
    if (j.includes('kode analisa')) break;

    // stop: F. HARGA SATUAN PEKERJAAN
    if (/^f\.\s*harga satuan/i.test(colB)) {
      block.total_F = num(colF);
      break;
    }

    // section markers (di col B atau col A)
    if (/^a\.\s*tenaga/i.test(colB) || /^a\.\s*tenaga/i.test(colA)) { section = 'Upah'; i++; continue; }
    if (/^b\.\s*bahan/i.test(colB) || /^b\.\s*bahan/i.test(colA)) { section = 'Bahan'; i++; continue; }
    if (/^c\.\s*peralatan/i.test(colB) || /^c\.\s*peralatan/i.test(colA)) { section = 'Alat'; i++; continue; }

    // subtotal / total rows
    if (/^jumlah harga tenaga$/i.test(colB)) { block.total_A = num(colF); i++; continue; }
    if (/^jumlah harga bahan$/i.test(colB)) { block.total_B = num(colF); i++; continue; }
    if (/^jumlah harga peralatan$/i.test(colB)) { block.total_C = num(colF); i++; continue; }
    if (/^d\.\s*jumlah harga/i.test(colB) || /^jumlah harga tenaga,\s*bahan/i.test(colB)) {
      block.total_D = num(colF); i++; continue;
    }
    if (/^e\.\s*biaya umum/i.test(colB)) { block.biaya_umum_pct = num(colD); i++; continue; }
    if (/^keuntungan/i.test(colB)) { block.keuntungan_pct = num(colD); i++; continue; }

    // komponen row
    if (section && colB && !/^[A-F]\./i.test(colB) && !/^jumlah harga/i.test(colB)) {
      const coef = num(colD);
      const price = num(colE);
      if (coef > 0 || price > 0) {
        block.components.push({
          component_type: section,
          name: colB,
          unit: colC,
          coefficient: coef,
          unit_price: price,
          total_price: num(colF),
        });
      }
    }
    i++;
  }

  if (!block.description) return null;
  if (block.components.length === 0) return null;
  if (!block.ahsp_code) {
    // generate fallback code
    block.ahsp_code = 'PUPR-' + Date.now().toString(36).toUpperCase();
  }
  return block;
}

// ---------- main parser ----------
export function parseAHSPPupr(buffer: ArrayBuffer): PUPRParseResult {
  const result: PUPRParseResult = {
    format: 'long',
    ahsp_list: [],
    errors: [],
    warnings: [],
    sheets_scanned: [],
  };

  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(buffer, { type: 'array' });
  } catch (e: any) {
    result.errors.push('Gagal baca file: ' + (e?.message || 'unknown'));
    return result;
  }

  let detected = false;
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    result.sheets_scanned.push(sheetName);

    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

    // scan untuk "kode analisa" marker
    let skipUntilIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      if (i < skipUntilIdx) continue;
      const r = rows[i] || [];
      const j = rowJoined(r);
      if (!j.includes('kode analisa')) continue;

      detected = true;
      const block = parseBlock(rows, i);
      if (block) {
        result.ahsp_list.push(block);
      }
      // cari batas blok berikutnya untuk skip
      for (let k = i + 1; k < rows.length; k++) {
        const jj = rowJoined(rows[k] || []);
        if (jj.includes('kode analisa')) {
          skipUntilIdx = k;
          break;
        }
      }
      if (skipUntilIdx < 0) skipUntilIdx = rows.length;
    }
  }

  if (detected) {
    result.format = 'pupr';
    if (result.ahsp_list.length === 0) {
      result.errors.push('Format PUPR terdeteksi tapi tidak ada blok valid yang ter-parse. Cek struktur file.');
    }
  }
  return result;
}