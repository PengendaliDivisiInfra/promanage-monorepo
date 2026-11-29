-- ============================================================================
-- Migration: Enterprise RBAC & Strict RLS Policies (Idempotent)
-- Menyelaraskan RLS PostgreSQL dengan model Role:
--   Super Admin (profiles.is_super_admin) > Project Owner > Project Member > Viewer
-- ============================================================================

-- 1. Helper functions (SECURITY DEFINER untuk mencegah rekursi RLS)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.has_project_role(p_project_id uuid, p_min_role text DEFAULT 'viewer')
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.projects p
      WHERE p.id = p_project_id
        AND p.created_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.project_members pm
      WHERE pm.project_id = p_project_id
        AND pm.user_id = auth.uid()
        AND (
          CASE pm.role
            WHEN 'owner'  THEN 3
            WHEN 'member' THEN 2
            WHEN 'viewer' THEN 1
            ELSE 0
          END
        ) >= (
          CASE p_min_role
            WHEN 'owner'  THEN 3
            WHEN 'member' THEN 2
            WHEN 'viewer' THEN 1
            ELSE 99
          END
        )
    );
$$;

-- 2. Tabel PROJECTS (kolaborasi tim + super admin + creator)
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN (SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.projects', r.policyname);
  END LOOP;
END $$;

CREATE POLICY "projects_select_member_or_superadmin"
  ON public.projects FOR SELECT
  USING (public.has_project_role(id, 'viewer'));

CREATE POLICY "projects_insert_authenticated"
  ON public.projects FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (created_by = auth.uid() OR public.is_super_admin()));

CREATE POLICY "projects_update_owner_or_superadmin"
  ON public.projects FOR UPDATE
  USING (public.has_project_role(id, 'owner'))
  WITH CHECK (public.has_project_role(id, 'owner'));

CREATE POLICY "projects_delete_owner_or_superadmin"
  ON public.projects FOR DELETE
  USING (public.has_project_role(id, 'owner'));

-- 3. Tabel PROJECT_MEMBERS
DO $$
DECLARE r RECORD;
BEGIN
  IF to_regclass('public.project_members') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.project_members FORCE ROW LEVEL SECURITY';
    FOR r IN (SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'project_members') LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.project_members', r.policyname);
    END LOOP;

    EXECUTE 'CREATE POLICY "pm_select" ON public.project_members FOR SELECT USING (user_id = auth.uid() OR public.has_project_role(project_id, ''viewer''))';
    EXECUTE 'CREATE POLICY "pm_manage" ON public.project_members FOR ALL USING (public.has_project_role(project_id, ''owner'')) WITH CHECK (public.has_project_role(project_id, ''owner''))';
  END IF;
END $$;

-- 4. Tabel operasional berbasis project_id (Viewer=Read, Member=Write)
DO $$
DECLARE
  tbl text;
  r RECORD;
  target_tables text[] := ARRAY[
    'tasks',
    'task_resources',
    'assignments',
    'project_indirect_costs',
    'daily_targets',
    'project_calendar',
    'pompa_simulasi',
    'variance_narratives',
    'baseline_change_log',
    'generated_reports'
  ];
BEGIN
  FOREACH tbl IN ARRAY target_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL AND EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'project_id'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);

      FOR r IN (SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl) LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', r.policyname, tbl);
      END LOOP;

      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (public.has_project_role(project_id, ''viewer''))', tbl || '_select', tbl);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (public.has_project_role(project_id, ''member''))', tbl || '_insert', tbl);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE USING (public.has_project_role(project_id, ''member'')) WITH CHECK (public.has_project_role(project_id, ''member''))', tbl || '_update', tbl);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE USING (public.has_project_role(project_id, ''member''))', tbl || '_delete', tbl);
    END IF;
  END LOOP;
END $$;

-- 5. Tabel EVM_SNAPSHOTS (Read=Viewer, Write/Freeze=Owner)
DO $$
DECLARE r RECORD;
BEGIN
  IF to_regclass('public.evm_snapshots') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.evm_snapshots ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.evm_snapshots FORCE ROW LEVEL SECURITY';
    FOR r IN (SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'evm_snapshots') LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.evm_snapshots', r.policyname);
    END LOOP;

    EXECUTE 'CREATE POLICY "evm_snap_select" ON public.evm_snapshots FOR SELECT USING (public.has_project_role(project_id, ''viewer''))';
    EXECUTE 'CREATE POLICY "evm_snap_manage" ON public.evm_snapshots FOR ALL USING (public.has_project_role(project_id, ''owner'')) WITH CHECK (public.has_project_role(project_id, ''owner''))';
  END IF;
END $$;