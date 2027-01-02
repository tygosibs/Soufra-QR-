import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { isRecoveryHandoffActive } from './recoveryHandoff';

export const SUPER_ADMIN_EMAIL = 'tygosibs@gmail.com';
export const PRIMARY_SUPER_ADMIN_EMAILS = ['tygosibs@gmail.com'] as const;
export const DELEGATED_SUPER_ADMIN_EMAILS = ['cruch.ropes@gmail.com'] as const;

export type PlatformAdminRole =
  | 'primary_super_admin'
  | 'super_admin'
  | 'supervisor'
  | 'admin';

export type PlatformAdminPermissionKey =
  | 'home'
  | 'restaurants'
  | 'turnkey_onboarding'
  | 'platform_analytics'
  | 'tygos_cms'
  | 'landing_studio'
  | 'theme_studio'
  | 'cms_branding'
  | 'cms_navigation'
  | 'governance'
  | 'sql_and_links'
  | 'sanfor_brain'
  | 'platform_team'
  | 'can_manage_venues'
  | 'can_manage_billing'
  | 'can_unlock_orders';

export type PlatformAdminPermissions = Partial<Record<PlatformAdminPermissionKey, boolean>>;

export interface PlatformAdminRecord {
  id: string;
  email: string;
  fullName: string;
  role: PlatformAdminRole;
  isProtected: boolean;
  isActive: boolean;
  permissions: PlatformAdminPermissions;
  notes?: string;
  appointedByEmail?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const PLATFORM_ADMIN_ROLE_RANK: Record<PlatformAdminRole, number> = {
  primary_super_admin: 100,
  super_admin: 90,
  supervisor: 60,
  admin: 40,
};

export const PLATFORM_ADMIN_PERMISSION_META: Array<{
  key: PlatformAdminPermissionKey;
  group: 'sections' | 'actions';
  ar: string;
  en: string;
}> = [
  { key: 'home', group: 'sections', ar: 'لوحة البطاقات الرئيسية', en: 'Admin Cards Hub' },
  { key: 'restaurants', group: 'sections', ar: 'المنشآت والحسابات المسجلة', en: 'Venues & Accounts' },
  { key: 'turnkey_onboarding', group: 'sections', ar: 'تأسيس منشأة من ملف القائمة', en: 'Turnkey Onboarding' },
  { key: 'platform_analytics', group: 'sections', ar: 'التقارير الشاملة ومراقبة المنشآت', en: 'Platform Analytics' },
  { key: 'tygos_cms', group: 'sections', ar: 'إدارة الوحدات الثمانية والمساعد', en: 'Units & Assistant CMS' },
  { key: 'landing_studio', group: 'sections', ar: 'استوديو واجهات الهبوط والعرض', en: 'Landing Studio' },
  { key: 'theme_studio', group: 'sections', ar: 'استوديو تصميم قوالب القوائم', en: 'Menu Theme Studio' },
  { key: 'cms_branding', group: 'sections', ar: 'الشعار ونصوص الواجهة', en: 'Branding & Hero Copy' },
  { key: 'cms_navigation', group: 'sections', ar: 'ترتيب الشاشات والقوائم', en: 'Screens & Navigation' },
  { key: 'governance', group: 'sections', ar: 'الرقابة والأكواد الترويجية', en: 'Governance & Promos' },
  { key: 'sql_and_links', group: 'sections', ar: 'قاعدة البيانات وروابط التشغيل', en: 'Database & Live Links' },
  { key: 'sanfor_brain', group: 'sections', ar: 'قاعدة معرفة المساعد الذكي', en: 'Assistant Knowledge Base' },
  { key: 'platform_team', group: 'actions', ar: 'إدارة فريق المنصة (أدمن/مشرف)', en: 'Manage Platform Team' },
  { key: 'can_manage_venues', group: 'actions', ar: 'إنشاء/إيقاف/تعديل المنشآت', en: 'Create/Suspend Venues' },
  { key: 'can_manage_billing', group: 'actions', ar: 'إدارة الباقات والأكواد الترويجية', en: 'Manage Plans & Promos' },
  { key: 'can_unlock_orders', group: 'actions', ar: 'فك قفل الطلبات المغلقة', en: 'Unlock Closed Orders' },
];

export const FULL_PLATFORM_ADMIN_PERMISSIONS: Record<PlatformAdminPermissionKey, boolean> = {
  home: true,
  restaurants: true,
  turnkey_onboarding: true,
  platform_analytics: true,
  tygos_cms: true,
  landing_studio: true,
  theme_studio: true,
  cms_branding: true,
  cms_navigation: true,
  governance: true,
  sql_and_links: true,
  sanfor_brain: true,
  platform_team: true,
  can_manage_venues: true,
  can_manage_billing: true,
  can_unlock_orders: true,
};

export const DEFAULT_SUPERVISOR_PERMISSIONS: PlatformAdminPermissions = {
  home: true,
  restaurants: true,
  turnkey_onboarding: true,
  platform_analytics: true,
  tygos_cms: true,
  landing_studio: false,
  theme_studio: true,
  cms_branding: false,
  cms_navigation: false,
  governance: true,
  sql_and_links: false,
  sanfor_brain: true,
  platform_team: false,
  can_manage_venues: true,
  can_manage_billing: false,
  can_unlock_orders: false,
};

export const DEFAULT_ADMIN_PERMISSIONS: PlatformAdminPermissions = {
  home: true,
  restaurants: true,
  turnkey_onboarding: false,
  platform_analytics: true,
  tygos_cms: false,
  landing_studio: false,
  theme_studio: false,
  cms_branding: false,
  cms_navigation: false,
  governance: false,
  sql_and_links: false,
  sanfor_brain: false,
  platform_team: false,
  can_manage_venues: false,
  can_manage_billing: false,
  can_unlock_orders: false,
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 20,
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: !isRecoveryHandoffActive(),
      },
    })
  : null;

