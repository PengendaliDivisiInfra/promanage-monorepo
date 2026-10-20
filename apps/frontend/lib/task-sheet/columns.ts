// Task Sheet — editable column definitions + parsers.
// Shared client/server. NO 'use server'.

export type SheetCellType = 'text' | 'int' | 'number' | 'date' | 'enum';

export interface SheetColumn {
  id: string;
  label: string;
  type: SheetCellType;
  readOnly?: boolean;
  enumOptions?: string[];
  min?: number;
  max?: number;
  step?: number;
}

// Order MUST match the visible column order in TaskSheet.tsx
export const SHEET_COLUMNS: SheetColumn[] = [
  { id: 'task_code', label: 'ID', type: 'text', readOnly: true },
  { id: 'wbs', label: 'WBS', type: 'text', readOnly: true },
  { id: 'name', label: 'Task Name', type: 'text' },
  { id: 'ahsp_code', label: 'AHSP', type: 'text', readOnly: true },
  { id: 'volume', label: 'Volume', type: 'number', min: 0, step: 0.01 },
  { id: 'duration_days', label: 'Durasi', type: 'int', min: 0, max: 3650, step: 1 },
  { id: 'start_date', label: 'Start', type: 'date' },
  { id: 'finish_date', label: 'Finish', type: 'date' },
  { id: 'actual_start_date', label: 'Act Start', type: 'date' },
  { id: 'actual_finish_date', label: 'Act Finish', type: 'date' },
  { id: 'actual_cost', label: 'Cost Lap', type: 'number', min: 0, step: 1 },
  { id: 'progress_pct', label: 'Progress %', type: 'number', min: 0, max: 100, step: 1 },
  { id: 'priority', label: 'Priority', type: 'enum', enumOptions: ['urgent', 'high', 'medium', 'low', 'none'] },
  { id: 'assignee', label: 'Assignee', type: 'text' },
  { id: 'total_cost', label: 'Cost (RAB)', type: 'number', readOnly: true },
  { id: 'total_actual_cost', label: 'Actual (RAP)', type: 'number', readOnly: true },
  { id: 'var_cost', label: 'Delta RAB', type: 'number', readOnly: true },
  { id: 'actions', label: 'Aksi', type: 'text', readOnly: true },
];

export const EDITABLE_COLUMN_IDS = SHEET_COLUMNS.filter((c) => !c.readOnly).map((c) => c.id);

export function getColumn(colId: string | null | undefined): SheetColumn | undefined {
  if (!colId) return undefined;
  return SHEET_COLUMNS.find((c) => c.id === colId);
}

export function getColumnIndex(colId: string | null | undefined): number {
  if (!colId) return -1;
  return SHEET_COLUMNS.findIndex((c) => c.id === colId);
}

// Excel-style column letter: 0=A, 1=B, ..., 25=Z, 26=AA
export function colLetter(idx: number): string {
  if (idx < 0) return '?';
  let s = '';
  let n = idx;
  while (n >= 0) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function normalizeDate(s: string): string | null {
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

export type ParseResult = { ok: true; value: any } | { ok: false; reason: string };

export function parseCellValue(col: SheetColumn, raw: string): ParseResult {
  const s = (raw ?? '').toString().trim();
  if (s === '' || s === '-') return { ok: true, value: null };

  if (col.type === 'int') {
    const n = parseInt(s.replace(/[^\d-]/g, ''), 10);
    if (!isFinite(n)) return { ok: false, reason: `Bukan angka: "${raw}"` };
    let v = n;
    if (col.min != null && v < col.min) v = col.min;
    if (col.max != null && v > col.max) v = col.max;
    return { ok: true, value: v };
  }
  if (col.type === 'number') {
    const cleaned = s.replace(/[^\d.,-]/g, '').replace(/,/g, '.');
    const n = parseFloat(cleaned);
    if (!isFinite(n)) return { ok: false, reason: `Bukan angka: "${raw}"` };
    let v = n;
    if (col.min != null && v < col.min) v = col.min;
    if (col.max != null && v > col.max) v = col.max;
    return { ok: true, value: v };
  }
  if (col.type === 'date') {
    const v = normalizeDate(s);
    if (!v) return { ok: false, reason: `Tanggal tidak valid: "${raw}"` };
    return { ok: true, value: v };
  }
  if (col.type === 'enum') {
    const lower = s.toLowerCase();
    const found = (col.enumOptions || []).find((o) => o.toLowerCase() === lower);
    if (!found) return { ok: false, reason: `"${raw}" bukan nilai valid (${(col.enumOptions || []).join(', ')})` };
    return { ok: true, value: found };
  }
  return { ok: true, value: s };
}

// Parse clipboard TSV into a 2D array. Trailing blank lines dropped.
export function parseTsv(text: string): string[][] {
  const clean = (text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = clean.split('\n');
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.map((line) => line.split('\t'));
}