import type { Task } from '@/lib/supabase/tasks';

// ── Export: Column definitions ─────────────────────────────────
export interface ExportColumn {
  key: string;
  header: string;
  getValue: (t: Task) => string | number | boolean | null;
}

export const EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'ID',         header: 'ID',              getValue: (t) => t.task_code },
  { key: 'WBS',        header: 'WBS',             getValue: (t) => t.wbs || '' },
  { key: 'OutlineLevel', header: 'OutlineLevel',  getValue: (t) => t.outline_level || 1 },
  { key: 'Name',       header: 'Task Name',       getValue: (t) => t.name },
  { key: 'Duration',   header: 'Duration',        getValue: (t) => t.duration_days || 0 },
  { key: 'Start',      header: 'Start',           getValue: (t) => t.start_date || '' },
  { key: 'Finish',     header: 'Finish',          getValue: (t) => t.finish_date || '' },
  { key: 'Progress',   header: 'Progress',        getValue: (t) => t.progress_pct || 0 },
  { key: 'Priority',   header: 'Priority',        getValue: (t) => t.priority || 'medium' },
  { key: 'Tags',       header: 'Tags',            getValue: (t) => (t.tags || []).join(', ') },
  { key: 'Assignee',   header: 'Assignee',        getValue: (t) => t.assignee || '' },
  { key: 'Cost',       header: 'Cost',            getValue: (t) => t.cost || 0 },
  { key: 'ActualCost', header: 'ActualCost',      getValue: (t) => t.actual_cost || 0 },
  { key: 'Milestone',  header: 'Milestone',       getValue: (t) => t.is_milestone ? 'Yes' : 'No' },
  { key: 'Critical',   header: 'Critical',        getValue: (t) => t.is_critical ? 'Yes' : 'No' },
  { key: 'Summary',    header: 'Summary',         getValue: (t) => t.is_summary ? 'Yes' : 'No' },
  { key: 'ScheduleMode', header: 'ScheduleMode',  getValue: (t) => t.schedule_mode || 'auto' },
  { key: 'Constraint', header: 'Constraint',      getValue: (t) => t.constraint_type || 'ASAP' },
  { key: 'Notes',      header: 'Notes',           getValue: (t) => t.notes || '' },
];

// ── Import: Header aliases (case-insensitive fuzzy match) ─────
export const HEADER_ALIASES: Record<string, string[]> = {
  task_code:      ['id', 'taskid', 'task id', 'kode', 'code', 'kode task'],
  wbs:            ['wbs', 'wbs code', 'kode wbs'],
  outline_level:  ['outlinelevel', 'outline level', 'level'],
  name:           ['name', 'task name', 'nama', 'nama task', 'taskname', 'uraian'],
  duration_days:  ['duration', 'dur', 'durasi', 'duration_days'],
  start_date:     ['start', 'start date', 'tanggal mulai', 'tgl mulai', 'startdate'],
  finish_date:    ['finish', 'finish date', 'tanggal selesai', 'tgl selesai', 'end', 'enddate'],
  progress_pct:   ['progress', 'progres', '%', 'percent', 'persen', '% complete'],
  priority:       ['priority', 'prioritas', 'pri'],
  tags:           ['tags', 'tag', 'label'],
  assignee:       ['assignee', 'pic', 'penanggung jawab', 'pj'],
  cost:           ['cost', 'biaya', 'total cost', 'budget'],
  actual_cost:    ['actualcost', 'actual cost', 'biaya aktual', 'realisasi'],
  is_milestone:   ['milestone', 'ms', 'is milestone'],
  notes:          ['notes', 'catatan', 'keterangan'],
};

export interface ImportRow {
  task_code: string;
  name: string;
  wbs?: string;
  outline_level?: number;
  duration_days?: number;
  start_date?: string;
  finish_date?: string;
  progress_pct?: number;
  priority?: string;
  tags?: string[];
  assignee?: string;
  cost?: number;
  actual_cost?: number;
  is_milestone?: boolean;
  notes?: string;
}

export interface ParsedImport {
  rows: ImportRow[];
  errors: { row: number; message: string }[];
  warnings: { row: number; message: string }[];
  detectedColumns: string[];
  unmatchedColumns: string[];
}

// ── Normalize header untuk fuzzy match ─────────────────────────
function normalizeHeader(h: string): string {
  return String(h || '').toLowerCase().trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function findFieldForHeader(header: string): string | null {
  const norm = normalizeHeader(header);
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.some((a) => normalizeHeader(a) === norm)) return field;
  }
  return null;
}

// ── Date parsing (handle Excel serial, ISO, Indonesian format) ──
function parseDateValue(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;

  // Excel serial date (number)
  if (typeof v === 'number') {
    // Excel epoch: 1900-01-01 (with 1900 leap bug)
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + v * 86400000);
    if (isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  const s = String(v).trim();
  if (!s || s === '-') return null;

  // ISO: 2026-04-27
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  // Indonesian: "27 Apr 2026"
  const months: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6,
    jul: 7, aug: 8, agu: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12,
  };
  const m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const mon = months[m[2].toLowerCase().slice(0, 3)];
    const yr = Number(m[3]);
    if (mon) return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Date object
  try {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  } catch {}

  return null;
}