export function isPrimarySuperAdminEmail(email?: string | null): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;
  return PRIMARY_SUPER_ADMIN_EMAILS.some((e) => e.toLowerCase() === normalized);
}

export function isDelegatedSuperAdminEmail(email?: string | null): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;
  return DELEGATED_SUPER_ADMIN_EMAILS.some((e) => e.toLowerCase() === normalized);
}

export function isSuperAdminEmail(email?: string | null): boolean {
  return isPrimarySuperAdminEmail(email) || isDelegatedSuperAdminEmail(email);
}

export function isUuid(value?: string | null): boolean {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value.trim(),
      ),
  );
}

export function isPermissionDeniedError(message?: string | null, code?: string | null): boolean {
  const m = (message || '').toLowerCase();
  return code === '42501' || m.includes('permission denied');
}

export const SUPABASE_QUICK_GRANT_SQL = `-- TYGOS (تايجوس): Safe Self-Healing Permissions & Branch Table Fix
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
-- Note: Table-level GRANTs to authenticated are intentionally gated by RLS policies.
-- Run supabase/migrations/20260101_tygos_rls.sql to enforce tenant isolation on all 28 tygos_* tables.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;

DO $$
DECLARE
  t text;
BEGIN
  IF to_regclass('public.restaurants') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_name text NOT NULL DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_phone text NOT NULL DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_email text NOT NULL DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_birth_date text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS birthday_notify_days_before smallint NOT NULL DEFAULT 2';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS daily_hall_assignments jsonb NOT NULL DEFAULT ''[]''::jsonb';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_type text NOT NULL DEFAULT ''restaurant''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_prefix text NOT NULL DEFAULT ''RE''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_serial integer';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_code text';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS branches jsonb NOT NULL DEFAULT ''[]''::jsonb';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS subscribed_units jsonb NOT NULL DEFAULT ''["soufra","salaty","taklefy","hesabaty","fareeqy","amelai","kayan","alqayed"]''::jsonb';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS salaty_ui_style text NOT NULL DEFAULT ''navy_cream''';

    EXECUTE $ddl$
      CREATE TABLE IF NOT EXISTS public.restaurant_branches (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
        name_ar text NOT NULL,
        name_en text DEFAULT '',
        phone text DEFAULT '',
        address text DEFAULT '',
        menu_slug text DEFAULT '',
        is_main boolean NOT NULL DEFAULT false,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    $ddl$;

    EXECUTE 'ALTER TABLE public.restaurant_branches ADD COLUMN IF NOT EXISTS menu_slug text DEFAULT ''''';
    EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurant_branches_menu_slug ON public.restaurant_branches (lower(menu_slug)) WHERE menu_slug IS NOT NULL AND menu_slug <> ''''';
    EXECUTE 'ALTER TABLE public.restaurant_branches ENABLE ROW LEVEL SECURITY';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.restaurant_branches TO authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "restaurants_owner_insert" ON public.restaurants';
    EXECUTE 'CREATE POLICY "restaurants_owner_insert" ON public.restaurants FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND (owner_id = auth.uid() OR public.is_super_admin()))';
  END IF;

  IF to_regclass('public.menu_categories') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.menu_categories ADD COLUMN IF NOT EXISTS image_url text DEFAULT ''''';
  END IF;

  IF to_regclass('public.menu_items') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS disabled_branch_ids text[] NOT NULL DEFAULT ARRAY[]::text[]';
    EXECUTE 'ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false';
  END IF;

  IF to_regclass('public.prep_stations') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.prep_stations DROP CONSTRAINT IF EXISTS prep_stations_screen_type_check';
    EXECUTE 'ALTER TABLE public.prep_stations ADD CONSTRAINT prep_stations_screen_type_check CHECK (screen_type IN (''prep'',''captain'',''cashier''))';
  END IF;

  IF to_regclass('public.restaurants') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS table_overdue_minutes integer NOT NULL DEFAULT 120';
  END IF;

  IF to_regclass('public.restaurant_tables') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.restaurant_tables ADD COLUMN IF NOT EXISTS occupied_since timestamptz';
  END IF;

  IF to_regclass('public.staff_members') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS branch_id text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS branch_name text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS birth_date text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.staff_members DROP CONSTRAINT IF EXISTS staff_members_role_check';
    EXECUTE 'ALTER TABLE public.staff_members ADD CONSTRAINT staff_members_role_check CHECK (role IN (''owner'',''general_manager'',''manager'',''branch_manager'',''accountant'',''hall_manager'',''cashier'',''kitchen'',''bar'',''pastry'',''captain'',''host'',''station_staff'',''custom''))';
  END IF;

  IF to_regclass('public.orders') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS branch_id text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS branch_name text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cash_received numeric(12,2)';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS change_given numeric(12,2)';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS change_rounding_diff numeric(12,2) NOT NULL DEFAULT 0';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS reopened_by text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS reopen_reason text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS audit_logs jsonb NOT NULL DEFAULT ''[]''::jsonb';
  END IF;

  IF to_regclass('public.order_items') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS guest_name text DEFAULT ''''';
  END IF;

  IF to_regclass('public.shifts') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS branch_id text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS branch_name text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS drawer_diff_total numeric(12,2) NOT NULL DEFAULT 0';
    EXECUTE 'ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS net_cash_to_remit numeric(12,2) NOT NULL DEFAULT 0';
  END IF;

  IF to_regclass('public.drawer_expenses') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.drawer_expenses ADD COLUMN IF NOT EXISTS branch_id text DEFAULT ''''';
  END IF;

  IF to_regclass('public.service_calls') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.service_calls DROP CONSTRAINT IF EXISTS service_calls_call_type_check';
    EXECUTE 'ALTER TABLE public.service_calls ADD CONSTRAINT service_calls_call_type_check CHECK (call_type IN (''call_waiter'',''clean_table'',''request_napkins'',''request_bill_cash'',''request_bill_card'',''cutlery_water''))';
  END IF;

  FOREACH t IN ARRAY ARRAY[
    'platform_settings','platform_promo_codes','restaurants','restaurant_branches',
    'custom_themes','prep_stations','halls','restaurant_tables','menu_categories',
    'menu_items','menu_offers','restaurant_promo_codes','table_sessions'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT ON public.%I TO anon;', t);
    END IF;
  END LOOP;

  -- Note: Direct anon INSERT/UPDATE on operational tables is intentionally removed.
  -- Guest writes must go through SECURITY DEFINER RPCs (guest_submit_order,
  -- guest_create_service_call, upsert_guest_customer).
  -- Run supabase/migrations/20260103_guest_and_anon_hardening.sql to revoke legacy grants.

  IF to_regclass('public.menu_offers') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS promo_code text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS discount_percent numeric(5,2) DEFAULT 0';
    EXECUTE 'ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS target_phone text DEFAULT ''''';
  END IF;

  IF to_regclass('public.customers') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS favorite_item_ids text[] NOT NULL DEFAULT ARRAY[]::text[]';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS last_order_items jsonb NOT NULL DEFAULT ''[]''::jsonb';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS branch_id text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS branch_name text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS birth_date text DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS dine_in_count integer NOT NULL DEFAULT 0';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS pickup_count integer NOT NULL DEFAULT 0';
    EXECUTE 'ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS delivery_count integer NOT NULL DEFAULT 0';
  END IF;

  IF to_regclass('public.platform_settings') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS owner_birthday_notify_days_before smallint NOT NULL DEFAULT 2';
    EXECUTE 'ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS platform_logo_url text DEFAULT ''''';
  END IF;

  -- thermal_print_jobs is strictly authenticated + service_role only.
  IF to_regclass('public.thermal_print_jobs') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.thermal_print_jobs TO authenticated;';
  END IF;
END;
$$;

-- Staff Portal SECURITY DEFINER workspace sync RPCs (run full supabase_schema.sql if missing)
CREATE OR REPLACE FUNCTION public.is_verified_portal_staff(p_rest_id uuid, p_staff_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members s
    WHERE s.id = p_staff_id
      AND s.restaurant_id = p_rest_id
      AND s.is_active = true
      AND (s.suspended_type = '' OR (s.suspended_type = 'timed' AND s.suspended_until IS NOT NULL AND s.suspended_until <= now()))
  ) OR public.has_restaurant_access(p_rest_id);
$$;

CREATE OR REPLACE FUNCTION public.staff_load_workspace(p_rest_id uuid, p_staff_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'tables', coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM public.restaurant_tables t WHERE t.restaurant_id = p_rest_id), '[]'::jsonb),
    'halls', coalesce((SELECT jsonb_agg(to_jsonb(h)) FROM public.halls h WHERE h.restaurant_id = p_rest_id), '[]'::jsonb),
    'shifts', coalesce((SELECT jsonb_agg(to_jsonb(sh) ORDER BY sh.started_at DESC) FROM public.shifts sh WHERE sh.restaurant_id = p_rest_id), '[]'::jsonb),
    'expenses', coalesce((SELECT jsonb_agg(to_jsonb(ex) ORDER BY ex.created_at DESC) FROM public.drawer_expenses ex WHERE ex.restaurant_id = p_rest_id), '[]'::jsonb),
    'orders', coalesce((
      SELECT jsonb_agg(
        to_jsonb(o) || jsonb_build_object(
          'items', coalesce((SELECT jsonb_agg(to_jsonb(oi)) FROM public.order_items oi WHERE oi.order_id = o.id), '[]'::jsonb)
        )
        ORDER BY o.created_at DESC
      )
      FROM public.orders o WHERE o.restaurant_id = p_rest_id
    ), '[]'::jsonb),
    'serviceCalls', coalesce((SELECT jsonb_agg(to_jsonb(sc) ORDER BY sc.created_at DESC) FROM public.service_calls sc WHERE sc.restaurant_id = p_rest_id), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_upsert_order(p_rest_id uuid, p_staff_id uuid, p_order jsonb, p_items jsonb DEFAULT '[]'::jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_item jsonb;
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN false;
  END IF;

  v_order_id := coalesce(NULLIF(p_order ->> 'id', '')::uuid, gen_random_uuid());

  INSERT INTO public.orders (
    id, restaurant_id, order_number, customer_name, customer_phone, order_type,
    branch_id, branch_name, hall_name, table_number, delivery_address, notes,
    subtotal, service_charge, tax_amount, discount_amount, promo_code, total, status,
    shift_id, payment_method, cash_paid_amount, visa_paid_amount,
    cash_received, change_given, change_rounding_diff,
    closed_at, reopened_by, reopen_reason, audit_logs, created_at
  ) VALUES (
    v_order_id,
    p_rest_id,
    coalesce(p_order ->> 'orderNumber', 'ORD-1'),
    coalesce(p_order ->> 'customerName', 'Guest'),
    coalesce(p_order ->> 'customerPhone', ''),
    coalesce(p_order ->> 'orderType', 'dine_in'),
    coalesce(p_order ->> 'branchId', ''),
    coalesce(p_order ->> 'branchName', ''),
    coalesce(p_order ->> 'hallName', ''),
    coalesce(p_order ->> 'tableNumber', ''),
    coalesce(p_order ->> 'deliveryAddress', ''),
    coalesce(p_order ->> 'notes', ''),
    coalesce((p_order ->> 'subtotal')::numeric, 0),
    coalesce((p_order ->> 'serviceCharge')::numeric, 0),
    coalesce((p_order ->> 'taxAmount')::numeric, 0),
    coalesce((p_order ->> 'discountAmount')::numeric, 0),
    coalesce(p_order ->> 'promoCode', ''),
    coalesce((p_order ->> 'total')::numeric, 0),
    coalesce(p_order ->> 'status', 'pending'),
    NULLIF(p_order ->> 'shiftId', '')::uuid,
    NULLIF(p_order ->> 'paymentMethod', ''),
    coalesce((p_order ->> 'cashPaidAmount')::numeric, 0),
    coalesce((p_order ->> 'visaPaidAmount')::numeric, 0),
    NULLIF(p_order ->> 'cashReceived', '')::numeric,
    NULLIF(p_order ->> 'changeGiven', '')::numeric,
    coalesce((p_order ->> 'changeRoundingDiff')::numeric, 0),
    NULLIF(p_order ->> 'closedAt', '')::timestamptz,
    coalesce(p_order ->> 'reopenedBy', ''),
    coalesce(p_order ->> 'reopenReason', ''),
    coalesce(p_order -> 'auditLogs', '[]'::jsonb),
    coalesce(NULLIF(p_order ->> 'createdAt', '')::timestamptz, now())
  )
  ON CONFLICT (id) DO UPDATE SET
    customer_name = EXCLUDED.customer_name,
    customer_phone = EXCLUDED.customer_phone,
    hall_name = EXCLUDED.hall_name,
    table_number = EXCLUDED.table_number,
    notes = EXCLUDED.notes,
    subtotal = EXCLUDED.subtotal,
    service_charge = EXCLUDED.service_charge,
    tax_amount = EXCLUDED.tax_amount,
    discount_amount = EXCLUDED.discount_amount,
    promo_code = EXCLUDED.promo_code,
    total = EXCLUDED.total,
    status = EXCLUDED.status,
    shift_id = EXCLUDED.shift_id,
    payment_method = EXCLUDED.payment_method,
    cash_paid_amount = EXCLUDED.cash_paid_amount,
    visa_paid_amount = EXCLUDED.visa_paid_amount,
    cash_received = EXCLUDED.cash_received,
    change_given = EXCLUDED.change_given,
    change_rounding_diff = EXCLUDED.change_rounding_diff,
    closed_at = EXCLUDED.closed_at,
    reopened_by = EXCLUDED.reopened_by,
    reopen_reason = EXCLUDED.reopen_reason,
    audit_logs = EXCLUDED.audit_logs,
    updated_at = now();

  IF jsonb_typeof(p_items) = 'array' AND jsonb_array_length(p_items) > 0 THEN
    DELETE FROM public.order_items WHERE order_id = v_order_id AND restaurant_id = p_rest_id;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
      INSERT INTO public.order_items (
        id, order_id, restaurant_id, menu_item_id, station_key, station_name,
        item_name, item_name_en, size_name, addon_names, quantity, unit_price,
        line_total, notes, guest_name, prep_state, updated_by_name
      ) VALUES (
        coalesce(NULLIF(v_item ->> 'id', '')::uuid, gen_random_uuid()),
        v_order_id,
        p_rest_id,
        NULLIF(v_item ->> 'menuItemId', '')::uuid,
        coalesce(v_item ->> 'stationKey', 'kitchen'),
        coalesce(v_item ->> 'stationNameAr', ''),
        coalesce(v_item ->> 'nameAr', ''),
        coalesce(v_item ->> 'nameEn', ''),
        coalesce(v_item ->> 'sizeName', ''),
        coalesce(ARRAY(SELECT jsonb_array_elements_text(v_item -> 'addonNames')), ARRAY[]::text[]),
        greatest(1, coalesce((v_item ->> 'quantity')::integer, 1)),
        coalesce((v_item ->> 'unitPrice')::numeric, 0),
        coalesce((v_item ->> 'lineTotal')::numeric, 0),
        coalesce(v_item ->> 'notes', ''),
        coalesce(v_item ->> 'guestName', ''),
        coalesce(v_item ->> 'prepState', 'pending'),
        coalesce(v_item ->> 'updatedByName', '')
      );
    END LOOP;
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_update_table_status(
  p_rest_id uuid, p_staff_id uuid, p_table_id uuid, p_status text, p_occupied_since timestamptz DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN RETURN false; END IF;
  UPDATE public.restaurant_tables
  SET status = CASE WHEN p_status IN ('empty', 'occupied', 'bill_requested', 'overdue') THEN p_status ELSE status END,
      occupied_since = CASE WHEN p_status = 'empty' THEN NULL ELSE coalesce(p_occupied_since, occupied_since, now()) END,
      updated_at = now()
  WHERE id = p_table_id AND restaurant_id = p_rest_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_manage_shift(
  p_rest_id uuid, p_staff_id uuid, p_shift jsonb, p_expense jsonb DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shift_id uuid;
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN RETURN false; END IF;
  v_shift_id := coalesce(NULLIF(p_shift ->> 'id', '')::uuid, gen_random_uuid());
  INSERT INTO public.shifts (
    id, restaurant_id, branch_id, branch_name, cashier_name, slot_name,
    opening_float, cash_sales, visa_sales, expenses_total, drawer_diff_total,
    expected_cash, net_cash_to_remit, actual_cash, variance, status, started_at, ended_at
  ) VALUES (
    v_shift_id, p_rest_id,
    coalesce(p_shift ->> 'branchId', ''), coalesce(p_shift ->> 'branchName', ''),
    coalesce(p_shift ->> 'cashierName', 'Cashier'), coalesce(p_shift ->> 'slotName', 'Default Shift'),
    coalesce((p_shift ->> 'openingFloat')::numeric, 0), coalesce((p_shift ->> 'cashSales')::numeric, 0),
    coalesce((p_shift ->> 'visaSales')::numeric, 0), coalesce((p_shift ->> 'expensesTotal')::numeric, 0),
    coalesce((p_shift ->> 'drawerDiffTotal')::numeric, 0), coalesce((p_shift ->> 'expectedCash')::numeric, 0),
    coalesce((p_shift ->> 'netCashToRemit')::numeric, 0), NULLIF(p_shift ->> 'actualCash', '')::numeric,
    NULLIF(p_shift ->> 'variance', '')::numeric, coalesce(p_shift ->> 'status', 'open'),
    coalesce(NULLIF(p_shift ->> 'startedAt', '')::timestamptz, now()), NULLIF(p_shift ->> 'endedAt', '')::timestamptz
  )
  ON CONFLICT (id) DO UPDATE SET
    opening_float = EXCLUDED.opening_float, cash_sales = EXCLUDED.cash_sales, visa_sales = EXCLUDED.visa_sales,
    expenses_total = EXCLUDED.expenses_total, drawer_diff_total = EXCLUDED.drawer_diff_total,
    expected_cash = EXCLUDED.expected_cash, net_cash_to_remit = EXCLUDED.net_cash_to_remit,
    actual_cash = EXCLUDED.actual_cash, variance = EXCLUDED.variance, status = EXCLUDED.status,
    ended_at = EXCLUDED.ended_at, updated_at = now();

  IF p_expense IS NOT NULL AND (p_expense ->> 'id') IS NOT NULL THEN
    INSERT INTO public.drawer_expenses (
      id, restaurant_id, branch_id, shift_id, cashier_name, amount, description, note, created_at
    ) VALUES (
      (p_expense ->> 'id')::uuid, p_rest_id, coalesce(p_expense ->> 'branchId', ''), v_shift_id,
      coalesce(p_expense ->> 'cashierName', 'Cashier'), greatest(0.01, coalesce((p_expense ->> 'amount')::numeric, 1)),
      coalesce(p_expense ->> 'description', 'Expense'), coalesce(p_expense ->> 'note', ''),
      coalesce(NULLIF(p_expense ->> 'createdAt', '')::timestamptz, now())
    ) ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_resolve_service_call(
  p_rest_id uuid, p_staff_id uuid, p_call_id uuid, p_status text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN RETURN false; END IF;
  UPDATE public.service_calls
  SET status = CASE WHEN p_status IN ('pending', 'acknowledged', 'resolved') THEN p_status ELSE status END,
      updated_at = now()
  WHERE id = p_call_id AND restaurant_id = p_rest_id;
  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_verified_portal_staff(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_load_workspace(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_upsert_order(uuid, uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_update_table_status(uuid, uuid, uuid, text, timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_manage_shift(uuid, uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_resolve_service_call(uuid, uuid, uuid, text) TO anon, authenticated;
`;


