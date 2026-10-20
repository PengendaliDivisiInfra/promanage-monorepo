export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ahsp_audit_log: {
        Row: {
          action: string
          ahsp_id: string
          changed_by: string | null
          created_at: string | null
          id: string
          new_value: Json | null
          old_value: Json | null
        }
        Insert: {
          action: string
          ahsp_id: string
          changed_by?: string | null
          created_at?: string | null
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          action?: string
          ahsp_id?: string
          changed_by?: string | null
          created_at?: string | null
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "ahsp_audit_log_ahsp_id_fkey"
            columns: ["ahsp_id"]
            isOneToOne: false
            referencedRelation: "master_ahsp"
            referencedColumns: ["id"]
          },
        ]
      }
      ahsp_components: {
        Row: {
          ahsp_id: string
          coefficient: number
          component_type: string
          created_at: string | null
          hsd_id: string
          id: string
        }
        Insert: {
          ahsp_id: string
          coefficient?: number
          component_type: string
          created_at?: string | null
          hsd_id: string
          id?: string
        }
        Update: {
          ahsp_id?: string
          coefficient?: number
          component_type?: string
          created_at?: string | null
          hsd_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ahsp_components_ahsp_id_fkey"
            columns: ["ahsp_id"]
            isOneToOne: false
            referencedRelation: "master_ahsp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ahsp_components_hsd_id_fkey"
            columns: ["hsd_id"]
            isOneToOne: false
            referencedRelation: "master_hsd"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          effort_driven: boolean | null
          id: string
          notes: string | null
          over_allocated: boolean | null
          resource_id: string
          task_id: string
          units: number | null
          work_hours: number | null
        }
        Insert: {
          effort_driven?: boolean | null
          id?: string
          notes?: string | null
          over_allocated?: boolean | null
          resource_id: string
          task_id: string
          units?: number | null
          work_hours?: number | null
        }
        Update: {
          effort_driven?: boolean | null
          id?: string
          notes?: string | null
          over_allocated?: boolean | null
          resource_id?: string
          task_id?: string
          units?: number | null
          work_hours?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      baseline_slots: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          project_id: string
          slot: number
          snapshot_data: Json | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          project_id: string
          slot: number
          snapshot_data?: Json | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          project_id?: string
          slot?: number
          snapshot_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "baseline_slots_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "baseline_slots_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      calculator_rows: {
        Row: {
          ahsp_code: string | null
          ahsp_id: string | null
          created_at: string | null
          description: string
          grand_total: number | null
          hsp: number | null
          id: string
          org_id: string
          overhead_amount: number | null
          project_id: string | null
          smkk_amount: number | null
          total_hsp: number | null
          total_price: number
          unit: string
          unit_price: number
          updated_at: string | null
          volume: number
          wbs: string | null
        }
        Insert: {
          ahsp_code?: string | null
          ahsp_id?: string | null
          created_at?: string | null
          description: string
          grand_total?: number | null
          hsp?: number | null
          id?: string
          org_id: string
          overhead_amount?: number | null
          project_id?: string | null
          smkk_amount?: number | null
          total_hsp?: number | null
          total_price?: number
          unit: string
          unit_price?: number
          updated_at?: string | null
          volume?: number
          wbs?: string | null
        }
        Update: {
          ahsp_code?: string | null
          ahsp_id?: string | null
          created_at?: string | null
          description?: string
          grand_total?: number | null
          hsp?: number | null
          id?: string
          org_id?: string
          overhead_amount?: number | null
          project_id?: string | null
          smkk_amount?: number | null
          total_hsp?: number | null
          total_price?: number
          unit?: string
          unit_price?: number
          updated_at?: string | null
          volume?: number
          wbs?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calculator_rows_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculator_rows_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      hsd_alat_detail: {
        Row: {
          created_at: string | null
          depreciation: number | null
          efficiency_factor: number | null
          fuel: number | null
          helper_wage: number | null
          hours_per_year: number | null
          hsd_id: string
          id: string
          insurance: number | null
          maintenance: number | null
          notes: string | null
          oil: number | null
          operator_wage: number | null
          tax: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          depreciation?: number | null
          efficiency_factor?: number | null
          fuel?: number | null
          helper_wage?: number | null
          hours_per_year?: number | null
          hsd_id: string
          id?: string
          insurance?: number | null
          maintenance?: number | null
          notes?: string | null
          oil?: number | null
          operator_wage?: number | null
          tax?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          depreciation?: number | null
          efficiency_factor?: number | null
          fuel?: number | null
          helper_wage?: number | null
          hours_per_year?: number | null
          hsd_id?: string
          id?: string
          insurance?: number | null
          maintenance?: number | null
          notes?: string | null
          oil?: number | null
          operator_wage?: number | null
          tax?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hsd_alat_detail_hsd_id_fkey"
            columns: ["hsd_id"]
            isOneToOne: true
            referencedRelation: "master_hsd"
            referencedColumns: ["id"]
          },
        ]
      }
      hsd_log: {
        Row: {
          action: string
          calc_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          project_id: string | null
          task_id: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          calc_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          project_id?: string | null
          task_id?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          calc_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          project_id?: string | null
          task_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hsd_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hsd_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lookahead_readiness: {
        Row: {
          alat_ready: boolean | null
          id: string
          material_ready: boolean | null
          notes: string | null
          task_id: string
          tenaga_ready: boolean | null
          updated_at: string | null
          volume: number | null
        }
        Insert: {
          alat_ready?: boolean | null
          id?: string
          material_ready?: boolean | null
          notes?: string | null
          task_id: string
          tenaga_ready?: boolean | null
          updated_at?: string | null
          volume?: number | null
        }
        Update: {
          alat_ready?: boolean | null
          id?: string
          material_ready?: boolean | null
          notes?: string | null
          task_id?: string
          tenaga_ready?: boolean | null
          updated_at?: string | null
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lookahead_readiness_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      master_ahsp: {
        Row: {
          ahsp_code: string
          created_at: string | null
          description: string
          id: string
          is_template: boolean | null
          notes: string | null
          org_id: string
          overhead_pct: number | null
          regulation_ref: string | null
          sda_category: string | null
          smkk_pct: number | null
          unit: string
          updated_at: string | null
          version: number | null
        }
        Insert: {
          ahsp_code: string
          created_at?: string | null
          description: string
          id?: string
          is_template?: boolean | null
          notes?: string | null
          org_id: string
          overhead_pct?: number | null
          regulation_ref?: string | null
          sda_category?: string | null
          smkk_pct?: number | null
          unit: string
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          ahsp_code?: string
          created_at?: string | null
          description?: string
          id?: string
          is_template?: boolean | null
          notes?: string | null
          org_id?: string
          overhead_pct?: number | null
          regulation_ref?: string | null
          sda_category?: string | null
          smkk_pct?: number | null
          unit?: string
          updated_at?: string | null
          version?: number | null
        }
        Relationships: []
      }
      master_hsd: {
        Row: {
          actual_price: number
          base_price: number
          category: string
          code: string
          created_at: string | null
          id: string
          name: string
          org_id: string
          unit: string
          updated_at: string | null
        }
        Insert: {
          actual_price?: number
          base_price?: number
          category: string
          code: string
          created_at?: string | null
          id?: string
          name: string
          org_id: string
          unit: string
          updated_at?: string | null
        }
        Update: {
          actual_price?: number
          base_price?: number
          category?: string
          code?: string
          created_at?: string | null
          id?: string
          name?: string
          org_id?: string
          unit?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "master_hsd_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      master_kategori_sda: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          org_id: string
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          org_id: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          org_id?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      organizations: {
        Row: {
          created_at: string | null
          id: string
          name: string
          plan: string
          slug: string
          trial_ends_at: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          plan?: string
          slug: string
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          plan?: string
          slug?: string
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string
          full_name: string | null
          id: string
          org_id: string | null
          role: string
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email: string
          full_name?: string | null
          id: string
          org_id?: string | null
          role?: string
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string
          full_name?: string | null
          id?: string
          org_id?: string | null
          role?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          code: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          hours_per_day: number | null
          id: string
          name: string
          org_id: string
          project_finish: string | null
          project_start: string | null
          start_date: string | null
          status: string | null
          status_date: string | null
          updated_at: string | null
          work_days: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          hours_per_day?: number | null
          id?: string
          name: string
          org_id: string
          project_finish?: string | null
          project_start?: string | null
          start_date?: string | null
          status?: string | null
          status_date?: string | null
          updated_at?: string | null
          work_days?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          hours_per_day?: number | null
          id?: string
          name?: string
          org_id?: string
          project_finish?: string | null
          project_start?: string | null
          start_date?: string | null
          status?: string | null
          status_date?: string | null
          updated_at?: string | null
          work_days?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          accrue_at: string | null
          base_calendar: string | null
          code: string | null
          cost_per_use: number | null
          created_at: string | null
          group_name: string | null
          id: string
          initials: string | null
          is_ahsp_generated: boolean | null
          material: string | null
          max_units: number | null
          name: string
          ovt_rate: number | null
          project_id: string
          resource_code: string | null
          std_rate: number | null
          type: string
          unit: string | null
          updated_at: string | null
        }
        Insert: {
          accrue_at?: string | null
          base_calendar?: string | null
          code?: string | null
          cost_per_use?: number | null
          created_at?: string | null
          group_name?: string | null
          id?: string
          initials?: string | null
          is_ahsp_generated?: boolean | null
          material?: string | null
          max_units?: number | null
          name: string
          ovt_rate?: number | null
          project_id: string
          resource_code?: string | null
          std_rate?: number | null
          type?: string
          unit?: string | null
          updated_at?: string | null
        }
        Update: {
          accrue_at?: string | null
          base_calendar?: string | null
          code?: string | null
          cost_per_use?: number | null
          created_at?: string | null
          group_name?: string | null
          id?: string
          initials?: string | null
          is_ahsp_generated?: boolean | null
          material?: string | null
          max_units?: number | null
          name?: string
          ovt_rate?: number | null
          project_id?: string
          resource_code?: string | null
          std_rate?: number | null
          type?: string
          unit?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          id: string
          lag_days: number | null
          predecessor_id: string
          task_id: string
          type: string
        }
        Insert: {
          id?: string
          lag_days?: number | null
          predecessor_id: string
          task_id: string
          type?: string
        }
        Update: {
          id?: string
          lag_days?: number | null
          predecessor_id?: string
          task_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_predecessor_id_fkey"
            columns: ["predecessor_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          actual_cost: number | null
          assignee: string | null
          baseline_cost: number | null
          baseline_finish: string | null
          baseline_start: string | null
          constraint_date: string | null
          constraint_type: string | null
          cost: number | null
          created_at: string | null
          deadline: string | null
          dependencies: string[] | null
          duration_days: number | null
          early_finish: number | null
          early_start: number | null
          ef_days: number | null
          es_days: number | null
          finish_date: string | null
          free_slack: number | null
          id: string
          is_active: boolean | null
          is_critical: boolean | null
          is_milestone: boolean | null
          is_summary: boolean | null
          late_finish: number | null
          late_start: number | null
          lf_days: number | null
          ls_days: number | null
          manual_finish: string | null
          manual_start: string | null
          name: string
          notes: string | null
          outline_level: number | null
          parent_task_id: string | null
          physical_progress_pct: number | null
          priority: string | null
          progress_pct: number | null
          project_id: string
          schedule_mode: string | null
          slack_days: number | null
          start_date: string | null
          tags: string[] | null
          task_code: string
          total_slack: number | null
          updated_at: string | null
          wbs: string | null
          wbs_description: string | null
        }
        Insert: {
          actual_cost?: number | null
          assignee?: string | null
          baseline_cost?: number | null
          baseline_finish?: string | null
          baseline_start?: string | null
          constraint_date?: string | null
          constraint_type?: string | null
          cost?: number | null
          created_at?: string | null
          deadline?: string | null
          dependencies?: string[] | null
          duration_days?: number | null
          early_finish?: number | null
          early_start?: number | null
          ef_days?: number | null
          es_days?: number | null
          finish_date?: string | null
          free_slack?: number | null
          id?: string
          is_active?: boolean | null
          is_critical?: boolean | null
          is_milestone?: boolean | null
          is_summary?: boolean | null
          late_finish?: number | null
          late_start?: number | null
          lf_days?: number | null
          ls_days?: number | null
          manual_finish?: string | null
          manual_start?: string | null
          name: string
          notes?: string | null
          outline_level?: number | null
          parent_task_id?: string | null
          physical_progress_pct?: number | null
          priority?: string | null
          progress_pct?: number | null
          project_id: string
          schedule_mode?: string | null
          slack_days?: number | null
          start_date?: string | null
          tags?: string[] | null
          task_code: string
          total_slack?: number | null
          updated_at?: string | null
          wbs?: string | null
          wbs_description?: string | null
        }
        Update: {
          actual_cost?: number | null
          assignee?: string | null
          baseline_cost?: number | null
          baseline_finish?: string | null
          baseline_start?: string | null
          constraint_date?: string | null
          constraint_type?: string | null
          cost?: number | null
          created_at?: string | null
          deadline?: string | null
          dependencies?: string[] | null
          duration_days?: number | null
          early_finish?: number | null
          early_start?: number | null
          ef_days?: number | null
          es_days?: number | null
          finish_date?: string | null
          free_slack?: number | null
          id?: string
          is_active?: boolean | null
          is_critical?: boolean | null
          is_milestone?: boolean | null
          is_summary?: boolean | null
          late_finish?: number | null
          late_start?: number | null
          lf_days?: number | null
          ls_days?: number | null
          manual_finish?: string | null
          manual_start?: string | null
          name?: string
          notes?: string | null
          outline_level?: number | null
          parent_task_id?: string | null
          physical_progress_pct?: number | null
          priority?: string | null
          progress_pct?: number | null
          project_id?: string
          schedule_mode?: string | null
          slack_days?: number | null
          start_date?: string | null
          tags?: string[] | null
          task_code?: string
          total_slack?: number | null
          updated_at?: string | null
          wbs?: string | null
          wbs_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      user_org_id: { Args: never; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