// ── Number parsing (handle Indonesian format) ─────────────────
function parseNumberValue(v: unknown): number {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return isNaN(v) ? 0 : v;

  let s = String(v).trim();
  if (!s || s === '-') return 0;

  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes('.')) {
    const parts = s.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3)) {
      s = s.replace(/\./g, '');
    }
  }
  s = s.replace(/[^\d.-]/g, '');
  const n = Number(s);
  return isNaN(n) ? 0 : n;
}

function parseBoolValue(v: unknown): boolean {
  return String(v || '').trim().toLowerCase() === 'yes';
}

// ── Main: parse rows → ImportRow[] ────────────────────────────
export function parseImportRows(rawRows: Record<string, unknown>[]): ParsedImport {
  const errors: { row: number; message: string }[] = [];
  const warnings: { row: number; message: string }[] = [];
  const detectedColumns = new Set<string>();
  const unmatchedColumns = new Set<string>();
  const rows: ImportRow[] = [];

  if (!rawRows.length) {
    return { rows: [], errors: [{ row: 0, message: 'File kosong / tidak ada baris data' }], warnings, detectedColumns: [], unmatchedColumns: [] };
  }

  // Map header → field
  const headers = Object.keys(rawRows[0]);
  const fieldMap: Record<string, string> = {};
  headers.forEach((h) => {
    const field = findFieldForHeader(h);
    if (field) {
      fieldMap[h] = field;
      detectedColumns.add(field);
    } else {
      unmatchedColumns.add(h);
    }
  });

  if (!Object.values(fieldMap).includes('task_code')) {
    errors.push({ row: 0, message: 'Kolom "ID" tidak ditemukan. Header harus punya: ID / Task ID / Kode.' });
  }
  if (!Object.values(fieldMap).includes('name')) {
    errors.push({ row: 0, message: 'Kolom "Task Name" tidak ditemukan. Header harus punya: Name / Nama.' });
  }

  if (errors.length) {
    return { rows, errors, warnings, detectedColumns: [...detectedColumns], unmatchedColumns: [...unmatchedColumns] };
  }

  // Track duplicate task_code dalam file
  const seenCodes = new Set<string>();

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 2; // +2 karena header di row 1
    const mapped: Record<string, unknown> = {};
    Object.entries(fieldMap).forEach(([header, field]) => {
      mapped[field] = raw[header];
    });

    const task_code = String(mapped.task_code || '').trim();
    const name = String(mapped.name || '').trim();

    if (!task_code) {
      errors.push({ row: rowNum, message: 'ID kosong' });
      return;
    }
    if (!name) {
      errors.push({ row: rowNum, message: 'Nama task kosong' });
      return;
    }
    if (seenCodes.has(task_code)) {
      warnings.push({ row: rowNum, message: `ID "${task_code}" duplikat dalam file (baris terakhir menang)` });
    }
    seenCodes.add(task_code);

    const wbs = String(mapped.wbs || '').trim().replace(/\.+$/, '').replace(/\.+/g, '.') || undefined;
    const outline_level = wbs ? wbs.split('.').length : 1;

    const tagsRaw = String(mapped.tags || '').trim();
    const tags = tagsRaw ? tagsRaw.split(/[,;]+/).map((t) => t.trim()).filter(Boolean) : [];

    const priority = String(mapped.priority || 'medium').toLowerCase().trim();
    const priorityClean = ['urgent', 'high', 'medium', 'low', 'none'].includes(priority) ? priority : 'medium';

    rows.push({
      task_code,
      name,
      wbs,
      outline_level,
      duration_days: parseNumberValue(mapped.duration_days),
      start_date: parseDateValue(mapped.start_date) || undefined,
      finish_date: parseDateValue(mapped.finish_date) || undefined,
      progress_pct: Math.max(0, Math.min(100, parseNumberValue(mapped.progress_pct))),
      priority: priorityClean,
      tags,
      assignee: String(mapped.assignee || '').trim() || undefined,
      cost: parseNumberValue(mapped.cost),
      actual_cost: parseNumberValue(mapped.actual_cost),
      is_milestone: parseBoolValue(mapped.is_milestone),
      notes: String(mapped.notes || '').trim() || undefined,
    });
  });

  return {
    rows,
    errors,
    warnings,
    detectedColumns: [...detectedColumns],
    unmatchedColumns: [...unmatchedColumns],
  };
}

// ── Export: rows → array of objects (untuk SheetJS) ──────────
export function tasksToExportRows(tasks: Task[]): Record<string, unknown>[] {
  return tasks.map((t) => {
    const row: Record<string, unknown> = {};
    EXPORT_COLUMNS.forEach((col) => {
      row[col.header] = col.getValue(t);
    });
    return row;
  });
}