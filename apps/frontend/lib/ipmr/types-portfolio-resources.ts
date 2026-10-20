// ============================================================
// Portfolio Resource Capacity types (dengan Overallocation detection)
// ============================================================

export interface ResourceFamilyRow {
  family_key: string;
  family_name: string;
  category: string;
  unit: string | null;
  total_units: number;
  total_cost: number;
  project_count: number;
  projects: string[];
  weekly: number[];
  peak_week_idx: number;
  peak_units: number;
  assignment_count: number;
  // NEW: capacity & utilization
  capacity_units: number;
  max_utilization_pct: number;
  is_overallocated: boolean;
  overallocated_months: string[];
}

export interface PortfolioResourceWeek {
  week_start: string;
  week_label: string;
}

export interface ResourceOverAllocationAlert {
  family_key: string;
  family_name: string;
  category: string;
  month_key: string;
  month_label: string;
  utilization_pct: number;
  allocated_units: number;
  capacity_units: number;
  project_breakdown: { project_id: string; project_name: string; units: number; pct: number }[];
}

export interface PortfolioResourceData {
  generated_at: string;
  period_label: string;
  weeks: PortfolioResourceWeek[];
  families: ResourceFamilyRow[];
  by_category: {
    upah: { family_count: number; total_units: number; total_cost: number };
    bahan: { family_count: number; total_units: number; total_cost: number };
    alat: { family_count: number; total_units: number; total_cost: number };
    other: { family_count: number; total_units: number; total_cost: number };
  };
  top_overlap: ResourceFamilyRow[];
  overallocation_alerts: ResourceOverAllocationAlert[];
  overallocation_summary: {
    total_alerts: number;
    families_affected: number;
    worst_utilization_pct: number;
    worst_family_name: string | null;
  };
}