-- ============================================================================
-- TYGOS Migration 20260101 (Corrected): Row Level Security for ALL 28 tygos_* Tables
-- IMPORTANT: Review carefully and run manually in Supabase SQL Editor.
-- Changes vs v1:
--   - Replaced non-existent 'payroll' permission with real 'canManageStaff'
--   - Split financial tables (tygos_journal_entries, tygos_accounts,
--     tygos_treasuries, tygos_treasury_transfers) out of v_standard_tables
--     into v_finance_tables with least-privilege permissions:
--       SELECT: canViewShiftReports
--       WRITE (journal_entries / accounts): canSettleChecks
--       WRITE (treasuries / treasury_transfers): canAddDrawerExpenses
--   - Audit log (tygos_audit_logs): SELECT + INSERT only (immutable)
-- Total tables covered: 21 standard + 4 finance + 2 payroll + 1 audit = 28.
-- ============================================================================

DO $$
DECLARE
  v_table text;
  -- 21 standard operational/ERP tables (restaurant_id-scoped; tenant members)
  v_standard_tables text[] := ARRAY[
    'tygos_aggregator_channels',
    'tygos_assets',
    'tygos_auto86_overrides',
    'tygos_catering_events',
    'tygos_crm_campaigns',
    'tygos_haccp_logs',
    'tygos_hotel_rooms',
    'tygos_inventory_items',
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
    'tygos_warehouses',         -- has restaurant_id + branch_id
    'tygos_waste_logs'
  ];
  -- 2 HR & Payroll tables (Owner / Super Admin / staff with 'canManageStaff')
  v_payroll_tables text[] := ARRAY[
    'tygos_hr_profiles',
    'tygos_payroll_runs'
  ];
  -- 4 Financial tables (strict RBAC: SELECT = canViewShiftReports)
  v_finance_journal_tables text[] := ARRAY[
    'tygos_journal_entries',
    'tygos_accounts'
  ];
  v_finance_treasury_tables text[] := ARRAY[
    'tygos_treasuries',
    'tygos_treasury_transfers'  -- has restaurant_id + branch_id
  ];
BEGIN
  -- 1) Standard tenant-isolated tables (21)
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

  -- 2) Financial Ledger & Accounts (2): SELECT = canViewShiftReports, WRITE = canSettleChecks
  FOREACH v_table IN ARRAY v_finance_journal_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon;', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', v_table);

      EXECUTE format('DROP POLICY IF EXISTS "%s_select" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_insert" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_update" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_delete" ON public.%I;', v_table, v_table);

      EXECUTE format(
        'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.staff_has_permission(restaurant_id, ''canViewShiftReports''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.staff_has_permission(restaurant_id, ''canSettleChecks''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.staff_has_permission(restaurant_id, ''canSettleChecks'')) WITH CHECK (public.staff_has_permission(restaurant_id, ''canSettleChecks''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.staff_has_permission(restaurant_id, ''canSettleChecks''));',
        v_table, v_table
      );
    END IF;
  END LOOP;

  -- 3) Treasuries & Treasury Transfers (2): SELECT = canViewShiftReports, WRITE = canAddDrawerExpenses
  FOREACH v_table IN ARRAY v_finance_treasury_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon;', v_table);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', v_table);

      EXECUTE format('DROP POLICY IF EXISTS "%s_select" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_insert" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_update" ON public.%I;', v_table, v_table);
      EXECUTE format('DROP POLICY IF EXISTS "%s_delete" ON public.%I;', v_table, v_table);

      EXECUTE format(
        'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.staff_has_permission(restaurant_id, ''canViewShiftReports''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.staff_has_permission(restaurant_id, ''canAddDrawerExpenses''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.staff_has_permission(restaurant_id, ''canAddDrawerExpenses'')) WITH CHECK (public.staff_has_permission(restaurant_id, ''canAddDrawerExpenses''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.staff_has_permission(restaurant_id, ''canAddDrawerExpenses''));',
        v_table, v_table
      );
    END IF;
  END LOOP;

  -- 4) Payroll & HR tables (2): Owner / Super Admin / staff with real 'canManageStaff' permission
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
        'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.staff_has_permission(restaurant_id, ''canManageStaff''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.staff_has_permission(restaurant_id, ''canManageStaff''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.staff_has_permission(restaurant_id, ''canManageStaff'')) WITH CHECK (public.staff_has_permission(restaurant_id, ''canManageStaff''));',
        v_table, v_table
      );
      EXECUTE format(
        'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.staff_has_permission(restaurant_id, ''canManageStaff''));',
        v_table, v_table
      );
    END IF;
  END LOOP;

  -- 5) Immutable Audit Log (1): tygos_audit_logs (SELECT & INSERT only; NO UPDATE / DELETE)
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

-- Verification queries:
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'tygos_%' ORDER BY tablename;
-- SELECT public.staff_has_permission('<rest_id>'::uuid, 'canManageStaff');
