// ============================================================================
// IMPORT RAB TYPES (Fase 8.f)
// ============================================================================

export interface ParsedRABRow {
  no: number;
  wbs_code: string;           // "1", "1.1", "2.1" (dari kolom A/B)
  uraian: string;             // Deskripsi pekerjaan (kolom C)
  satuan: string;             // unit, m3, kg, dll
  volume: number;
  harga_satuan: number;       // H (Rp)
  pajak_pct: number;          // I (%)
  harga_plus_pajak: number;   // J
  jumlah_harga: number;       // K
  ahsp_code: string;          // Link AHSP
  outline_level: number;      // 1, 2, 3 (dari dots di wbs_code)
}

export interface ParsedRABResult {
  sheetName: string;
  rows: ParsedRABRow[];
  total: number;
  errors: string[];
  warnings: string[];
}

export interface AHSPMatch {
  ahsp_id: string;
  ahsp_code: string;
  description: string;
  confidence: number;         // 0-1
  source: 'code' | 'fuzzy' | 'none';
}

export interface ImportRABOptions {
  overwrite: boolean;
}