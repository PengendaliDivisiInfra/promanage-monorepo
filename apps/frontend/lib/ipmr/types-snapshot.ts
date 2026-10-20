// ============================================================
// IPMR Snapshot Freeze types
// ============================================================

export interface EvmSnapshotRow {
  id: string;
  project_id: string;
  month_key: string;
  ev: number;
  pv: number;
  ac: number;
  spi: number;
  cpi: number | null;
  is_frozen: boolean;
  frozen_at: string | null;
  frozen_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SnapshotListData {
  project: {
    id: string;
    name: string;
    code: string;
  };
  rows: EvmSnapshotRow[];
  current_month: string;
  frozen_count: number;
  total_count: number;
}

export interface FreezeResult {
  ok: boolean;
  error?: string;
}