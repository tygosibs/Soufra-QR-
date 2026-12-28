-- ============================================================================
-- TYGOS Migration 20260101: Row Level Security (RLS) for ALL 28 tygos_* Tables
-- IMPORTANT: Review first and run manually in Supabase SQL Editor.
-- Does NOT alter authentication, profiles, or Google OAuth.
-- Uses existing helper functions from supabase_schema.sql:
--   public.has_restaurant_access(rest_id uuid)
--   public.staff_has_permission(rest_id uuid, perm_key text)
--   public.is_super_admin()
-- ============================================================================

DO $$
DECLARE
  v_table text;
  -- 24 standard operational/ERP tables (restaurant_id-scoped; full access for tenant members)
  v_standard_tables text[] := ARRAY[
    'tygos_accounts',
    'tygos_aggregator_channels',
    'tygos_assets',
    'tygos_auto86_overrides',
    'tygos_catering_events',
    'tygos_crm_campaigns',
    'tygos_haccp_logs',
    'tygos_hotel_rooms',
    'tygos_inventory_items',
    'tygos_journal_entries',
    'tygos_operating_blueprints',
    'tygos_physical_counts',
    'tygos_production_orders',
    'tygos_purchase_orders',
    'tygos_reason_codes',
    'tygos_recipes',
    'tygos_requisitions',
    'tygos_stock_movements',
    'tygos_stock_transfers',
    'tygos_sub_recipes',
    'tygos_suppliers',
    'tygos_treasuries',
    'tygos_treasury_transfers', -- has restaurant_id + branch_id
    'tygos_warehouses',         -- has restaurant_id + branch_id
    'tygos_waste_logs'
  ];
  -- Sensitive HR & Payroll tables (owner, super_admin, or staff with 'payroll' permission)
  v_payroll_tables text[] := ARRAY[
    'tygos_hr_profiles',
    'tygos_payroll_runs'
  ];
BEGIN
  -- 1) Standard tenant-isolated tables (25 tables above + 2 payroll + 1 audit = 28 total)
  FOREACH v_table IN ARRAY v_standard_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon;', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', v_table);

      EXECUTE format('DROP POLICY IF EXISTS "%s_select" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_insert" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_update" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_delete" ON public.%I;', v_table, v_table);

      EXECUTE format(
        'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.has_restaurant_access(restaurant_id));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.has_restaurant_access(restaurant_id));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.has_restaurant_access(restaurant_id)) WITH CHECK (public.has_restaurant_access(restaurant_id));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.has_restaurant_access(restaurant_id));',
        v_table, v_table
      );
    END IF;
  END LOOP;

  -- 2) Sensitive Payroll & HR tables (Owner / Super Admin / staff with 'payroll' permission)
  FOREACH v_table IN ARRAY v_payroll_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon;', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', v_table);

      EXECUTE format('DROP POLICY IF EXISTS "%s_select" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_insert" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_update" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_delete" ON public.%I;', v_table, v_table);

      EXECUTE format(
        'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.staff_has_permission(restaurant_id, ''payroll''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.staff_has_permission(restaurant_id, ''payroll''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.staff_has_permission(restaurant_id, ''payroll'')) WITH CHECK (public.staff_has_permission(restaurant_id, ''payroll''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.staff_has_permission(restaurant_id, ''payroll''));',
        v_table, v_table
      );
    END IF;
  END LOOP;

  -- 3) Immutable Audit Log (tygos_audit_logs): SELECT & INSERT only, NO UPDATE / DELETE
  IF to_regclass('public.tygos_audit_logs') IS NOT NULL THEN
    ALTER TABLE public.tygos_audit_logs ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.tygos_audit_logs FROM anon;
    REVOKE UPDATE, DELETE ON public.tygos_audit_logs FROM authenticated;
    GRANT SELECT, INSERT ON public.tygos_audit_logs TO authenticated;

    DROP POLICY IF EXISTS "tygos_audit_logs_select" ON public.tygos_audit_logs;
    DROP POLICY IF EXISTS "tygos_audit_logs_insert" ON public.tygos_audit_logs;
    DROP POLICY IF EXISTS "tygos_audit_logs_update" ON public.tygos_audit_logs;
    DROP POLICY IF EXISTS "tygos_audit_logs_delete" ON public.tygos_audit_logs;

    CREATE POLICY "tygos_audit_logs_select" ON public.tygos_audit_logs
      FOR SELECT USING (public.has_restaurant_access(restaurant_id));
    CREATE POLICY "tygos_audit_logs_insert" ON public.tygos_audit_logs
      FOR INSERT WITH CHECK (public.has_restaurant_access(restaurant_id));
  END IF;
END;
$$;

-- Verification query (run after applying):
-- SELECT tablename, rowsecurity
-- FROM pg_tables
-- WHERE schemaname = 'public' AND tablename LIKE 'tygos_%'
-- ORDER BY tablename;
