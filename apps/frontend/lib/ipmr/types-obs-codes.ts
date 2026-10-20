// ============================================================
// OBS Code Bulk-Assign types
// ============================================================

export interface ObsTaskRow {
  id: string;
  wbs: string | null;
  name: string;
  outline_level: number;
  is_summary: boolean;
  obs_code: string | null;
  obs_name: string | null;
  cam_name: string | null; // <--- Tambahan untuk ANSI-EIA-748
}

export interface DistinctObsCode {
  obs_code: string;
  obs_name: string | null;
  task_count: number;
}

export interface BulkAssignInput {
  project_id: string;
  task_ids: string[];
  obs_code: string;
  obs_name: string | null;
  cam_name: string | null; // <--- Tambahan untuk ANSI-EIA-748
}

export interface ObsAssignStats {
  total: number;
  assigned: number;
  unassigned: number;
}