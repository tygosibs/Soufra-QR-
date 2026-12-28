import { TYGOS_UNITS_CATALOG } from './tygosUnits';
import type { Restaurant } from '../types/soufra';

export const CLOUDFLARE_BASE_URL = 'https://saas.tygos.workers.dev';

export interface SqlBatchSpec {
  id: string;
  order: number;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  highlightsAr: string[];
  sql: string;
}

export function getSqlLineCount(sql: string): number {
  return sql.trim().split('\n').length;
}

export interface CloudflareRouteItem {
  id: string;
  category: 'hub' | 'units' | 'unit_signups' | 'menus' | 'portals';
  labelAr: string;
  labelEn: string;
  path: string;
  fullUrl: string;
  badge?: string;
}

export function normalizeCloudflareBase(rawBase: string): string {
  const trimmed = rawBase.trim().replace(/\/+$/, '');
  if (!trimmed) return CLOUDFLARE_BASE_URL;
  return trimmed.startsWith('http://') || trimmed.startsWith('https://')
    ? trimmed
    : `https://${trimmed}`;
}

export function buildCloudflareRoutesDirectory(
  baseUrlInput: string,
  restaurants: Restaurant[],
): CloudflareRouteItem[] {
  const base = normalizeCloudflareBase(baseUrlInput);
  const items: CloudflareRouteItem[] = [
    {
      id: 'hub-main',
      category: 'hub',
      labelAr: 'الصفحة الرئيسية لمنظومة تايجوس (TYGOS) الأم',
      labelEn: 'TYGOS Parent Ecosystem Hub',
      path: '/',
      fullUrl: `${base}/`,
      badge: 'CORE',
    },
    {
      id: 'hub-soufra',
      category: 'hub',
      labelAr: 'بوابة سفرة كيو آر والسمات التفاعلية',
      labelEn: 'Soufra QR Showcase & Theme Library',
      path: '/soufra-qr',
      fullUrl: `${base}/soufra-qr`,
      badge: 'SOUFRA QR',
    },
  ];

  for (const unit of TYGOS_UNITS_CATALOG) {
    items.push({
      id: `unit-${unit.id}`,
      category: 'units',
      labelAr: `صفحة هبوط وتجربة باقة ${unit.nameAr}`,
      labelEn: `${unit.nameEn} Landing & Sandbox`,
      path: `/u/${unit.slug}`,
      fullUrl: `${base}/u/${unit.slug}`,
      badge: unit.code,
    });
  }

  for (const unit of TYGOS_UNITS_CATALOG) {
    items.push({
      id: `unit-signup-${unit.id}`,
      category: 'unit_signups',
      labelAr: `رابط إعلان / تسجيل مباشر في باقة ${unit.nameAr} (فقط)`,
      labelEn: `Direct Signup Link — ${unit.nameEn} Only`,
      path: `/u/${unit.slug}/signup`,
      fullUrl: `${base}/u/${unit.slug}/signup`,
      badge: `${unit.code} · SIGNUP`,
    });
  }

  for (const rest of restaurants) {
    const slug = (rest.slug || '').trim();
    if (slug) {
      items.push({
        id: `menu-rest-${rest.id}`,
        category: 'menus',
        labelAr: `منيو: ${rest.nameAr}`,
        labelEn: `Menu: ${rest.nameEn || rest.nameAr}`,
        path: `/m/${encodeURIComponent(slug)}`,
        fullUrl: `${base}/m/${encodeURIComponent(slug)}`,
        badge: rest.facilityCode || 'MENU',
      });
    }
    if (Array.isArray(rest.branches)) {
      for (const branch of rest.branches) {
        if (branch.menuSlug?.trim()) {
          const bSlug = branch.menuSlug.trim();
          items.push({
            id: `menu-branch-${rest.id}-${branch.id}`,
            category: 'menus',
            labelAr: `منيو فرع: ${rest.nameAr} — ${branch.nameAr}`,
            labelEn: `Branch Menu: ${rest.nameEn || rest.nameAr} — ${branch.nameEn || branch.nameAr}`,
            path: `/m/${encodeURIComponent(bSlug)}`,
            fullUrl: `${base}/m/${encodeURIComponent(bSlug)}`,
            badge: 'BRANCH',
          });
        }
      }
    }
  }

  items.push(
    {
      id: 'portal-admin-signin',
      category: 'portals',
      labelAr: 'دخول الملاك والإدارة والمنشآت',
      labelEn: 'Owners & Management Sign-In',
      path: '/login',
      fullUrl: `${base}/login`,
      badge: 'AUTH',
    },
    {
      id: 'portal-admin-signup',
      category: 'portals',
      labelAr: 'تسجيل مطعم / منشأة جديدة (مجاناً)',
      labelEn: 'New Restaurant Registration (Free Trial)',
      path: '/signup',
      fullUrl: `${base}/signup`,
      badge: 'SIGNUP',
    },
  );

  for (const rest of restaurants) {
    const portalKey = (rest.facilityCode || rest.slug || '').trim();
    if (!portalKey) continue;
    items.push({
      id: `portal-staff-${rest.id}`,
      category: 'portals',
      labelAr: `بوابة الموظفين: ${rest.nameAr} (${portalKey})`,
      labelEn: `Staff Portal: ${rest.nameEn || rest.nameAr} (${portalKey})`,
      path: `/portal/${encodeURIComponent(portalKey)}`,
      fullUrl: `${base}/portal/${encodeURIComponent(portalKey)}`,
      badge: portalKey,
    });
  }

  return items;
}

export const SUPABASE_SQL_BATCHES: SqlBatchSpec[] = [
  {
    id: 'batch-01-core-platform',
    order: 1,
    titleAr: 'الدفعة ١: التهيئة والدوال الأساسية وإعدادات المنصة',
    titleEn: 'Batch 1: Extensions, Core Helpers & Platform CMS',
    summaryAr:
      'تفعيل pgcrypto، دوال السوبر أدمن وتحديث الطابع الزمني ومزامنة حسابات المستخدمين مع جداول profiles و platform_settings و platform_promo_codes.',
    summaryEn:
      'Enables pgcrypto, super-admin & timestamp helpers, user profile trigger, and platform CMS tables.',
    highlightsAr: ['pgcrypto', 'is_super_admin()', 'profiles', 'platform_settings', 'platform_promo_codes'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 1/11: EXTENSIONS, CORE HELPERS & PLATFORM CMS
-- Idempotent & safe for repeated execution (<= 400 lines)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'tygosibs@gmail.com';
$$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, avatar_url)
  VALUES (
    NEW.id,
    coalesce(NEW.email, ''),
    coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(coalesce(NEW.email, ''), '@', 1)),
    coalesce(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture', '')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      display_name = CASE WHEN public.profiles.display_name = '' THEN EXCLUDED.display_name ELSE public.profiles.display_name END,
      avatar_url = CASE WHEN public.profiles.avatar_url = '' THEN EXCLUDED.avatar_url ELSE public.profiles.avatar_url END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  display_name text NOT NULL DEFAULT '',
  phone text DEFAULT '',
  avatar_url text DEFAULT '',
  preferred_lang text NOT NULL DEFAULT 'ar' CHECK (preferred_lang IN ('ar', 'en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id text PRIMARY KEY DEFAULT 'global',
  platform_name text NOT NULL DEFAULT 'TYGOS',
  platform_name_ar text NOT NULL DEFAULT 'تايجوس',
  support_whatsapp text NOT NULL DEFAULT '',
  hero_title_ar text NOT NULL DEFAULT 'حوّل مسح كود الطاولة إلى طلب فوري، توزيع دقيق على المطبخ، وإيصال واتساب',
  hero_title_en text NOT NULL DEFAULT 'Turn Every Table Scan Into Instant Orders, Kitchen Precision & WhatsApp Receipts',
  hero_subtitle_ar text NOT NULL DEFAULT 'أطلق منيو مطعمك الرقمي مع 45+ تصميماً وتفاعلاً، طلب عبر واتساب، شاشات مطبخ مخصصة، وطباعة حرارية فورية.',
  hero_subtitle_en text NOT NULL DEFAULT 'Launch your digital menu in minutes with 45+ menu themes, WhatsApp ordering, custom kitchen screens, and thermal printing.',
  nav_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  dashboard_tabs jsonb NOT NULL DEFAULT '[]'::jsonb,
  landing_sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  theme_order jsonb NOT NULL DEFAULT '[]'::jsonb,
  landing_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  owner_birthday_notify_days_before integer NOT NULL DEFAULT 2,
  platform_logo_url text DEFAULT '',
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS hero_subtitle_ar text NOT NULL DEFAULT '';
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS hero_subtitle_en text NOT NULL DEFAULT '';
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS nav_items jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS dashboard_tabs jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS landing_sections jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS theme_order jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS landing_config jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS owner_birthday_notify_days_before integer NOT NULL DEFAULT 2;
ALTER TABLE public.platform_settings ADD COLUMN IF NOT EXISTS platform_logo_url text DEFAULT '';

CREATE TABLE IF NOT EXISTS public.platform_promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed', 'free_month')),
  discount_value numeric(10, 2) NOT NULL DEFAULT 0,
  description_ar text DEFAULT '',
  description_en text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);`,
  },
  {
    id: 'batch-02-restaurants-branches-themes',
    order: 2,
    titleAr: 'الدفعة ٢: المنشآت والفروع والثيمات وأقسام التحضير',
    titleEn: 'Batch 2: Restaurants, Branches, Themes & Prep Stations',
    summaryAr:
      'جدول restaurants (مع أعمدة subscribed_units و salaty_ui_style لترابط الوحدات)، الترقيم التلقائي RE/CO/RC، الفروع، الثيمات المخصصة وأقسام التحضير.',
    summaryEn:
      'Creates restaurants (including subscribed_units & salaty_ui_style), facility code sequence/trigger, branches, custom themes & prep stations.',
    highlightsAr: ['restaurants', 'subscribed_units', 'salaty_ui_style', 'restaurant_branches', 'custom_themes', 'prep_stations'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 2/11: RESTAURANTS, BRANCHES, THEMES & STATIONS
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.facility_serial_seq START 1003;

CREATE TABLE IF NOT EXISTS public.restaurants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_name text NOT NULL DEFAULT '',
  owner_phone text NOT NULL DEFAULT '',
  owner_email text NOT NULL DEFAULT '',
  slug text UNIQUE NOT NULL,
  facility_type text NOT NULL DEFAULT 'restaurant' CHECK (facility_type IN ('restaurant', 'cafe', 'restaurant_cafe')),
  facility_prefix text NOT NULL DEFAULT 'RE' CHECK (facility_prefix IN ('RE', 'CO', 'RC')),
  facility_serial integer UNIQUE,
  facility_code text UNIQUE,
  branches jsonb NOT NULL DEFAULT '[]'::jsonb,
  subscribed_units jsonb NOT NULL DEFAULT '["soufra","salaty","taklefy","hesabaty","fareeqy","amelai","kayan","alqayed"]'::jsonb,
  salaty_ui_style text NOT NULL DEFAULT 'navy_cream',
  name text NOT NULL,
  name_en text DEFAULT '',
  tagline text DEFAULT '',
  tagline_en text DEFAULT '',
  whatsapp_number text NOT NULL DEFAULT '',
  logo_url text DEFAULT '/assets/aistudio/soufra_QR_logo_3920b39d.png',
  active_theme text NOT NULL DEFAULT 'theme-5',
  primary_color text NOT NULL DEFAULT '#D4AF37',
  color_mode text NOT NULL DEFAULT 'auto' CHECK (color_mode IN ('auto', 'light', 'dark')),
  theme_colors jsonb NOT NULL DEFAULT '{}'::jsonb,
  menu_columns smallint NOT NULL DEFAULT 2 CHECK (menu_columns IN (1, 2, 3)),
  tax_rate numeric(5, 2) NOT NULL DEFAULT 14.00,
  service_charge numeric(5, 2) NOT NULL DEFAULT 12.00,
  delivery_fee numeric(10, 2) NOT NULL DEFAULT 0.00,
  table_overdue_minutes integer NOT NULL DEFAULT 120,
  currency text NOT NULL DEFAULT 'EGP',
  is_open boolean NOT NULL DEFAULT true,
  is_suspended boolean NOT NULL DEFAULT false,
  loyalty_config jsonb NOT NULL DEFAULT '{"enabled": true, "firstOrderDiscountPercent": 10, "punchCardTarget": 5, "birthdayDiscountPercent": 20}'::jsonb,
  operations_config jsonb NOT NULL DEFAULT '{"defaultCashierFloat": 1000, "tableOverdueMinutes": 45}'::jsonb,
  treasury_state jsonb NOT NULL DEFAULT '{"managerCustodyBalance": 0, "ownerVaultCashBalance": 0, "ownerVaultVisaTotal": 0}'::jsonb,
  whatsapp_config jsonb NOT NULL DEFAULT '{"provider": "wa_link", "sharePhone": "", "includeOrderLink": true, "includeItemDetails": true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_name text NOT NULL DEFAULT '';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_phone text NOT NULL DEFAULT '';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_email text NOT NULL DEFAULT '';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS name_en text DEFAULT '';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS tagline_en text DEFAULT '';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_type text NOT NULL DEFAULT 'restaurant';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_prefix text NOT NULL DEFAULT 'RE';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_serial integer;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_code text;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS branches jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS subscribed_units jsonb NOT NULL DEFAULT '["soufra","salaty","taklefy","hesabaty","fareeqy","amelai","kayan","alqayed"]'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS salaty_ui_style text NOT NULL DEFAULT 'navy_cream';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS theme_colors jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS menu_columns smallint NOT NULL DEFAULT 2;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS is_open boolean NOT NULL DEFAULT true;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS loyalty_config jsonb NOT NULL DEFAULT '{"enabled": true, "firstOrderDiscountPercent": 10, "punchCardTarget": 5, "birthdayDiscountPercent": 20}'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS operations_config jsonb NOT NULL DEFAULT '{"defaultCashierFloat": 1000, "tableOverdueMinutes": 45}'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS treasury_state jsonb NOT NULL DEFAULT '{"managerCustodyBalance": 0, "ownerVaultCashBalance": 0, "ownerVaultVisaTotal": 0}'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS whatsapp_config jsonb NOT NULL DEFAULT '{"provider": "wa_link", "sharePhone": "", "includeOrderLink": true, "includeItemDetails": true}'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_birth_date text DEFAULT '';
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS birthday_notify_days_before smallint NOT NULL DEFAULT 2;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS daily_hall_assignments jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS table_overdue_minutes integer NOT NULL DEFAULT 120;

CREATE OR REPLACE FUNCTION public.assign_restaurant_facility_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix text;
  v_serial integer;
BEGIN
  v_prefix := CASE NEW.facility_type
    WHEN 'cafe' THEN 'CO'
    WHEN 'restaurant_cafe' THEN 'RC'
    ELSE 'RE'
  END;

  IF NEW.facility_prefix IS NULL OR NEW.facility_prefix NOT IN ('RE', 'CO', 'RC') THEN
    NEW.facility_prefix := v_prefix;
  END IF;

  IF NEW.facility_serial IS NULL THEN
    SELECT greatest(coalesce(max(facility_serial), 1000) + 1, nextval('public.facility_serial_seq')::integer)
    INTO v_serial
    FROM public.restaurants;
    NEW.facility_serial := v_serial;
  END IF;

  IF NEW.facility_code IS NULL OR NEW.facility_code = '' THEN
    NEW.facility_code := NEW.facility_prefix || '-' || NEW.facility_serial::text;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_facility_code ON public.restaurants;
CREATE TRIGGER trg_assign_facility_code
  BEFORE INSERT ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION public.assign_restaurant_facility_code();

DO $$
DECLARE
  rec record;
  v_seq integer;
BEGIN
  FOR rec IN SELECT id, facility_type FROM public.restaurants WHERE facility_serial IS NULL ORDER BY created_at ASC LOOP
    SELECT greatest(coalesce(max(facility_serial), 1000) + 1, nextval('public.facility_serial_seq')::integer)
    INTO v_seq
    FROM public.restaurants;

    UPDATE public.restaurants
    SET facility_prefix = CASE rec.facility_type WHEN 'cafe' THEN 'CO' WHEN 'restaurant_cafe' THEN 'RC' ELSE 'RE' END,
        facility_serial = v_seq,
        facility_code = (CASE rec.facility_type WHEN 'cafe' THEN 'CO' WHEN 'restaurant_cafe' THEN 'RC' ELSE 'RE' END) || '-' || v_seq::text
    WHERE id = rec.id;
  END LOOP;
END;
$$;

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

ALTER TABLE public.restaurant_branches ADD COLUMN IF NOT EXISTS menu_slug text DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON public.restaurants(owner_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_slug ON public.restaurants(slug);
CREATE INDEX IF NOT EXISTS idx_restaurants_facility_code ON public.restaurants(facility_code);
CREATE INDEX IF NOT EXISTS idx_restaurant_branches_rest ON public.restaurant_branches(restaurant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurant_branches_menu_slug ON public.restaurant_branches (lower(menu_slug)) WHERE menu_slug IS NOT NULL AND menu_slug <> '';

CREATE TABLE IF NOT EXISTS public.custom_themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid REFERENCES public.restaurants(id) ON DELETE CASCADE,
  is_global boolean NOT NULL DEFAULT true,
  theme_number integer,
  name text NOT NULL,
  name_en text DEFAULT '',
  description text DEFAULT '',
  description_en text DEFAULT '',
  layout_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  html_code text NOT NULL DEFAULT '',
  css_code text NOT NULL DEFAULT '',
  js_code text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_themes ADD COLUMN IF NOT EXISTS theme_number integer;
ALTER TABLE public.custom_themes ADD COLUMN IF NOT EXISTS layout_config jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.prep_stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  station_key text NOT NULL,
  name text NOT NULL,
  name_en text DEFAULT '',
  color text NOT NULL DEFAULT '#1E293B',
  icon text NOT NULL DEFAULT 'chef-hat',
  screen_type text NOT NULL DEFAULT 'prep' CHECK (screen_type IN ('prep', 'captain', 'cashier')),
  is_active boolean NOT NULL DEFAULT true,
  is_default_fallback boolean NOT NULL DEFAULT false,
  show_prices boolean NOT NULL DEFAULT false,
  allowed_order_types text[] NOT NULL DEFAULT ARRAY['dine_in', 'delivery', 'pickup'],
  sound_alert_enabled boolean NOT NULL DEFAULT true,
  overdue_alert_minutes integer NOT NULL DEFAULT 15,
  thermal_print_mode text NOT NULL DEFAULT 'auto' CHECK (thermal_print_mode IN ('manual', 'auto', 'off')),
  printer_profile jsonb NOT NULL DEFAULT '{"transport": "browser", "paperWidth": 80}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, station_key)
);

ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS screen_type text NOT NULL DEFAULT 'prep';
ALTER TABLE public.prep_stations DROP CONSTRAINT IF EXISTS prep_stations_screen_type_check;
ALTER TABLE public.prep_stations ADD CONSTRAINT prep_stations_screen_type_check CHECK (screen_type IN ('prep', 'captain', 'cashier'));
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS is_default_fallback boolean NOT NULL DEFAULT false;
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS show_prices boolean NOT NULL DEFAULT false;
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS allowed_order_types text[] NOT NULL DEFAULT ARRAY['dine_in', 'delivery', 'pickup'];
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS sound_alert_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS overdue_alert_minutes integer NOT NULL DEFAULT 15;
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS thermal_print_mode text NOT NULL DEFAULT 'auto';
ALTER TABLE public.prep_stations ADD COLUMN IF NOT EXISTS printer_profile jsonb NOT NULL DEFAULT '{"transport": "browser", "paperWidth": 80}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_prep_stations_rest ON public.prep_stations(restaurant_id);`,
  },
  {
    id: 'batch-03-staff-halls-menu',
    order: 3,
    titleAr: 'الدفعة ٣: الموظفون والصالات والطاولات والمنيو',
    titleEn: 'Batch 3: Staff RBAC, Halls, Tables & Menu',
    summaryAr:
      'جداول المسميات الوظيفية والموظفين والدعوات، الصالات والطاولات وأكواد QR، وتصنيفات وأصناف وعروض وبرومو كود المنيو.',
    summaryEn:
      'Creates job_titles, staff_members, staff_invites, halls, restaurant_tables, menu_categories, menu_items, menu_offers & restaurant_promo_codes.',
    highlightsAr: ['job_titles', 'staff_members', 'halls', 'restaurant_tables', 'menu_categories', 'menu_items'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 3/11: STAFF RBAC, HALLS, TABLES & MENU
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.job_titles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  description_ar text DEFAULT '',
  description_en text DEFAULT '',
  color text NOT NULL DEFAULT '#0F172A',
  base_role_hint text NOT NULL DEFAULT 'custom',
  allowed_screens text[] NOT NULL DEFAULT ARRAY[]::text[],
  allowed_stations text[] NOT NULL DEFAULT ARRAY[]::text[],
  default_screen text NOT NULL DEFAULT 'kitchen',
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  username text NOT NULL,
  phone text DEFAULT '',
  email text NOT NULL DEFAULT '',
  job_title_id uuid REFERENCES public.job_titles(id) ON DELETE SET NULL,
  job_title_name text DEFAULT '',
  role text NOT NULL DEFAULT 'station_staff' CHECK (
    role IN ('owner', 'general_manager', 'manager', 'branch_manager', 'accountant', 'hall_manager', 'cashier', 'kitchen', 'bar', 'pastry', 'captain', 'host', 'station_staff', 'custom')
  ),
  allowed_screens text[] NOT NULL DEFAULT ARRAY[]::text[],
  allowed_stations text[] NOT NULL DEFAULT ARRAY[]::text[],
  effective_permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  default_screen text NOT NULL DEFAULT 'kitchen',
  hall_id uuid,
  invite_code text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  suspended_type text NOT NULL DEFAULT '' CHECK (suspended_type IN ('', 'timed', 'indefinite')),
  suspended_until timestamptz,
  suspended_reason text DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, username)
);

ALTER TABLE public.job_titles ADD COLUMN IF NOT EXISTS allowed_screens text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE public.job_titles ADD COLUMN IF NOT EXISTS allowed_stations text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE public.job_titles ADD COLUMN IF NOT EXISTS default_screen text NOT NULL DEFAULT 'kitchen';
ALTER TABLE public.job_titles ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS username text NOT NULL DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS job_title_name text DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS allowed_screens text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS allowed_stations text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS effective_permissions jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS default_screen text NOT NULL DEFAULT 'kitchen';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS hall_id uuid;
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS branch_id text DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS branch_name text DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS invite_code text DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT true;
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS portal_password text NOT NULL DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS portal_password_hash text;
ALTER TABLE public.staff_members ALTER COLUMN portal_password DROP DEFAULT;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.staff_portal_attempts (
  attempt_key text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.staff_portal_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_portal_attempts FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.staff_portal_sessions (
  token text PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '8 hours')
);
CREATE INDEX IF NOT EXISTS idx_staff_portal_sessions_staff ON public.staff_portal_sessions (staff_id, restaurant_id);
ALTER TABLE public.staff_portal_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_portal_sessions FROM anon, authenticated;
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS suspended_type text NOT NULL DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS suspended_until timestamptz;
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS suspended_reason text DEFAULT '';
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
ALTER TABLE public.staff_members ADD COLUMN IF NOT EXISTS birth_date text DEFAULT '';
ALTER TABLE public.staff_members DROP CONSTRAINT IF EXISTS staff_members_role_check;
ALTER TABLE public.staff_members ADD CONSTRAINT staff_members_role_check CHECK (
  role IN ('owner', 'general_manager', 'manager', 'branch_manager', 'accountant', 'hall_manager', 'cashier', 'kitchen', 'bar', 'pastry', 'captain', 'host', 'station_staff', 'custom')
);

CREATE INDEX IF NOT EXISTS idx_staff_rest_user ON public.staff_members(restaurant_id, user_id);
CREATE INDEX IF NOT EXISTS idx_staff_rest_username ON public.staff_members(restaurant_id, username);
CREATE INDEX IF NOT EXISTS idx_staff_user ON public.staff_members(user_id);

CREATE TABLE IF NOT EXISTS public.staff_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  username text NOT NULL DEFAULT '',
  token_hash text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_invites ADD COLUMN IF NOT EXISTS username text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.halls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name text NOT NULL,
  name_en text DEFAULT '',
  hall_type text DEFAULT 'indoor',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  hall_id uuid REFERENCES public.halls(id) ON DELETE SET NULL,
  table_number text NOT NULL,
  seats integer NOT NULL DEFAULT 4,
  status text NOT NULL DEFAULT 'empty' CHECK (status IN ('empty', 'occupied', 'bill_requested', 'overdue')),
  assigned_captain_id uuid REFERENCES public.staff_members(id) ON DELETE SET NULL,
  occupied_since timestamptz,
  qr_style_config jsonb NOT NULL DEFAULT '{"dotStyle": "rounded", "cornerStyle": "extra-rounded", "fgColor": "#0F172A", "bgColor": "#FFFFFF", "includeLogo": true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, table_number)
);

ALTER TABLE public.restaurant_tables ADD COLUMN IF NOT EXISTS occupied_since timestamptz;
CREATE INDEX IF NOT EXISTS idx_tables_rest ON public.restaurant_tables(restaurant_id);

CREATE TABLE IF NOT EXISTS public.menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.menu_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  name_en text DEFAULT '',
  image_url text DEFAULT '',
  station_id uuid REFERENCES public.prep_stations(id) ON DELETE SET NULL,
  station_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  name_en text DEFAULT '',
  description text DEFAULT '',
  description_en text DEFAULT '',
  base_price numeric(10, 2) NOT NULL DEFAULT 0,
  image_url text DEFAULT '',
  calories integer,
  is_spicy boolean NOT NULL DEFAULT false,
  is_available boolean NOT NULL DEFAULT true,
  orders_count integer NOT NULL DEFAULT 0,
  sizes jsonb NOT NULL DEFAULT '[]'::jsonb,
  addons jsonb NOT NULL DEFAULT '[]'::jsonb,
  badge text NOT NULL DEFAULT 'none' CHECK (badge IN ('none', 'best_seller', 'trending_week', 'chef_choice', 'bogo', 'new')),
  is_bogo boolean NOT NULL DEFAULT false,
  station_id uuid REFERENCES public.prep_stations(id) ON DELETE SET NULL,
  station_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.menu_categories ADD COLUMN IF NOT EXISTS station_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[];
ALTER TABLE public.menu_categories ADD COLUMN IF NOT EXISTS image_url text DEFAULT '';

ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS badge text NOT NULL DEFAULT 'none';
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS is_bogo boolean NOT NULL DEFAULT false;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS orders_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS station_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[];
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS disabled_branch_ids text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_menu_items_rest_cat ON public.menu_items(restaurant_id, category_id);

CREATE TABLE IF NOT EXISTS public.menu_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  title text NOT NULL,
  title_en text DEFAULT '',
  subtitle text DEFAULT '',
  subtitle_en text DEFAULT '',
  placement text NOT NULL DEFAULT 'top' CHECK (placement IN ('top', 'above_grid', 'below_grid', 'floating', 'popup_welcome')),
  animation text NOT NULL DEFAULT 'marquee' CHECK (animation IN ('static', 'marquee', 'orbit', 'bounce', 'fade')),
  bg_color text DEFAULT '#0F172A',
  text_color text DEFAULT '#FFFFFF',
  promo_code text DEFAULT '',
  discount_percent numeric(5, 2) DEFAULT 0,
  target_phone text DEFAULT '',
  package_price_per_person numeric(10, 2),
  ask_preferred_date boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS promo_code text DEFAULT '';
ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS discount_percent numeric(5, 2) DEFAULT 0;
ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS target_phone text DEFAULT '';
ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS package_price_per_person numeric(10, 2);
ALTER TABLE public.menu_offers ADD COLUMN IF NOT EXISTS ask_preferred_date boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.restaurant_promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  code text NOT NULL,
  promo_type text NOT NULL CHECK (promo_type IN ('percent', 'fixed', 'free_delivery', 'waive_service')),
  value numeric(10, 2) NOT NULL DEFAULT 0,
  min_order numeric(10, 2) DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, code)
);`,
  },
  {
    id: 'batch-04-orders-shifts-comms',
    order: 4,
    titleAr: 'الدفعة ٤: العملاء والطلبات والورديات والواتساب والطباعة',
    titleEn: 'Batch 4: Customers, Orders, Shifts, WhatsApp & Print Jobs',
    summaryAr:
      'جداول العملاء وجلسات الطاولة واستدعاء الكابتن، الورديات والمصروفات والطلبات وبنودها، جلسات ورسائل واتساب، مهام الطباعة الحرارية وسجل الرقابة.',
    summaryEn:
      'Creates customers, table_sessions, service_calls, shifts, drawer_expenses, orders, order_items, whatsapp_sessions, whatsapp_messages, thermal_print_jobs & audit_logs.',
    highlightsAr: ['customers', 'orders', 'order_items', 'shifts', 'service_calls', 'thermal_print_jobs'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 4/11: CUSTOMERS, ORDERS, SHIFTS & COMMS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NOT NULL,
  birth_day smallint,
  birth_month smallint,
  birth_year smallint,
  preferred_order_type text NOT NULL DEFAULT 'dine_in' CHECK (preferred_order_type IN ('dine_in', 'delivery', 'pickup')),
  address text DEFAULT '',
  total_orders integer NOT NULL DEFAULT 0,
  loyalty_cycle_orders integer NOT NULL DEFAULT 0,
  first_order_discount_used boolean NOT NULL DEFAULT false,
  favorite_item_ids text[] NOT NULL DEFAULT ARRAY[]::text[],
  last_order_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_visit_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, phone)
);

ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS favorite_item_ids text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS last_order_items jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS branch_id text DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS branch_name text DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS birth_date text DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS dine_in_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS pickup_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS delivery_count integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.table_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id uuid REFERENCES public.restaurant_tables(id) ON DELETE SET NULL,
  hall_name text DEFAULT '',
  table_number text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  guests jsonb NOT NULL DEFAULT '[]'::jsonb,
  cart_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_order_number text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.service_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  hall_name text DEFAULT '',
  table_number text NOT NULL,
  session_id uuid REFERENCES public.table_sessions(id) ON DELETE SET NULL,
  guest_name text NOT NULL DEFAULT 'Guest',
  call_type text NOT NULL CHECK (call_type IN ('call_waiter', 'clean_table', 'request_napkins', 'request_bill_cash', 'request_bill_card', 'cutlery_water')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'acknowledged', 'resolved')),
  handled_by_uid uuid REFERENCES auth.users(id),
  handled_by_name text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_calls DROP CONSTRAINT IF EXISTS service_calls_call_type_check;
ALTER TABLE public.service_calls ADD CONSTRAINT service_calls_call_type_check CHECK (
  call_type IN ('call_waiter', 'clean_table', 'request_napkins', 'request_bill_cash', 'request_bill_card', 'cutlery_water')
);

CREATE TABLE IF NOT EXISTS public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  cashier_uid uuid REFERENCES auth.users(id),
  cashier_name text NOT NULL,
  slot_name text DEFAULT 'Default Shift',
  opening_float numeric(10, 2) NOT NULL DEFAULT 0,
  cash_sales numeric(10, 2) NOT NULL DEFAULT 0,
  visa_sales numeric(10, 2) NOT NULL DEFAULT 0,
  expenses_total numeric(10, 2) NOT NULL DEFAULT 0,
  expected_cash numeric(10, 2) NOT NULL DEFAULT 0,
  actual_cash numeric(10, 2),
  variance numeric(10, 2),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  super_admin_unlocked boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS branch_id text DEFAULT '';
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS branch_name text DEFAULT '';
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS drawer_diff_total numeric(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS net_cash_to_remit numeric(12, 2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.drawer_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  shift_id uuid NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  cashier_uid uuid REFERENCES auth.users(id),
  cashier_name text NOT NULL,
  amount numeric(10, 2) NOT NULL CHECK (amount > 0),
  description text NOT NULL,
  note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.drawer_expenses ADD COLUMN IF NOT EXISTS branch_id text DEFAULT '';

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  customer_name text NOT NULL DEFAULT 'Guest',
  customer_phone text DEFAULT '',
  order_type text NOT NULL CHECK (order_type IN ('dine_in', 'delivery', 'pickup')),
  hall_name text DEFAULT '',
  table_number text DEFAULT '',
  session_id uuid REFERENCES public.table_sessions(id) ON DELETE SET NULL,
  delivery_address text DEFAULT '',
  notes text DEFAULT '',
  subtotal numeric(10, 2) NOT NULL DEFAULT 0,
  service_charge numeric(10, 2) NOT NULL DEFAULT 0,
  delivery_fee numeric(10, 2) NOT NULL DEFAULT 0,
  discount_amount numeric(10, 2) NOT NULL DEFAULT 0,
  promo_code text DEFAULT '',
  tax_amount numeric(10, 2) NOT NULL DEFAULT 0,
  total numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'preparing', 'completed', 'cancelled')),
  shift_id uuid REFERENCES public.shifts(id) ON DELETE SET NULL,
  payment_method text CHECK (payment_method IN ('cash', 'visa', 'split')),
  cash_paid_amount numeric(10, 2) DEFAULT 0,
  visa_paid_amount numeric(10, 2) DEFAULT 0,
  cancel_reason text DEFAULT '',
  adjustment_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  super_admin_unlocked boolean NOT NULL DEFAULT false,
  super_admin_unlocked_by text DEFAULT '',
  created_by_uid uuid REFERENCES auth.users(id),
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS session_id uuid;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS branch_id text DEFAULT '';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS branch_name text DEFAULT '';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cash_paid_amount numeric(10, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS visa_paid_amount numeric(10, 2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS adjustment_history jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS cash_received numeric(12, 2);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS change_given numeric(12, 2);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS change_rounding_diff numeric(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS reopened_by text DEFAULT '';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS reopen_reason text DEFAULT '';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS audit_logs jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS super_admin_unlocked boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS super_admin_unlocked_by text DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_orders_rest_created ON public.orders(restaurant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.menu_items(id) ON DELETE SET NULL,
  station_id uuid REFERENCES public.prep_stations(id) ON DELETE SET NULL,
  station_key text NOT NULL DEFAULT 'kitchen',
  station_name text NOT NULL DEFAULT '',
  item_name text NOT NULL,
  item_name_en text DEFAULT '',
  size_name text DEFAULT '',
  addon_names text[] NOT NULL DEFAULT ARRAY[]::text[],
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(10, 2) NOT NULL DEFAULT 0,
  line_total numeric(10, 2) NOT NULL DEFAULT 0,
  notes text DEFAULT '',
  guest_name text DEFAULT '',
  prep_state text NOT NULL DEFAULT 'pending' CHECK (prep_state IN ('pending', 'preparing', 'ready', 'served')),
  updated_by_uid uuid REFERENCES auth.users(id),
  updated_by_name text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS station_id uuid;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS station_key text NOT NULL DEFAULT 'kitchen';
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS station_name text NOT NULL DEFAULT '';
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS guest_name text DEFAULT '';
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS prep_state text NOT NULL DEFAULT 'pending';
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS updated_by_uid uuid;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS updated_by_name text DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_order_items_station ON public.order_items(restaurant_id, station_key, prep_state);

CREATE TABLE IF NOT EXISTS public.whatsapp_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'evolution' CHECK (provider IN ('evolution', 'waha')),
  instance_name text NOT NULL,
  phone_number text DEFAULT '',
  connection_status text NOT NULL DEFAULT 'disconnected' CHECK (connection_status IN ('connected', 'connecting', 'disconnected', 'qr_pending')),
  webhook_url text DEFAULT '',
  last_ping_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, instance_name)
);

CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  provider text NOT NULL DEFAULT 'wa_link' CHECK (provider IN ('wa_link', 'evolution', 'waha')),
  direction text NOT NULL DEFAULT 'outbound' CHECK (direction IN ('outbound', 'inbound')),
  message_type text NOT NULL DEFAULT 'receipt' CHECK (message_type IN ('receipt', 'order_share', 'menu_link', 'staff_invite', 'order_status', 'birthday', 'campaign', 'reply')),
  recipient_phone text NOT NULL,
  recipient_name text DEFAULT '',
  body text NOT NULL,
  status text NOT NULL DEFAULT 'prepared' CHECK (status IN ('prepared', 'opened', 'copied', 'queued', 'sent', 'delivered', 'read', 'failed')),
  latency_ms integer DEFAULT 0,
  external_message_id text DEFAULT '',
  error_message text DEFAULT '',
  sent_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_messages_rest_sent ON public.whatsapp_messages(restaurant_id, sent_at DESC);

CREATE TABLE IF NOT EXISTS public.thermal_print_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  station_key text NOT NULL DEFAULT 'cashier',
  station_name text NOT NULL DEFAULT '',
  transport text NOT NULL DEFAULT 'browser' CHECK (transport IN ('bluetooth', 'serial', 'usb', 'browser')),
  paper_width smallint NOT NULL DEFAULT 80 CHECK (paper_width IN (58, 80)),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'printed', 'failed')),
  ticket_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  printed_by_uid uuid REFERENCES auth.users(id),
  printed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_print_jobs_rest ON public.thermal_print_jobs(restaurant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor_uid uuid REFERENCES auth.users(id),
  actor_name text NOT NULL DEFAULT '',
  actor_role text NOT NULL DEFAULT '',
  target_id text DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);`,
  },
  {
    id: 'batch-05-tygos-erp-units',
    order: 5,
    titleAr: 'الدفعة ٥: جداول ترابط وحدات TYGOS (تكلفتي وحساباتي وفريقي وعملائي)',
    titleEn: 'Batch 5: TYGOS 8-Unit ERP Tables (Inventory, Finance, HR & CRM)',
    summaryAr:
      'إنشاء الـ 13 جدولاً السحابية لوحدات Taklefy و Hesabaty و Fareeqy و Amelai المرتبطة مباشرةً بالمنشأة والمخزون والمبيعات.',
    summaryEn:
      'Creates the 13 relational ERP tables for Taklefy (warehouses, inventory, transfers, waste, recipes, suppliers, POs), Hesabaty (accounts, treasuries, journals), Fareeqy (HR & payroll) & Amelai (CRM).',
    highlightsAr: ['tygos_warehouses', 'tygos_inventory_items', 'tygos_recipes', 'tygos_accounts', 'tygos_journal_entries', 'tygos_hr_profiles', 'tygos_crm_campaigns'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 5/11: TYGOS ERP TABLES (UNITS 3–8)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tygos_warehouses (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  branch_id text DEFAULT '',
  warehouse_type text NOT NULL DEFAULT 'central' CHECK (warehouse_type IN ('central', 'kitchen', 'bar', 'branch')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_inventory_items (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  sku text NOT NULL DEFAULT '',
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  category text DEFAULT 'عام',
  base_unit text NOT NULL DEFAULT 'kg' CHECK (base_unit IN ('kg', 'g', 'l', 'ml', 'pcs', 'pack', 'box')),
  warehouse_id text NOT NULL,
  current_stock numeric(12, 3) NOT NULL DEFAULT 0,
  min_stock_alert numeric(12, 3) NOT NULL DEFAULT 0,
  weighted_avg_cost numeric(12, 4) NOT NULL DEFAULT 0,
  last_purchase_cost numeric(12, 4) NOT NULL DEFAULT 0,
  waste_percent_default numeric(5, 2) NOT NULL DEFAULT 3,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_stock_transfers (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  from_warehouse_id text NOT NULL,
  to_warehouse_id text NOT NULL,
  item_id text NOT NULL,
  item_name text NOT NULL,
  quantity numeric(12, 3) NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'kg',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_waste_logs (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  item_name text NOT NULL,
  warehouse_id text NOT NULL DEFAULT '',
  quantity numeric(12, 3) NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'kg',
  estimated_value numeric(12, 2) NOT NULL DEFAULT 0,
  reason text NOT NULL DEFAULT 'spoilage' CHECK (reason IN ('spoilage', 'over_portion', 'prep_trim', 'kitchen_mistake', 'expired')),
  notes text DEFAULT '',
  recorded_by text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_recipes (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id text DEFAULT '',
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  yield_servings numeric(8, 2) NOT NULL DEFAULT 1,
  selling_price numeric(12, 2) NOT NULL DEFAULT 0,
  prep_labor_per_unit numeric(12, 2) NOT NULL DEFAULT 0,
  packaging_per_unit numeric(12, 2) NOT NULL DEFAULT 0,
  overhead_per_unit numeric(12, 2) NOT NULL DEFAULT 0,
  ingredients jsonb NOT NULL DEFAULT '[]'::jsonb,
  versions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_suppliers (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  category text DEFAULT 'عام',
  phone text DEFAULT '',
  payment_terms_days integer NOT NULL DEFAULT 14,
  balance_payable numeric(14, 2) NOT NULL DEFAULT 0,
  rating numeric(3, 1) NOT NULL DEFAULT 4.5,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_purchase_orders (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  po_number text NOT NULL,
  supplier_id text NOT NULL,
  supplier_name text NOT NULL,
  warehouse_id text NOT NULL,
  status text NOT NULL DEFAULT 'ordered' CHECK (status IN ('draft', 'ordered', 'received', 'paid')),
  lines jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric(14, 2) NOT NULL DEFAULT 0,
  input_vat numeric(14, 2) NOT NULL DEFAULT 0,
  total_amount numeric(14, 2) NOT NULL DEFAULT 0,
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_accounts (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  account_type text NOT NULL CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'cogs', 'expense')),
  balance numeric(14, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, code)
);

CREATE TABLE IF NOT EXISTS public.tygos_treasuries (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  kind text NOT NULL DEFAULT 'cash_safe' CHECK (kind IN ('cash_safe', 'bank', 'pos_clearing')),
  balance numeric(14, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_journal_entries (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  entry_number text NOT NULL,
  source_module text NOT NULL DEFAULT 'manual' CHECK (source_module IN ('salaty_pos', 'soufra_qr', 'taklefy_po', 'taklefy_waste', 'fareeqy_payroll', 'manual')),
  reference_id text DEFAULT '',
  description_ar text NOT NULL,
  description_en text DEFAULT '',
  lines jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_amount numeric(14, 2) NOT NULL DEFAULT 0,
  output_vat_amount numeric(14, 2) NOT NULL DEFAULT 0,
  input_vat_amount numeric(14, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_hr_profiles (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  staff_id text DEFAULT '',
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'station_staff',
  department text NOT NULL DEFAULT 'kitchen' CHECK (department IN ('kitchen', 'bar', 'floor', 'delivery', 'management', 'finance')),
  labor_class text NOT NULL DEFAULT 'direct' CHECK (labor_class IN ('direct', 'indirect')),
  base_monthly_salary numeric(12, 2) NOT NULL DEFAULT 0,
  hourly_rate numeric(10, 2) NOT NULL DEFAULT 0,
  scheduled_hours_month numeric(8, 2) NOT NULL DEFAULT 208,
  actual_hours_month numeric(8, 2) NOT NULL DEFAULT 208,
  advances_amount numeric(12, 2) NOT NULL DEFAULT 0,
  service_charge_share numeric(12, 2) NOT NULL DEFAULT 0,
  allowances numeric(12, 2) NOT NULL DEFAULT 0,
  attendance_rate numeric(5, 2) NOT NULL DEFAULT 100,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_leave')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_payroll_runs (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  month_label text NOT NULL,
  total_gross numeric(14, 2) NOT NULL DEFAULT 0,
  total_advances numeric(14, 2) NOT NULL DEFAULT 0,
  total_net_paid numeric(14, 2) NOT NULL DEFAULT 0,
  direct_labor_total numeric(14, 2) NOT NULL DEFAULT 0,
  indirect_labor_total numeric(14, 2) NOT NULL DEFAULT 0,
  posted_to_finance boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tygos_crm_campaigns (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text DEFAULT '',
  channel text NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp', 'qr_banner', 'birthday')),
  target_tier text NOT NULL DEFAULT 'all' CHECK (target_tier IN ('all', 'platinum', 'gold', 'silver', 'dormant')),
  discount_percent numeric(5, 2) NOT NULL DEFAULT 10,
  sent_count integer NOT NULL DEFAULT 0,
  redeemed_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tygos_inv_rest ON public.tygos_inventory_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_tygos_po_rest ON public.tygos_purchase_orders(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tygos_je_rest ON public.tygos_journal_entries(restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tygos_hr_rest ON public.tygos_hr_profiles(restaurant_id);`,
  },
  {
    id: 'batch-06-security-portal-lookup',
    order: 6,
    titleAr: 'الدفعة ٦: دوال العزل وبوابة الموظفين وروابط المنيو',
    titleEn: 'Batch 6: Tenant Access Helpers & Staff Portal Lookup RPCs',
    summaryAr:
      'دوال الصلاحيات (is_restaurant_owner, has_restaurant_access, staff_has_permission)، تنظيف التواقيع القديمة، ودوال التحقق من كود المنشأة ودخول الموظفين وروابط الفروع.',
    summaryEn:
      'Creates RBAC helper functions, clears legacy RPC overloads, and creates get_staff_portal_info, lookup_facility_by_code, verify_staff_portal_credentials & lookup_public_menu_by_slug.',
    highlightsAr: ['has_restaurant_access', 'staff_has_permission', 'get_staff_portal_info', 'lookup_facility_by_code', 'verify_staff_portal_credentials', 'lookup_public_menu_by_slug'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 6/11: ACCESS HELPERS & PORTAL LOOKUP RPCS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_restaurant_owner(rest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = rest_id
      AND r.owner_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_restaurant_staff(rest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members s
    WHERE s.restaurant_id = rest_id
      AND s.user_id = auth.uid()
      AND s.is_active = true
      AND (
        s.suspended_type = ''
        OR (s.suspended_type = 'timed' AND s.suspended_until IS NOT NULL AND s.suspended_until <= now())
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.has_restaurant_access(rest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin()
      OR public.is_restaurant_owner(rest_id)
      OR public.is_active_restaurant_staff(rest_id);
$$;

CREATE OR REPLACE FUNCTION public.staff_has_permission(rest_id uuid, perm_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin()
      OR public.is_restaurant_owner(rest_id)
      OR EXISTS (
        SELECT 1 FROM public.staff_members s
        WHERE s.restaurant_id = rest_id
          AND s.user_id = auth.uid()
          AND s.is_active = true
          AND (
            s.suspended_type = ''
            OR (s.suspended_type = 'timed' AND s.suspended_until <= now())
          )
          AND (
            s.role = 'owner'
            OR coalesce((s.effective_permissions ->> perm_key)::boolean, false) = true
          )
      );
$$;

DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'get_staff_portal_info',
        'lookup_facility_by_code',
        'verify_staff_portal_credentials',
        'update_staff_portal_password',
        'claim_staff_invite',
        'upsert_guest_customer',
        'lookup_guest_profile',
        'is_valid_guest_session',
        'open_guest_table_session',
        'guest_lookup_profile',
        'lookup_public_menu_by_slug',
        'is_verified_portal_staff',
        'staff_load_workspace',
        'staff_upsert_order',
        'staff_update_table_status',
        'staff_manage_shift',
        'staff_resolve_service_call',
        'staff_update_order_item_prep',
        'guest_submit_order',
        'guest_create_service_call',
        'safe_uuid'
      )
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS public.%I(%s) CASCADE;', fn.proname, fn.args);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_staff_portal_info(p_slug text)
RETURNS TABLE (
  restaurant_id uuid,
  slug text,
  facility_code text,
  facility_prefix text,
  facility_serial integer,
  name_ar text,
  name_en text,
  logo_url text,
  branches jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.slug,
    r.facility_code,
    r.facility_prefix,
    r.facility_serial,
    r.name,
    r.name_en,
    r.logo_url,
    coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', rb.id::text,
            'nameAr', rb.name_ar,
            'nameEn', coalesce(nullif(rb.name_en, ''), rb.name_ar),
            'menuSlug', coalesce(rb.menu_slug, ''),
            'isMain', rb.is_main,
            'isActive', rb.is_active
          )
          ORDER BY rb.is_main DESC, rb.created_at ASC
        )
        FROM public.restaurant_branches rb
        WHERE rb.restaurant_id = r.id
      ),
      r.branches,
      '[]'::jsonb
    ) AS branches
  FROM public.restaurants r
  WHERE (lower(r.slug) = lower(p_slug) OR lower(coalesce(r.facility_code, '')) = lower(p_slug))
    AND r.is_suspended = false
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.lookup_facility_by_code(p_prefix text, p_serial integer)
RETURNS TABLE (
  restaurant_id uuid,
  slug text,
  facility_code text,
  facility_prefix text,
  facility_serial integer,
  name_ar text,
  name_en text,
  logo_url text,
  branches jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.slug,
    r.facility_code,
    r.facility_prefix,
    r.facility_serial,
    r.name,
    r.name_en,
    r.logo_url,
    coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', rb.id::text,
            'nameAr', rb.name_ar,
            'nameEn', coalesce(nullif(rb.name_en, ''), rb.name_ar),
            'menuSlug', coalesce(rb.menu_slug, ''),
            'isMain', rb.is_main,
            'isActive', rb.is_active
          )
          ORDER BY rb.is_main DESC, rb.created_at ASC
        )
        FROM public.restaurant_branches rb
        WHERE rb.restaurant_id = r.id
      ),
      r.branches,
      '[]'::jsonb
    ) AS branches
  FROM public.restaurants r
  WHERE upper(coalesce(r.facility_prefix, '')) = upper(trim(p_prefix))
    AND r.facility_serial = p_serial
    AND r.is_suspended = false
  LIMIT 1;
$$;

DROP FUNCTION IF EXISTS public.verify_staff_portal_credentials(text, text, text);
CREATE OR REPLACE FUNCTION public.verify_staff_portal_credentials(
  p_portal text,
  p_username text,
  p_password text
)
RETURNS TABLE (
  staff_id uuid,
  restaurant_id uuid,
  name text,
  username text,
  email text,
  phone text,
  role text,
  job_title_name text,
  allowed_stations text[],
  allowed_screens text[],
  effective_permissions jsonb,
  hall_id uuid,
  branch_id text,
  branch_name text,
  must_change_password boolean,
  is_active boolean,
  suspended_type text,
  portal_token text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt_key text := lower(trim(coalesce(p_portal, ''))) || ':' || lower(trim(coalesce(p_username, '')));
  v_attempt public.staff_portal_attempts%ROWTYPE;
  v_staff public.staff_members%ROWTYPE;
  v_match boolean := false;
  v_token text;
BEGIN
  DELETE FROM public.staff_portal_sessions WHERE expires_at <= now();

  SELECT * INTO v_attempt FROM public.staff_portal_attempts WHERE attempt_key = v_attempt_key;
  IF FOUND AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > now() THEN
    RETURN;
  END IF;

  SELECT s.* INTO v_staff
  FROM public.staff_members s
  JOIN public.restaurants r ON r.id = s.restaurant_id
  WHERE (lower(r.slug) = lower(trim(p_portal)) OR lower(coalesce(r.facility_code, '')) = lower(trim(p_portal)))
    AND r.is_suspended = false
    AND lower(s.username) = lower(trim(p_username))
  LIMIT 1;

  IF FOUND THEN
    IF coalesce(v_staff.portal_password_hash, '') <> '' THEN
      v_match := (crypt(coalesce(p_password, ''), v_staff.portal_password_hash) = v_staff.portal_password_hash);
    ELSIF coalesce(v_staff.portal_password, '') <> '' THEN
      v_match := (v_staff.portal_password = p_password);
      IF v_match THEN
        UPDATE public.staff_members
        SET portal_password_hash = crypt(p_password, gen_salt('bf', 10)),
            portal_password = ''
        WHERE id = v_staff.id;
      END IF;
    END IF;
  END IF;

  IF NOT v_match THEN
    INSERT INTO public.staff_portal_attempts (attempt_key, failed_count, locked_until, updated_at)
    VALUES (v_attempt_key, 1, NULL, now())
    ON CONFLICT (attempt_key) DO UPDATE SET
      failed_count = public.staff_portal_attempts.failed_count + 1,
      locked_until = CASE
        WHEN public.staff_portal_attempts.failed_count + 1 >= 10 THEN now() + interval '30 minutes'
        WHEN public.staff_portal_attempts.failed_count + 1 >= 5 THEN now() + interval '5 minutes'
        ELSE NULL
      END,
      updated_at = now();
    RETURN;
  END IF;

  DELETE FROM public.staff_portal_attempts WHERE attempt_key = v_attempt_key;
  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.staff_portal_sessions (token, staff_id, restaurant_id, expires_at)
  VALUES (v_token, v_staff.id, v_staff.restaurant_id, now() + interval '8 hours');
  UPDATE public.staff_members SET last_login_at = now() WHERE id = v_staff.id;

  RETURN QUERY
  SELECT
    v_staff.id, v_staff.restaurant_id, v_staff.name, v_staff.username, v_staff.email, v_staff.phone,
    v_staff.role, v_staff.job_title_name, v_staff.allowed_stations, v_staff.allowed_screens,
    v_staff.effective_permissions, v_staff.hall_id, coalesce(v_staff.branch_id, ''), coalesce(v_staff.branch_name, ''),
    v_staff.must_change_password, v_staff.is_active, v_staff.suspended_type, v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.lookup_public_menu_by_slug(p_slug text)
RETURNS TABLE (
  restaurant_id uuid,
  branch_id text,
  matched_slug text,
  matched_by text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rb.restaurant_id,
    rb.id::text AS branch_id,
    rb.menu_slug AS matched_slug,
    'branch_table'::text AS matched_by
  FROM public.restaurant_branches rb
  JOIN public.restaurants r ON r.id = rb.restaurant_id
  WHERE lower(coalesce(rb.menu_slug, '')) = lower(trim(p_slug))
    AND r.is_suspended = false
  UNION ALL
  SELECT
    r.id AS restaurant_id,
    coalesce(b ->> 'id', '') AS branch_id,
    coalesce(b ->> 'menuSlug', '') AS matched_slug,
    'branch_json'::text AS matched_by
  FROM public.restaurants r
  CROSS JOIN LATERAL jsonb_array_elements(coalesce(r.branches, '[]'::jsonb)) AS b
  WHERE lower(coalesce(b ->> 'menuSlug', '')) = lower(trim(p_slug))
    AND r.is_suspended = false
  UNION ALL
  SELECT
    r.id AS restaurant_id,
    ''::text AS branch_id,
    r.slug AS matched_slug,
    'restaurant'::text AS matched_by
  FROM public.restaurants r
  WHERE lower(r.slug) = lower(trim(p_slug))
    AND r.is_suspended = false
  LIMIT 1;
$$;`,
  },
  {
    id: 'batch-07-guest-portal-sync',
    order: 7,
    titleAr: 'الدفعة ٧: ملفات الضيوف ودخول الموظفين وتحميل بيئة العمل',
    titleEn: 'Batch 7: Guest Profiles & Staff Workspace Hydration RPCs',
    summaryAr:
      'تحديث كلمة مرور الموظف وقبول الدعوة، التحقق من بنود طلبات الضيف، تسجيل/استرجاع بيانات الضيف للولاء، وتحميل بيئة عمل الصالة والكاشير.',
    summaryEn:
      'Creates update_staff_portal_password, claim_staff_invite, can_guest_insert_order_item, upsert_guest_customer, is_valid_guest_session, open_guest_table_session, guest_lookup_profile, minimized lookup_guest_profile, is_verified_portal_staff, staff_load_workspace & safe_uuid.',
    highlightsAr: ['update_staff_portal_password', 'open_guest_table_session', 'guest_lookup_profile', 'is_valid_guest_session', 'staff_load_workspace', 'safe_uuid'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 7/11: GUEST PROFILES & STAFF WORKSPACE LOADER
-- ============================================================================

DROP FUNCTION IF EXISTS public.update_staff_portal_password(uuid, text, text);
CREATE OR REPLACE FUNCTION public.update_staff_portal_password(
  p_staff_id uuid,
  p_old_password text,
  p_new_password text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_staff public.staff_members%ROWTYPE;
  v_match boolean := false;
BEGIN
  IF length(trim(coalesce(p_new_password, ''))) < 6 THEN
    RETURN false;
  END IF;

  SELECT * INTO v_staff FROM public.staff_members WHERE id = p_staff_id LIMIT 1;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF coalesce(v_staff.portal_password_hash, '') <> '' THEN
    v_match := (crypt(coalesce(p_old_password, ''), v_staff.portal_password_hash) = v_staff.portal_password_hash);
  ELSIF coalesce(v_staff.portal_password, '') <> '' THEN
    v_match := (v_staff.portal_password = p_old_password);
  END IF;

  IF NOT v_match THEN
    RETURN false;
  END IF;

  UPDATE public.staff_members
  SET portal_password_hash = crypt(trim(p_new_password), gen_salt('bf', 10)),
      portal_password = '',
      must_change_password = false,
      last_login_at = now()
  WHERE id = p_staff_id;

  DELETE FROM public.staff_portal_sessions WHERE staff_id = p_staff_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_staff_member_secure(
  p_id uuid,
  p_rest_id uuid,
  p_name text,
  p_username text,
  p_phone text DEFAULT '',
  p_email text DEFAULT '',
  p_role text DEFAULT 'station_staff',
  p_job_title_name text DEFAULT '',
  p_allowed_screens text[] DEFAULT ARRAY[]::text[],
  p_allowed_stations text[] DEFAULT ARRAY[]::text[],
  p_effective_permissions jsonb DEFAULT '{}'::jsonb,
  p_invite_code text DEFAULT '',
  p_branch_id text DEFAULT '',
  p_branch_name text DEFAULT '',
  p_birth_date text DEFAULT '',
  p_is_active boolean DEFAULT true,
  p_must_change_password boolean DEFAULT true,
  p_initial_password text DEFAULT NULL
)
RETURNS TABLE (
  staff_id uuid,
  temp_password text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_boss boolean;
  v_actor_role text;
  v_actor_rank integer := 0;
  v_target_rank integer := 0;
  v_plain_password text;
  v_staff_id uuid := coalesce(p_id, gen_random_uuid());
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode = '42501';
  END IF;

  v_is_boss := public.is_super_admin() OR public.is_restaurant_owner(p_rest_id);
  IF NOT v_is_boss THEN
    IF NOT public.staff_has_permission(p_rest_id, 'canManageStaff') THEN
      RAISE EXCEPTION 'Permission denied: canManageStaff required' USING errcode = '42501';
    END IF;
    SELECT s.role INTO v_actor_role
    FROM public.staff_members s
    WHERE s.restaurant_id = p_rest_id AND s.user_id = v_uid AND s.is_active = true
    LIMIT 1;
    IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'general_manager', 'manager') THEN
      RAISE EXCEPTION 'Permission denied: insufficient role to create staff' USING errcode = '42501';
    END IF;
    IF lower(coalesce(p_role, '')) = 'owner' THEN
      RAISE EXCEPTION 'Permission denied: only owner or super admin can grant owner role' USING errcode = '42501';
    END IF;
    v_actor_rank := CASE lower(coalesce(v_actor_role, ''))
      WHEN 'owner' THEN 100 WHEN 'general_manager' THEN 90 WHEN 'manager' THEN 80 ELSE 20 END;
    v_target_rank := CASE lower(coalesce(p_role, ''))
      WHEN 'owner' THEN 100 WHEN 'general_manager' THEN 90 WHEN 'manager' THEN 80
      WHEN 'branch_manager' THEN 70 WHEN 'accountant' THEN 65 WHEN 'hall_manager' THEN 60
      WHEN 'cashier' THEN 40 WHEN 'captain' THEN 35 WHEN 'host' THEN 35
      WHEN 'kitchen' THEN 30 WHEN 'bar' THEN 30 WHEN 'pastry' THEN 30
      WHEN 'station_staff' THEN 25 ELSE 20 END;
    IF v_actor_rank <= v_target_rank THEN
      RAISE EXCEPTION 'Permission denied: cannot create staff with equal or higher role' USING errcode = '42501';
    END IF;
  END IF;

  IF p_initial_password IS NOT NULL AND length(trim(p_initial_password)) >= 6 THEN
    v_plain_password := trim(p_initial_password);
  ELSE
    v_plain_password := substr(
      regexp_replace(encode(gen_random_bytes(12), 'base64'), '[^A-Za-z0-9]', '', 'g'),
      1, 10
    );
  END IF;

  INSERT INTO public.staff_members (
    id, restaurant_id, owner_id, name, username, phone, email, role,
    job_title_name, allowed_screens, allowed_stations, effective_permissions,
    invite_code, branch_id, branch_name, birth_date, is_active,
    must_change_password, portal_password, portal_password_hash
  ) VALUES (
    v_staff_id, p_rest_id, v_uid, trim(p_name), lower(trim(p_username)),
    coalesce(p_phone, ''), coalesce(p_email, ''), coalesce(p_role, 'station_staff'),
    coalesce(p_job_title_name, ''), coalesce(p_allowed_screens, ARRAY[]::text[]),
    coalesce(p_allowed_stations, ARRAY[]::text[]), coalesce(p_effective_permissions, '{}'::jsonb),
    coalesce(p_invite_code, ''), coalesce(p_branch_id, ''), coalesce(p_branch_name, ''),
    coalesce(p_birth_date, ''), coalesce(p_is_active, true),
    coalesce(p_must_change_password, true), '', crypt(v_plain_password, gen_salt('bf', 10))
  );

  RETURN QUERY SELECT v_staff_id, v_plain_password;
END;
$$;
GRANT EXECUTE ON FUNCTION public.create_staff_member_secure(uuid, uuid, text, text, text, text, text, text, text[], text[], jsonb, text, text, text, text, boolean, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_staff_invite(p_slug text, p_username text, p_invite_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rest_id uuid;
  v_updated integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  SELECT id INTO v_rest_id
  FROM public.restaurants
  WHERE lower(slug) = lower(p_slug) OR lower(coalesce(facility_code, '')) = lower(p_slug)
  LIMIT 1;
  IF v_rest_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.staff_members
  SET user_id = auth.uid(),
      last_login_at = now()
  WHERE restaurant_id = v_rest_id
    AND lower(username) = lower(p_username)
    AND (invite_code = p_invite_code OR invite_code = '')
    AND (user_id IS NULL OR user_id = auth.uid());

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_guest_insert_order_item(p_order_id uuid, p_rest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.restaurants r ON r.id = o.restaurant_id
    WHERE o.id = p_order_id
      AND o.restaurant_id = p_rest_id
      AND (
        (r.is_open = true AND r.is_suspended = false)
        OR public.has_restaurant_access(p_rest_id)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.upsert_guest_customer(
  p_rest_id uuid,
  p_full_name text,
  p_phone text,
  p_preferred_order_type text DEFAULT 'dine_in',
  p_address text DEFAULT '',
  p_favorite_item_ids text[] DEFAULT NULL,
  p_last_order_items jsonb DEFAULT NULL,
  p_increment_orders boolean DEFAULT false,
  p_birth_date text DEFAULT '',
  p_branch_id text DEFAULT '',
  p_branch_name text DEFAULT ''
)
RETURNS TABLE (
  id uuid,
  restaurant_id uuid,
  full_name text,
  phone text,
  preferred_order_type text,
  address text,
  birth_date text,
  branch_id text,
  branch_name text,
  total_orders integer,
  dine_in_count integer,
  pickup_count integer,
  delivery_count integer,
  first_order_discount_used boolean,
  favorite_item_ids text[],
  last_order_items jsonb,
  last_visit_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type text := CASE WHEN p_preferred_order_type IN ('dine_in', 'delivery', 'pickup') THEN p_preferred_order_type ELSE 'dine_in' END;
  v_phone text := trim(coalesce(p_phone, ''));
BEGIN
  IF v_phone = '' THEN
    RETURN;
  END IF;

  INSERT INTO public.customers (
    restaurant_id, full_name, phone, preferred_order_type, address, birth_date, branch_id, branch_name,
    total_orders, dine_in_count, pickup_count, delivery_count, favorite_item_ids, last_order_items, last_visit_at
  )
  VALUES (
    p_rest_id,
    coalesce(nullif(trim(p_full_name), ''), 'Guest'),
    v_phone,
    v_type,
    coalesce(p_address, ''),
    coalesce(nullif(trim(p_birth_date), ''), ''),
    coalesce(p_branch_id, ''),
    coalesce(p_branch_name, ''),
    CASE WHEN p_increment_orders THEN 1 ELSE 0 END,
    CASE WHEN p_increment_orders AND v_type = 'dine_in' THEN 1 ELSE 0 END,
    CASE WHEN p_increment_orders AND v_type = 'pickup' THEN 1 ELSE 0 END,
    CASE WHEN p_increment_orders AND v_type = 'delivery' THEN 1 ELSE 0 END,
    coalesce(p_favorite_item_ids, ARRAY[]::text[]),
    coalesce(p_last_order_items, '[]'::jsonb),
    now()
  )
  ON CONFLICT (restaurant_id, phone) DO UPDATE SET
    full_name = coalesce(nullif(trim(EXCLUDED.full_name), ''), public.customers.full_name),
    preferred_order_type = v_type,
    address = CASE WHEN coalesce(EXCLUDED.address, '') <> '' THEN EXCLUDED.address ELSE public.customers.address END,
    birth_date = CASE WHEN coalesce(EXCLUDED.birth_date, '') <> '' THEN EXCLUDED.birth_date ELSE public.customers.birth_date END,
    branch_id = CASE WHEN coalesce(EXCLUDED.branch_id, '') <> '' THEN EXCLUDED.branch_id ELSE public.customers.branch_id END,
    branch_name = CASE WHEN coalesce(EXCLUDED.branch_name, '') <> '' THEN EXCLUDED.branch_name ELSE public.customers.branch_name END,
    total_orders = CASE WHEN p_increment_orders THEN public.customers.total_orders + 1 ELSE public.customers.total_orders END,
    dine_in_count = CASE WHEN p_increment_orders AND v_type = 'dine_in' THEN public.customers.dine_in_count + 1 ELSE public.customers.dine_in_count END,
    pickup_count = CASE WHEN p_increment_orders AND v_type = 'pickup' THEN public.customers.pickup_count + 1 ELSE public.customers.pickup_count END,
    delivery_count = CASE WHEN p_increment_orders AND v_type = 'delivery' THEN public.customers.delivery_count + 1 ELSE public.customers.delivery_count END,
    first_order_discount_used = CASE WHEN p_increment_orders AND public.customers.total_orders = 0 THEN true ELSE public.customers.first_order_discount_used END,
    favorite_item_ids = coalesce(p_favorite_item_ids, public.customers.favorite_item_ids),
    last_order_items = coalesce(p_last_order_items, public.customers.last_order_items),
    last_visit_at = now();

  RETURN QUERY
  SELECT
    c.id, c.restaurant_id, c.full_name, c.phone, c.preferred_order_type,
    c.address, coalesce(c.birth_date, ''), coalesce(c.branch_id, ''), coalesce(c.branch_name, ''),
    c.total_orders, coalesce(c.dine_in_count, 0), coalesce(c.pickup_count, 0), coalesce(c.delivery_count, 0),
    c.first_order_discount_used, c.favorite_item_ids, c.last_order_items, c.last_visit_at
  FROM public.customers c
  WHERE c.restaurant_id = p_rest_id AND c.phone = v_phone
  LIMIT 1;
END;
$$;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.table_sessions
  ADD COLUMN IF NOT EXISTS guest_token text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

ALTER TABLE public.table_sessions
  ALTER COLUMN guest_token SET DEFAULT encode(gen_random_bytes(16), 'hex'),
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '4 hours');

CREATE INDEX IF NOT EXISTS idx_table_sessions_guest_token
  ON public.table_sessions (restaurant_id, guest_token);

CREATE OR REPLACE FUNCTION public.is_valid_guest_session(
  p_rest_id uuid,
  p_token text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT length(trim(coalesce(p_token, ''))) >= 16
    AND EXISTS (
      SELECT 1
      FROM public.table_sessions ts
      JOIN public.restaurants r ON r.id = ts.restaurant_id
      WHERE ts.restaurant_id = p_rest_id
        AND ts.guest_token = trim(p_token)
        AND ts.status = 'active'
        AND ts.expires_at > now()
        AND r.is_suspended = false
    );
$$;

CREATE OR REPLACE FUNCTION public.open_guest_table_session(
  p_rest_id uuid,
  p_table_number text,
  p_hall_name text DEFAULT ''
)
RETURNS TABLE (
  session_id uuid,
  guest_token text,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table text := coalesce(nullif(trim(p_table_number), ''), 'GENERAL');
  v_hall text := trim(coalesce(p_hall_name, ''));
  v_row public.table_sessions%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = p_rest_id AND r.is_suspended = false
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.table_sessions (
    restaurant_id, hall_name, table_number, status, guest_token, expires_at, updated_at
  ) VALUES (
    p_rest_id, v_hall, v_table, 'active',
    encode(gen_random_bytes(16), 'hex'),
    now() + interval '4 hours',
    now()
  )
  RETURNING * INTO v_row;

  RETURN QUERY SELECT v_row.id, v_row.guest_token, v_row.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_lookup_profile(
  p_rest_id uuid,
  p_phone text,
  p_session_token text
)
RETURNS TABLE (
  id uuid,
  full_name text,
  preferred_order_type text,
  address text,
  birth_date text,
  branch_id text,
  branch_name text,
  total_orders integer,
  dine_in_count integer,
  pickup_count integer,
  delivery_count integer,
  first_order_discount_used boolean,
  favorite_item_ids text[],
  last_order_items jsonb,
  last_visit_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.full_name,
    c.preferred_order_type,
    c.address,
    coalesce(c.birth_date, ''),
    coalesce(c.branch_id, ''),
    coalesce(c.branch_name, ''),
    c.total_orders,
    coalesce(c.dine_in_count, 0),
    coalesce(c.pickup_count, 0),
    coalesce(c.delivery_count, 0),
    c.first_order_discount_used,
    c.favorite_item_ids,
    c.last_order_items,
    c.last_visit_at
  FROM public.customers c
  JOIN public.restaurants r ON r.id = c.restaurant_id
  WHERE public.is_valid_guest_session(p_rest_id, p_session_token)
    AND c.restaurant_id = p_rest_id
    AND r.is_suspended = false
    AND length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) >= 8
    AND regexp_replace(c.phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  LIMIT 1;
$$;

DROP FUNCTION IF EXISTS public.lookup_guest_profile(uuid, text);
CREATE OR REPLACE FUNCTION public.lookup_guest_profile(p_rest_id uuid, p_phone text)
RETURNS TABLE (
  full_name text,
  total_orders integer,
  first_order_discount_used boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.full_name,
    c.total_orders,
    c.first_order_discount_used
  FROM public.customers c
  JOIN public.restaurants r ON r.id = c.restaurant_id
  WHERE c.restaurant_id = p_rest_id
    AND r.is_suspended = false
    AND length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) >= 8
    AND regexp_replace(c.phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  LIMIT 1;
$$;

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

CREATE OR REPLACE FUNCTION public.safe_uuid(p_text text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_text IS NULL OR trim(p_text) = '' THEN
    RETURN NULL;
  END IF;
  RETURN trim(p_text)::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;`,
  },
  {
    id: 'batch-08-live-orders-rpcs',
    order: 8,
    titleAr: 'الدفعة ٨: دوال إرسال الطلبات الحية ونداءات الضيوف',
    titleEn: 'Batch 8: Live Order Dispatch & Guest Service Calls RPCs',
    summaryAr:
      'دوال مزامنة الطلبات الفورية من الكاشير والكابتن (staff_upsert_order)، إرسال طلبات الضيوف من المنيو (guest_submit_order) ونداء الخدمة وطلب الفاتورة (guest_create_service_call).',
    summaryEn:
      'Creates staff_upsert_order, guest_submit_order & guest_create_service_call RPCs with automatic table status synchronization.',
    highlightsAr: ['staff_upsert_order', 'guest_submit_order', 'guest_create_service_call'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 8/11: LIVE ORDERS & GUEST SERVICE CALLS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.staff_upsert_order(p_rest_id uuid, p_staff_id uuid, p_order jsonb, p_items jsonb DEFAULT '[]'::jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_shift_id uuid;
  v_order_type text;
  v_table_number text;
  v_status text;
  v_item jsonb;
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN false;
  END IF;

  v_order_id := coalesce(public.safe_uuid(p_order ->> 'id'), gen_random_uuid());
  v_shift_id := public.safe_uuid(p_order ->> 'shiftId');
  IF v_shift_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.shifts sh WHERE sh.id = v_shift_id AND sh.restaurant_id = p_rest_id
  ) THEN
    v_shift_id := NULL;
  END IF;

  v_order_type := coalesce(nullif(p_order ->> 'orderType', ''), 'dine_in');
  v_table_number := trim(coalesce(p_order ->> 'tableNumber', ''));
  v_status := coalesce(nullif(p_order ->> 'status', ''), 'pending');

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
    v_order_type,
    coalesce(p_order ->> 'branchId', ''),
    coalesce(p_order ->> 'branchName', ''),
    coalesce(p_order ->> 'hallName', ''),
    v_table_number,
    coalesce(p_order ->> 'deliveryAddress', ''),
    coalesce(p_order ->> 'notes', ''),
    coalesce((p_order ->> 'subtotal')::numeric, 0),
    coalesce((p_order ->> 'serviceCharge')::numeric, 0),
    coalesce((p_order ->> 'taxAmount')::numeric, 0),
    coalesce((p_order ->> 'discountAmount')::numeric, 0),
    coalesce(p_order ->> 'promoCode', ''),
    coalesce((p_order ->> 'total')::numeric, 0),
    v_status,
    v_shift_id,
    CASE WHEN (p_order ->> 'paymentMethod') IN ('cash', 'visa', 'split') THEN (p_order ->> 'paymentMethod') ELSE NULL END,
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
        coalesce(public.safe_uuid(v_item ->> 'id'), gen_random_uuid()),
        v_order_id,
        p_rest_id,
        public.safe_uuid(v_item ->> 'menuItemId'),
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
        CASE WHEN (v_item ->> 'prepState') IN ('pending', 'preparing', 'ready', 'served') THEN (v_item ->> 'prepState') ELSE 'pending' END,
        coalesce(v_item ->> 'updatedByName', '')
      );
    END LOOP;
  END IF;

  IF v_order_type = 'dine_in' AND v_table_number <> '' THEN
    IF v_status IN ('pending', 'preparing') THEN
      UPDATE public.restaurant_tables
      SET status = CASE WHEN status = 'empty' THEN 'occupied' ELSE status END,
          occupied_since = coalesce(occupied_since, now()),
          updated_at = now()
      WHERE restaurant_id = p_rest_id AND lower(trim(table_number)) = lower(v_table_number);
    ELSIF v_status IN ('completed', 'cancelled') THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.restaurant_id = p_rest_id
          AND o.order_type = 'dine_in'
          AND lower(trim(coalesce(o.table_number, ''))) = lower(v_table_number)
          AND o.status NOT IN ('completed', 'cancelled')
      ) THEN
        UPDATE public.restaurant_tables
        SET status = 'empty', occupied_since = NULL, updated_at = now()
        WHERE restaurant_id = p_rest_id AND lower(trim(table_number)) = lower(v_table_number);
      END IF;
    END IF;
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_submit_order(
  p_rest_id uuid,
  p_order jsonb,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_shift_id uuid;
  v_order_type text;
  v_table_number text;
  v_item jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = p_rest_id
      AND ((r.is_open = true AND r.is_suspended = false) OR public.has_restaurant_access(p_rest_id))
  ) THEN
    RETURN false;
  END IF;

  v_order_id := coalesce(public.safe_uuid(p_order ->> 'id'), gen_random_uuid());
  v_shift_id := public.safe_uuid(p_order ->> 'shiftId');
  IF v_shift_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.shifts sh WHERE sh.id = v_shift_id AND sh.restaurant_id = p_rest_id
  ) THEN
    v_shift_id := NULL;
  END IF;

  v_order_type := CASE WHEN (p_order ->> 'orderType') IN ('dine_in', 'delivery', 'pickup') THEN (p_order ->> 'orderType') ELSE 'dine_in' END;
  v_table_number := trim(coalesce(p_order ->> 'tableNumber', ''));

  INSERT INTO public.orders (
    id, restaurant_id, order_number, customer_name, customer_phone, order_type,
    branch_id, branch_name, hall_name, table_number, delivery_address, notes,
    subtotal, service_charge, tax_amount, discount_amount, promo_code, total, status,
    shift_id, created_at
  ) VALUES (
    v_order_id,
    p_rest_id,
    coalesce(p_order ->> 'orderNumber', 'ORD-1'),
    coalesce(p_order ->> 'customerName', 'Guest'),
    coalesce(p_order ->> 'customerPhone', ''),
    v_order_type,
    coalesce(p_order ->> 'branchId', ''),
    coalesce(p_order ->> 'branchName', ''),
    coalesce(p_order ->> 'hallName', ''),
    v_table_number,
    coalesce(p_order ->> 'deliveryAddress', ''),
    coalesce(p_order ->> 'notes', ''),
    coalesce((p_order ->> 'subtotal')::numeric, 0),
    coalesce((p_order ->> 'serviceCharge')::numeric, 0),
    coalesce((p_order ->> 'taxAmount')::numeric, 0),
    coalesce((p_order ->> 'discountAmount')::numeric, 0),
    coalesce(p_order ->> 'promoCode', ''),
    coalesce((p_order ->> 'total')::numeric, 0),
    'pending',
    v_shift_id,
    coalesce(NULLIF(p_order ->> 'createdAt', '')::timestamptz, now())
  )
  ON CONFLICT (id) DO NOTHING;

  IF jsonb_typeof(p_items) = 'array' AND jsonb_array_length(p_items) > 0 THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
      INSERT INTO public.order_items (
        id, order_id, restaurant_id, menu_item_id, station_key, station_name,
        item_name, item_name_en, size_name, addon_names, quantity, unit_price,
        line_total, notes, guest_name, prep_state
      ) VALUES (
        coalesce(public.safe_uuid(v_item ->> 'id'), gen_random_uuid()),
        v_order_id,
        p_rest_id,
        public.safe_uuid(v_item ->> 'menuItemId'),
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
        'pending'
      )
      ON CONFLICT (id) DO NOTHING;
    END LOOP;
  END IF;

  IF v_order_type = 'dine_in' AND v_table_number <> '' THEN
    UPDATE public.restaurant_tables
    SET status = CASE WHEN status = 'empty' THEN 'occupied' ELSE status END,
        occupied_since = coalesce(occupied_since, now()),
        updated_at = now()
    WHERE restaurant_id = p_rest_id AND lower(trim(table_number)) = lower(v_table_number);
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_create_service_call(
  p_id uuid,
  p_rest_id uuid,
  p_hall_name text,
  p_table_number text,
  p_guest_name text,
  p_call_type text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_call_type text;
  v_table_number text := trim(coalesce(p_table_number, ''));
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = p_rest_id
      AND ((r.is_open = true AND r.is_suspended = false) OR public.has_restaurant_access(p_rest_id))
  ) THEN
    RETURN false;
  END IF;

  v_call_type := CASE
    WHEN p_call_type IN ('call_waiter', 'clean_table', 'request_napkins', 'request_bill_cash', 'request_bill_card', 'cutlery_water')
      THEN p_call_type
    ELSE 'call_waiter'
  END;

  INSERT INTO public.service_calls (
    id, restaurant_id, hall_name, table_number, guest_name, call_type, status
  ) VALUES (
    coalesce(p_id, gen_random_uuid()),
    p_rest_id,
    coalesce(p_hall_name, ''),
    v_table_number,
    coalesce(nullif(trim(p_guest_name), ''), 'Guest'),
    v_call_type,
    'pending'
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_call_type IN ('request_bill_cash', 'request_bill_card') AND v_table_number <> '' THEN
    UPDATE public.restaurant_tables
    SET status = 'bill_requested',
        occupied_since = coalesce(occupied_since, now()),
        updated_at = now()
    WHERE restaurant_id = p_rest_id AND lower(trim(table_number)) = lower(v_table_number);
  END IF;

  RETURN true;
END;
$$;`,
  },
  {
    id: 'batch-09-kds-shifts-grants',
    order: 9,
    titleAr: 'الدفعة ٩: دوال المطبخ والورديات وتصاريح الدوال',
    titleEn: 'Batch 9: KDS Prep, Shift & Service Call RPCs + Function Grants',
    summaryAr:
      'دوال تحديث حالة تحضير الأصناف بالمطبخ، تحديث الطاولات، إدارة الورديات والدرج، معالجة نداءات الخدمة، ومنح تصاريح GRANT EXECUTE لكافة الدوال.',
    summaryEn:
      'Creates staff_update_order_item_prep, staff_update_table_status, staff_manage_shift, staff_resolve_service_call & GRANT EXECUTE statements.',
    highlightsAr: ['staff_update_order_item_prep', 'staff_update_table_status', 'staff_manage_shift', 'staff_resolve_service_call', 'GRANT EXECUTE'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 9/11: KDS, SHIFTS, SERVICE CALLS & GRANTS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.staff_update_order_item_prep(
  p_rest_id uuid,
  p_staff_id uuid,
  p_order_id uuid,
  p_item_id uuid,
  p_prep_state text,
  p_actor_name text DEFAULT ''
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state text;
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN false;
  END IF;

  v_state := CASE WHEN p_prep_state IN ('pending', 'preparing', 'ready', 'served') THEN p_prep_state ELSE 'pending' END;

  UPDATE public.order_items
  SET prep_state = v_state,
      updated_by_name = coalesce(p_actor_name, ''),
      updated_at = now()
  WHERE id = p_item_id AND order_id = p_order_id AND restaurant_id = p_rest_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.orders o
  SET status = CASE
    WHEN o.status IN ('completed', 'cancelled') THEN o.status
    WHEN EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = o.id AND oi.prep_state IN ('preparing', 'ready')) THEN 'preparing'
    ELSE 'pending'
  END,
  updated_at = now()
  WHERE o.id = p_order_id AND o.restaurant_id = p_rest_id;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_update_table_status(
  p_rest_id uuid,
  p_staff_id uuid,
  p_table_id uuid,
  p_status text,
  p_occupied_since timestamptz DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN false;
  END IF;

  UPDATE public.restaurant_tables
  SET status = CASE WHEN p_status IN ('empty', 'occupied', 'bill_requested', 'overdue') THEN p_status ELSE status END,
      occupied_since = CASE WHEN p_status = 'empty' THEN NULL ELSE coalesce(p_occupied_since, occupied_since, now()) END,
      updated_at = now()
  WHERE id = p_table_id AND restaurant_id = p_rest_id;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_manage_shift(
  p_rest_id uuid,
  p_staff_id uuid,
  p_shift jsonb,
  p_expense jsonb DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shift_id uuid;
  v_exp_id uuid;
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN false;
  END IF;

  v_shift_id := coalesce(public.safe_uuid(p_shift ->> 'id'), gen_random_uuid());

  INSERT INTO public.shifts (
    id, restaurant_id, branch_id, branch_name, cashier_name, slot_name,
    opening_float, cash_sales, visa_sales, expenses_total, drawer_diff_total,
    expected_cash, net_cash_to_remit, actual_cash, variance, status, started_at, ended_at
  ) VALUES (
    v_shift_id,
    p_rest_id,
    coalesce(p_shift ->> 'branchId', ''),
    coalesce(p_shift ->> 'branchName', ''),
    coalesce(p_shift ->> 'cashierName', 'Cashier'),
    coalesce(p_shift ->> 'slotName', 'Default Shift'),
    coalesce((p_shift ->> 'openingFloat')::numeric, 0),
    coalesce((p_shift ->> 'cashSales')::numeric, 0),
    coalesce((p_shift ->> 'visaSales')::numeric, 0),
    coalesce((p_shift ->> 'expensesTotal')::numeric, 0),
    coalesce((p_shift ->> 'drawerDiffTotal')::numeric, 0),
    coalesce((p_shift ->> 'expectedCash')::numeric, 0),
    coalesce((p_shift ->> 'netCashToRemit')::numeric, 0),
    NULLIF(p_shift ->> 'actualCash', '')::numeric,
    NULLIF(p_shift ->> 'variance', '')::numeric,
    CASE WHEN (p_shift ->> 'status') = 'closed' THEN 'closed' ELSE 'open' END,
    coalesce(NULLIF(p_shift ->> 'startedAt', '')::timestamptz, now()),
    NULLIF(p_shift ->> 'endedAt', '')::timestamptz
  )
  ON CONFLICT (id) DO UPDATE SET
    opening_float = EXCLUDED.opening_float,
    cash_sales = EXCLUDED.cash_sales,
    visa_sales = EXCLUDED.visa_sales,
    expenses_total = EXCLUDED.expenses_total,
    drawer_diff_total = EXCLUDED.drawer_diff_total,
    expected_cash = EXCLUDED.expected_cash,
    net_cash_to_remit = EXCLUDED.net_cash_to_remit,
    actual_cash = EXCLUDED.actual_cash,
    variance = EXCLUDED.variance,
    status = EXCLUDED.status,
    ended_at = EXCLUDED.ended_at,
    updated_at = now();

  IF p_expense IS NOT NULL AND (p_expense ->> 'id') IS NOT NULL THEN
    v_exp_id := coalesce(public.safe_uuid(p_expense ->> 'id'), gen_random_uuid());
    INSERT INTO public.drawer_expenses (
      id, restaurant_id, branch_id, shift_id, cashier_name, amount, description, note, created_at
    ) VALUES (
      v_exp_id,
      p_rest_id,
      coalesce(p_expense ->> 'branchId', ''),
      v_shift_id,
      coalesce(p_expense ->> 'cashierName', 'Cashier'),
      greatest(0.01, coalesce((p_expense ->> 'amount')::numeric, 1)),
      coalesce(p_expense ->> 'description', 'Expense'),
      coalesce(p_expense ->> 'note', ''),
      coalesce(NULLIF(p_expense ->> 'createdAt', '')::timestamptz, now())
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_resolve_service_call(
  p_rest_id uuid,
  p_staff_id uuid,
  p_call_id uuid,
  p_status text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    RETURN false;
  END IF;

  UPDATE public.service_calls
  SET status = CASE WHEN p_status IN ('pending', 'acknowledged', 'resolved') THEN p_status ELSE status END,
      updated_at = now()
  WHERE id = p_call_id AND restaurant_id = p_rest_id;

  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_staff_portal_info(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_facility_by_code(text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_staff_portal_credentials(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_public_menu_by_slug(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_staff_portal_password(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_staff_invite(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_guest_insert_order_item(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_guest_customer(uuid, text, text, text, text, text[], jsonb, boolean, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_guest_session(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_guest_table_session(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_lookup_profile(uuid, text, text) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.lookup_guest_profile(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.safe_uuid(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_verified_portal_staff(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_load_workspace(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_upsert_order(uuid, uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_submit_order(uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_create_service_call(uuid, uuid, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_update_order_item_prep(uuid, uuid, uuid, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_update_table_status(uuid, uuid, uuid, text, timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_manage_shift(uuid, uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_resolve_service_call(uuid, uuid, uuid, text) TO anon, authenticated;`,
  },
  {
    id: 'batch-10-triggers-core-rls',
    order: 10,
    titleAr: 'الدفعة ١٠: مشغلات التحديث وحماية العزل RLS للجداول الأساسية',
    titleEn: 'Batch 10: Updated Triggers & Multi-Tenant Core RLS Policies',
    summaryAr:
      'ربط مشغلات updated_at التلقائية وتفعيل سياسات العزل الصارمة Row Level Security لكافة جداول المنصة وسفرة وصالتي.',
    summaryEn:
      'Applies updated_at triggers across core + TYGOS tables and configures Row Level Security policies for all core multi-tenant tables.',
    highlightsAr: ['trg_updated_at_*', 'ENABLE ROW LEVEL SECURITY', 'profiles_self_or_superadmin', 'restaurants_owner_insert', 'orders_tenant_read'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 10/11: TRIGGERS & CORE RLS POLICIES
-- ============================================================================

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'platform_settings', 'platform_promo_codes', 'restaurants',
    'restaurant_branches', 'custom_themes', 'prep_stations', 'job_titles',
    'staff_members', 'halls', 'restaurant_tables', 'menu_categories',
    'menu_items', 'customers', 'table_sessions', 'service_calls', 'shifts',
    'orders', 'order_items', 'whatsapp_sessions',
    'tygos_warehouses', 'tygos_inventory_items', 'tygos_recipes', 'tygos_suppliers',
    'tygos_purchase_orders', 'tygos_accounts', 'tygos_treasuries', 'tygos_hr_profiles', 'tygos_crm_campaigns'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_updated_at_%I ON public.%I;', t, t);
      EXECUTE format('CREATE TRIGGER trg_updated_at_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();', t, t);
    END IF;
  END LOOP;
END;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prep_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_titles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.halls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drawer_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thermal_print_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_self_or_superadmin" ON public.profiles;
CREATE POLICY "profiles_self_or_superadmin" ON public.profiles
  FOR ALL USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "platform_settings_public_read" ON public.platform_settings;
CREATE POLICY "platform_settings_public_read" ON public.platform_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "platform_settings_superadmin_write" ON public.platform_settings;
CREATE POLICY "platform_settings_superadmin_write" ON public.platform_settings FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "platform_promos_public_read" ON public.platform_promo_codes;
CREATE POLICY "platform_promos_public_read" ON public.platform_promo_codes FOR SELECT USING (is_active = true OR public.is_super_admin());
DROP POLICY IF EXISTS "platform_promos_superadmin_write" ON public.platform_promo_codes;
CREATE POLICY "platform_promos_superadmin_write" ON public.platform_promo_codes FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "restaurants_public_read" ON public.restaurants;
CREATE POLICY "restaurants_public_read" ON public.restaurants
  FOR SELECT USING ((is_suspended = false) OR public.has_restaurant_access(id));
DROP POLICY IF EXISTS "restaurants_owner_insert" ON public.restaurants;
CREATE POLICY "restaurants_owner_insert" ON public.restaurants
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND (owner_id = auth.uid() OR public.is_super_admin()));
DROP POLICY IF EXISTS "restaurants_owner_update" ON public.restaurants;
CREATE POLICY "restaurants_owner_update" ON public.restaurants
  FOR UPDATE USING (public.is_restaurant_owner(id) OR public.is_super_admin())
  WITH CHECK (public.is_restaurant_owner(id) OR public.is_super_admin());
DROP POLICY IF EXISTS "restaurants_superadmin_delete" ON public.restaurants;
CREATE POLICY "restaurants_superadmin_delete" ON public.restaurants
  FOR DELETE USING (public.is_super_admin());

DROP POLICY IF EXISTS "branches_public_read" ON public.restaurant_branches;
CREATE POLICY "branches_public_read" ON public.restaurant_branches
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_suspended = false)
    OR public.has_restaurant_access(restaurant_id)
  );
DROP POLICY IF EXISTS "branches_owner_write" ON public.restaurant_branches;
CREATE POLICY "branches_owner_write" ON public.restaurant_branches
  FOR ALL USING (public.is_restaurant_owner(restaurant_id) OR public.is_super_admin())
  WITH CHECK (public.is_restaurant_owner(restaurant_id) OR public.is_super_admin());

DROP POLICY IF EXISTS "custom_themes_read" ON public.custom_themes;
CREATE POLICY "custom_themes_read" ON public.custom_themes
  FOR SELECT USING (is_global = true OR (restaurant_id IS NOT NULL AND public.has_restaurant_access(restaurant_id)) OR public.is_super_admin());
DROP POLICY IF EXISTS "custom_themes_write" ON public.custom_themes;
CREATE POLICY "custom_themes_write" ON public.custom_themes
  FOR ALL USING (public.is_super_admin() OR (restaurant_id IS NOT NULL AND public.is_restaurant_owner(restaurant_id)))
  WITH CHECK (public.is_super_admin() OR (restaurant_id IS NOT NULL AND public.is_restaurant_owner(restaurant_id)));

DROP POLICY IF EXISTS "prep_stations_read" ON public.prep_stations;
CREATE POLICY "prep_stations_read" ON public.prep_stations FOR SELECT USING (true);
DROP POLICY IF EXISTS "prep_stations_write" ON public.prep_stations;
CREATE POLICY "prep_stations_write" ON public.prep_stations
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canManageStations'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageStations'));

DROP POLICY IF EXISTS "job_titles_read" ON public.job_titles;
CREATE POLICY "job_titles_read" ON public.job_titles FOR SELECT USING (public.has_restaurant_access(restaurant_id));
DROP POLICY IF EXISTS "job_titles_write" ON public.job_titles;
CREATE POLICY "job_titles_write" ON public.job_titles
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canManageStaff'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageStaff'));

DROP POLICY IF EXISTS "staff_members_read" ON public.staff_members;
CREATE POLICY "staff_members_read" ON public.staff_members FOR SELECT USING (public.has_restaurant_access(restaurant_id) OR user_id = auth.uid());
DROP POLICY IF EXISTS "staff_members_write" ON public.staff_members;
CREATE POLICY "staff_members_write" ON public.staff_members
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canManageStaff') OR public.is_restaurant_owner(restaurant_id))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageStaff') OR public.is_restaurant_owner(restaurant_id));
DROP POLICY IF EXISTS "staff_members_self_password_flag" ON public.staff_members;
CREATE POLICY "staff_members_self_password_flag" ON public.staff_members
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "staff_invites_access" ON public.staff_invites;
CREATE POLICY "staff_invites_access" ON public.staff_invites
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canManageStaff'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageStaff'));

DROP POLICY IF EXISTS "halls_public_read" ON public.halls;
CREATE POLICY "halls_public_read" ON public.halls FOR SELECT USING (true);
DROP POLICY IF EXISTS "halls_write" ON public.halls;
CREATE POLICY "halls_write" ON public.halls
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canManageHalls'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageHalls'));

DROP POLICY IF EXISTS "tables_public_read" ON public.restaurant_tables;
CREATE POLICY "tables_public_read" ON public.restaurant_tables FOR SELECT USING (true);
DROP POLICY IF EXISTS "tables_write" ON public.restaurant_tables;
CREATE POLICY "tables_write" ON public.restaurant_tables
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canManageHalls'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageHalls'));

DROP POLICY IF EXISTS "menu_categories_public_read" ON public.menu_categories;
CREATE POLICY "menu_categories_public_read" ON public.menu_categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "menu_categories_write" ON public.menu_categories;
CREATE POLICY "menu_categories_write" ON public.menu_categories
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canEditMenu'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canEditMenu'));

DROP POLICY IF EXISTS "menu_items_public_read" ON public.menu_items;
CREATE POLICY "menu_items_public_read" ON public.menu_items FOR SELECT USING (true);
DROP POLICY IF EXISTS "menu_items_write" ON public.menu_items;
CREATE POLICY "menu_items_write" ON public.menu_items
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canEditMenu') OR public.staff_has_permission(restaurant_id, 'canPauseItems'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canEditMenu') OR public.staff_has_permission(restaurant_id, 'canPauseItems'));

DROP POLICY IF EXISTS "menu_offers_public_read" ON public.menu_offers;
CREATE POLICY "menu_offers_public_read" ON public.menu_offers FOR SELECT USING (true);
DROP POLICY IF EXISTS "menu_offers_write" ON public.menu_offers;
CREATE POLICY "menu_offers_write" ON public.menu_offers
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canEditMenu'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canEditMenu'));

DROP POLICY IF EXISTS "rest_promos_public_read" ON public.restaurant_promo_codes;
CREATE POLICY "rest_promos_public_read" ON public.restaurant_promo_codes FOR SELECT USING (true);
DROP POLICY IF EXISTS "rest_promos_write" ON public.restaurant_promo_codes;
CREATE POLICY "rest_promos_write" ON public.restaurant_promo_codes
  FOR ALL USING (public.staff_has_permission(restaurant_id, 'canEditMenu'))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canEditMenu'));

DROP POLICY IF EXISTS "customers_tenant_access" ON public.customers;
CREATE POLICY "customers_tenant_access" ON public.customers
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "table_sessions_read" ON public.table_sessions;
CREATE POLICY "table_sessions_read" ON public.table_sessions
  FOR SELECT USING (public.has_restaurant_access(restaurant_id));
DROP POLICY IF EXISTS "table_sessions_insert" ON public.table_sessions;
CREATE POLICY "table_sessions_insert" ON public.table_sessions
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_open = true AND r.is_suspended = false)
    OR public.has_restaurant_access(restaurant_id)
  );
DROP POLICY IF EXISTS "table_sessions_update" ON public.table_sessions;
CREATE POLICY "table_sessions_update" ON public.table_sessions
  FOR UPDATE USING (
    (status = 'active' AND EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_open = true AND r.is_suspended = false))
    OR public.has_restaurant_access(restaurant_id)
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_suspended = false)
    OR public.has_restaurant_access(restaurant_id)
  );

DROP POLICY IF EXISTS "service_calls_read" ON public.service_calls;
CREATE POLICY "service_calls_read" ON public.service_calls FOR SELECT USING (public.has_restaurant_access(restaurant_id));
DROP POLICY IF EXISTS "service_calls_guest_insert" ON public.service_calls;
CREATE POLICY "service_calls_guest_insert" ON public.service_calls
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_open = true AND r.is_suspended = false)
    OR public.has_restaurant_access(restaurant_id)
  );
DROP POLICY IF EXISTS "service_calls_staff_update" ON public.service_calls;
CREATE POLICY "service_calls_staff_update" ON public.service_calls
  FOR UPDATE USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "shifts_tenant_access" ON public.shifts;
CREATE POLICY "shifts_tenant_access" ON public.shifts
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canManageShifts'));

DROP POLICY IF EXISTS "drawer_expenses_tenant_access" ON public.drawer_expenses;
CREATE POLICY "drawer_expenses_tenant_access" ON public.drawer_expenses
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.staff_has_permission(restaurant_id, 'canAddDrawerExpenses'));

DROP POLICY IF EXISTS "orders_tenant_read" ON public.orders;
CREATE POLICY "orders_tenant_read" ON public.orders FOR SELECT USING (public.has_restaurant_access(restaurant_id));
DROP POLICY IF EXISTS "orders_guest_or_staff_insert" ON public.orders;
CREATE POLICY "orders_guest_or_staff_insert" ON public.orders
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = restaurant_id AND r.is_open = true AND r.is_suspended = false)
    OR public.has_restaurant_access(restaurant_id)
  );
DROP POLICY IF EXISTS "orders_tenant_update" ON public.orders;
CREATE POLICY "orders_tenant_update" ON public.orders
  FOR UPDATE USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "order_items_tenant_read" ON public.order_items;
CREATE POLICY "order_items_tenant_read" ON public.order_items FOR SELECT USING (public.has_restaurant_access(restaurant_id));
DROP POLICY IF EXISTS "order_items_insert" ON public.order_items;
CREATE POLICY "order_items_insert" ON public.order_items FOR INSERT WITH CHECK (public.can_guest_insert_order_item(order_id, restaurant_id));
DROP POLICY IF EXISTS "order_items_station_update" ON public.order_items;
CREATE POLICY "order_items_station_update" ON public.order_items
  FOR UPDATE USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "wa_sessions_tenant" ON public.whatsapp_sessions;
CREATE POLICY "wa_sessions_tenant" ON public.whatsapp_sessions
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.is_restaurant_owner(restaurant_id) OR public.is_super_admin() OR public.staff_has_permission(restaurant_id, 'canConfigureOperations'));

DROP POLICY IF EXISTS "wa_messages_tenant" ON public.whatsapp_messages;
CREATE POLICY "wa_messages_tenant" ON public.whatsapp_messages
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "print_jobs_tenant" ON public.thermal_print_jobs;
CREATE POLICY "print_jobs_tenant" ON public.thermal_print_jobs
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "audit_logs_read" ON public.audit_logs;
CREATE POLICY "audit_logs_read" ON public.audit_logs FOR SELECT USING (public.has_restaurant_access(restaurant_id));
DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT WITH CHECK (public.has_restaurant_access(restaurant_id));`,
  },
  {
    id: 'batch-11-tygos-rls-storage-realtime',
    order: 11,
    titleAr: 'الدفعة ١١: حماية جداول TYGOS + مخزن الصور Supabase Storage + البث اللحظي',
    titleEn: 'Batch 11: TYGOS ERP RLS, Supabase Storage Bucket (tygos-media) & Realtime',
    summaryAr:
      'عزل RLS للـ 13 جدولاً الخاصة بالوحدات، منح تصاريح الجداول، إنشاء Bucket الصور (tygos-media) بسياسات الرفع المباشر، وتفعيل البث اللحظي Supabase Realtime.',
    summaryEn:
      'Enables RLS across all 13 TYGOS ERP tables, configures role GRANTs, seeds global settings, enables supabase_realtime, and creates the tygos-media Supabase Storage bucket + policies.',
    highlightsAr: ['tygos_* RLS Policies', 'tygos-media Storage Bucket', 'Storage Public Read & Auth Upload', 'supabase_realtime'],
    sql: `-- ============================================================================
-- TYGOS & SOUFRA QR — BATCH 11/11: TYGOS RLS, GRANTS, STORAGE (tygos-media) & REALTIME
-- ============================================================================

DO $$
DECLARE
  et text;
BEGIN
  FOREACH et IN ARRAY ARRAY[
    'tygos_warehouses', 'tygos_inventory_items', 'tygos_stock_transfers',
    'tygos_waste_logs', 'tygos_recipes', 'tygos_suppliers',
    'tygos_purchase_orders', 'tygos_accounts', 'tygos_treasuries',
    'tygos_journal_entries', 'tygos_hr_profiles', 'tygos_payroll_runs',
    'tygos_crm_campaigns'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', et);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_access" ON public.%I;', et, et);
    EXECUTE format(
      'CREATE POLICY "%s_tenant_access" ON public.%I FOR ALL USING (public.has_restaurant_access(restaurant_id)) WITH CHECK (public.has_restaurant_access(restaurant_id));',
      et,
      et
    );
  END LOOP;
END;
$$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

GRANT SELECT ON
  public.platform_settings,
  public.platform_promo_codes,
  public.restaurants,
  public.restaurant_branches,
  public.custom_themes,
  public.prep_stations,
  public.halls,
  public.restaurant_tables,
  public.menu_categories,
  public.menu_items,
  public.menu_offers,
  public.restaurant_promo_codes
TO anon;

REVOKE SELECT, INSERT, UPDATE, DELETE ON public.table_sessions FROM anon;
GRANT INSERT, UPDATE ON public.customers TO anon;
GRANT INSERT ON
  public.service_calls,
  public.orders,
  public.order_items,
  public.whatsapp_messages,
  public.thermal_print_jobs
TO anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;

INSERT INTO public.platform_settings (id, platform_name, platform_name_ar)
VALUES ('global', 'TYGOS', 'تايجوس')
ON CONFLICT (id) DO NOTHING;

-- Supabase Realtime Publication
DO $$
DECLARE
  rt text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH rt IN ARRAY ARRAY[
      'orders', 'order_items', 'restaurant_tables', 'shifts',
      'drawer_expenses', 'service_calls', 'whatsapp_messages',
      'thermal_print_jobs', 'table_sessions', 'platform_settings',
      'custom_themes', 'restaurants', 'tygos_inventory_items',
      'tygos_journal_entries', 'tygos_purchase_orders'
    ]
    LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', rt);
      EXCEPTION WHEN duplicate_object THEN
        NULL;
      END;
    END LOOP;
  END IF;
END;
$$;

-- Supabase Storage Bucket: tygos-media (Offloads all images from PostgreSQL rows; 25 MB limit per upload)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tygos-media',
  'tygos-media',
  true,
  26214400,
  ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 26214400,
    allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml'];

DROP POLICY IF EXISTS "tygos_media_public_read" ON storage.objects;
CREATE POLICY "tygos_media_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'tygos-media');

DROP POLICY IF EXISTS "tygos_media_authenticated_insert" ON storage.objects;
CREATE POLICY "tygos_media_authenticated_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'tygos-media');

DROP POLICY IF EXISTS "tygos_media_owner_update" ON storage.objects;
CREATE POLICY "tygos_media_owner_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'tygos-media' AND (owner = auth.uid() OR public.is_super_admin()))
  WITH CHECK (bucket_id = 'tygos-media' AND (owner = auth.uid() OR public.is_super_admin()));

DROP POLICY IF EXISTS "tygos_media_owner_delete" ON storage.objects;
CREATE POLICY "tygos_media_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'tygos-media' AND (owner = auth.uid() OR public.is_super_admin()));

-- Verification Summary Check
SELECT
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public') AS public_tables_count,
  (SELECT id FROM storage.buckets WHERE id = 'tygos-media') AS media_bucket_ready;`,
  },
  {
    id: 'batch-12-realtime-notifications-fixes',
    order: 12,
    titleAr: 'الدفعة ١٢: إصلاح اللحظية (Realtime) والإشعارات الدائمة وتسريع الطلبات',
    titleEn: 'Batch 12: Realtime REPLICA IDENTITY FULL, Persistent Alerts & Hotfix',
    summaryAr:
      'تفعيل REPLICA IDENTITY FULL لكل جداول التشغيل وTYGOS لضمان عدم سقوط أي تحديثات، إنشاء جدول الإشعارات التشغيلية operational_notifications، معالجة تضخم حمولات الطلبات في بوابة الموظفين، وتحديث علامة المنصة إلى تايجوس (TYGOS).',
    summaryEn:
      'Enables REPLICA IDENTITY FULL on all live operational & TYGOS tables, adds durable operational_notifications table + RPCs, optimizes staff_load_workspace to keep all open orders + latest 200 history, and sets TYGOS platform defaults.',
    highlightsAr: [
      'REPLICA IDENTITY FULL (15 جدول)',
      'operational_notifications',
      'emit_operational_notification',
      'staff_load_workspace المحسّنة',
      'TYGOS Branding Update',
    ],
    sql: `-- ============================================================================
-- TYGOS (تايجوس) — BATCH 12/12: REALTIME HOTFIX, PERSISTENT ALERTS & PERFORMANCE
-- Idempotent & safe for repeated execution (<= 400 lines)
-- ============================================================================

-- 1. Persistent Operational Notifications Table (prevents alert loss across reloads)
CREATE TABLE IF NOT EXISTS public.operational_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'new_order',
  target_roles jsonb NOT NULL DEFAULT '["owner"]'::jsonb,
  target_stations jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_hall_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_table_numbers jsonb NOT NULL DEFAULT '[]'::jsonb,
  title_ar text NOT NULL DEFAULT '',
  title_en text NOT NULL DEFAULT '',
  body_ar text NOT NULL DEFAULT '',
  body_en text NOT NULL DEFAULT '',
  severity text NOT NULL DEFAULT 'urgent' CHECK (severity IN ('info', 'warning', 'urgent')),
  dismissed_by_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_op_notif_rest_created
  ON public.operational_notifications (restaurant_id, created_at DESC);

-- 2. Performance Indexes for Instant Order Dispatch & KDS Lookups
CREATE INDEX IF NOT EXISTS idx_orders_rest_status_created
  ON public.orders (restaurant_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_rest_id
  ON public.order_items (restaurant_id);

CREATE INDEX IF NOT EXISTS idx_service_calls_rest_created
  ON public.service_calls (restaurant_id, created_at DESC);

-- 3. Enable RLS & Tenant Policies on Operational Notifications
ALTER TABLE public.operational_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "op_notif_tenant_access" ON public.operational_notifications;
CREATE POLICY "op_notif_tenant_access" ON public.operational_notifications
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

GRANT SELECT, INSERT, UPDATE ON public.operational_notifications TO authenticated;

-- 4. REPLICA IDENTITY FULL + Complete Realtime Publication Coverage
DO $$
DECLARE
  rt text;
BEGIN
  FOREACH rt IN ARRAY ARRAY[
    'orders',
    'order_items',
    'restaurant_tables',
    'service_calls',
    'shifts',
    'drawer_expenses',
    'restaurants',
    'operational_notifications',
    'tygos_warehouses',
    'tygos_inventory_items',
    'tygos_purchase_orders',
    'tygos_accounts',
    'tygos_journal_entries',
    'tygos_hr_profiles'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL;', rt);
    EXCEPTION WHEN undefined_table THEN
      NULL;
    END;

    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', rt);
      EXCEPTION WHEN duplicate_object OR undefined_table THEN
        NULL;
      END;
    END IF;
  END LOOP;
END;
$$;

-- 5. Notification RPCs (Works seamlessly for Guests, Portal Staff & Owners)
CREATE OR REPLACE FUNCTION public.emit_operational_notification(
  p_rest_id uuid,
  p_notif jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_sev text;
BEGIN
  IF p_rest_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = p_rest_id AND (r.is_suspended = false OR public.has_restaurant_access(p_rest_id))
  ) THEN
    RETURN false;
  END IF;

  v_id := coalesce(public.safe_uuid(p_notif ->> 'id'), gen_random_uuid());
  v_sev := CASE WHEN (p_notif ->> 'severity') IN ('info', 'warning', 'urgent') THEN (p_notif ->> 'severity') ELSE 'urgent' END;

  INSERT INTO public.operational_notifications (
    id, restaurant_id, category, target_roles, target_stations,
    target_hall_ids, target_table_numbers, title_ar, title_en,
    body_ar, body_en, severity, dismissed_by_ids, created_at
  ) VALUES (
    v_id,
    p_rest_id,
    coalesce(nullif(p_notif ->> 'category', ''), 'new_order'),
    coalesce(p_notif -> 'targetRoles', '["owner"]'::jsonb),
    coalesce(p_notif -> 'targetStations', '[]'::jsonb),
    coalesce(p_notif -> 'targetHallIds', '[]'::jsonb),
    coalesce(p_notif -> 'targetTableNumbers', '[]'::jsonb),
    coalesce(p_notif ->> 'titleAr', ''),
    coalesce(p_notif ->> 'titleEn', ''),
    coalesce(p_notif ->> 'bodyAr', ''),
    coalesce(p_notif ->> 'bodyEn', ''),
    v_sev,
    '[]'::jsonb,
    coalesce(NULLIF(p_notif ->> 'createdAt', '')::timestamptz, now())
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_ack_notification(
  p_rest_id uuid,
  p_notif_id uuid,
  p_actor_key text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor text := trim(coalesce(p_actor_key, ''));
BEGIN
  IF p_rest_id IS NULL OR p_notif_id IS NULL OR v_actor = '' THEN
    RETURN false;
  END IF;

  UPDATE public.operational_notifications
  SET dismissed_by_ids = CASE
    WHEN dismissed_by_ids ? v_actor THEN dismissed_by_ids
    ELSE dismissed_by_ids || jsonb_build_array(v_actor)
  END
  WHERE id = p_notif_id AND restaurant_id = p_rest_id;

  RETURN FOUND;
END;
$$;

-- 6. Optimized staff_load_workspace (keeps ALL open orders + latest 200 completed + live alerts)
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

  WITH target_orders AS (
    SELECT o.*
    FROM public.orders o
    WHERE o.restaurant_id = p_rest_id
      AND o.status NOT IN ('completed', 'cancelled')
    UNION
    (
      SELECT o.*
      FROM public.orders o
      WHERE o.restaurant_id = p_rest_id
      ORDER BY o.created_at DESC
      LIMIT 200
    )
  )
  SELECT jsonb_build_object(
    'tables', coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM public.restaurant_tables t WHERE t.restaurant_id = p_rest_id), '[]'::jsonb),
    'halls', coalesce((SELECT jsonb_agg(to_jsonb(h)) FROM public.halls h WHERE h.restaurant_id = p_rest_id), '[]'::jsonb),
    'shifts', coalesce((
      SELECT jsonb_agg(to_jsonb(sh) ORDER BY sh.started_at DESC)
      FROM (SELECT * FROM public.shifts WHERE restaurant_id = p_rest_id ORDER BY started_at DESC LIMIT 60) sh
    ), '[]'::jsonb),
    'expenses', coalesce((
      SELECT jsonb_agg(to_jsonb(ex) ORDER BY ex.created_at DESC)
      FROM (SELECT * FROM public.drawer_expenses WHERE restaurant_id = p_rest_id ORDER BY created_at DESC LIMIT 100) ex
    ), '[]'::jsonb),
    'orders', coalesce((
      SELECT jsonb_agg(
        to_jsonb(o) || jsonb_build_object(
          'items', coalesce((SELECT jsonb_agg(to_jsonb(oi)) FROM public.order_items oi WHERE oi.order_id = o.id), '[]'::jsonb)
        )
        ORDER BY o.created_at DESC
      )
      FROM target_orders o
    ), '[]'::jsonb),
    'serviceCalls', coalesce((
      SELECT jsonb_agg(to_jsonb(sc) ORDER BY sc.created_at DESC)
      FROM (SELECT * FROM public.service_calls WHERE restaurant_id = p_rest_id ORDER BY created_at DESC LIMIT 80) sc
    ), '[]'::jsonb),
    'notifications', coalesce((
      SELECT jsonb_agg(to_jsonb(nf) ORDER BY nf.created_at DESC)
      FROM (
        SELECT * FROM public.operational_notifications
        WHERE restaurant_id = p_rest_id AND created_at > now() - interval '24 hours'
        ORDER BY created_at DESC
        LIMIT 45
      ) nf
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.emit_operational_notification(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_ack_notification(uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_load_workspace(uuid, uuid) TO anon, authenticated;

-- 7. Update Global Platform Brand from Legacy Name to TYGOS (تايجوس)
UPDATE public.platform_settings
SET platform_name = 'TYGOS',
    platform_name_ar = 'تايجوس',
    platform_logo_url = CASE
      WHEN coalesce(platform_logo_url, '') IN ('', '/assets/aistudio/soufra_QR_logo_3920b39d.png', '/assets/aistudio/soufra_QR_logo_218efa08.png')
        THEN '/assets/aistudio/Tygos_program_logo_5b286131.png'
      ELSE platform_logo_url
    END,
    updated_at = now()
WHERE id = 'global';

-- Verification Output
SELECT
  'ok' AS batch12_status,
  (SELECT count(*) FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public') AS realtime_tables_count,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relreplident = 'f') AS replica_identity_full_count,
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'operational_notifications') AS notifications_table_ready;`,
  },
  {
    id: 'batch-13-branch-team-chat-30d',
    order: 13,
    titleAr: 'الدفعة ١٣: شات الفروع الداخلي (٣ أنواع وحذف بعد ٣٠ يوماً)',
    titleEn: 'Batch 13: Branch-Scoped 30-Day Team Chat (Management, General, Direct)',
    summaryAr:
      'إنشاء جداول ودوال الشات الداخلي المعزول لكل فرع بأنواعه الثلاثة (جروب الإدارة، الجروب العام للفرع، والمحادثة الخاصة بين موظفي نفس الفرع) مع حفظ الرسائل لمدة ٣٠ يوماً فقط وحذف تلقائي للمنتهي صلاحيته وتفعيل البث اللحظي.',
    summaryEn:
      'Adds branch-isolated internal team chat (Management Group, Branch General, 1-on-1 Direct) with 30-day automatic message retention, Realtime publication, and secure staff/owner RPCs.',
    highlightsAr: [
      'branch_chat_threads',
      'branch_chat_messages (30d TTL)',
      'Management / General / Private DM',
      'Realtime REPLICA IDENTITY FULL',
    ],
    sql: `-- ============================================================================
-- TYGOS (تايجوس) — BATCH 13: BRANCH-SCOPED TEAM CHAT (30-DAY RETENTION)
-- Idempotent & safe for repeated execution (<= 400 lines)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.branch_chat_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id text NOT NULL DEFAULT 'main',
  thread_type text NOT NULL CHECK (thread_type IN ('management', 'branch_general', 'direct')),
  title_ar text NOT NULL DEFAULT '',
  title_en text NOT NULL DEFAULT '',
  direct_pair_key text NOT NULL DEFAULT '',
  participant_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by_key text NOT NULL DEFAULT '',
  last_message_preview text NOT NULL DEFAULT '',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_threads_direct_pair
  ON public.branch_chat_threads (restaurant_id, branch_id, direct_pair_key)
  WHERE thread_type = 'direct' AND direct_pair_key <> '';
CREATE INDEX IF NOT EXISTS idx_chat_threads_rest_branch
  ON public.branch_chat_threads (restaurant_id, branch_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.branch_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.branch_chat_threads(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id text NOT NULL DEFAULT 'main',
  sender_key text NOT NULL,
  sender_name text NOT NULL DEFAULT '',
  sender_role text NOT NULL DEFAULT 'owner',
  content text NOT NULL DEFAULT '',
  attachment_url text NOT NULL DEFAULT '',
  ref_label text NOT NULL DEFAULT '',
  reactions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days')
);

CREATE INDEX IF NOT EXISTS idx_chat_msgs_thread_created
  ON public.branch_chat_messages (thread_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_chat_msgs_expires
  ON public.branch_chat_messages (expires_at);

ALTER TABLE public.branch_chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chat_threads_owner_access" ON public.branch_chat_threads;
CREATE POLICY "chat_threads_owner_access" ON public.branch_chat_threads
  FOR ALL USING (public.has_restaurant_access(restaurant_id))
  WITH CHECK (public.has_restaurant_access(restaurant_id));

DROP POLICY IF EXISTS "chat_messages_owner_access" ON public.branch_chat_messages;
CREATE POLICY "chat_messages_owner_access" ON public.branch_chat_messages
  FOR ALL USING (public.has_restaurant_access(restaurant_id) AND expires_at > now())
  WITH CHECK (public.has_restaurant_access(restaurant_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.branch_chat_threads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.branch_chat_messages TO authenticated;

DO $$
DECLARE rt text;
BEGIN
  FOREACH rt IN ARRAY ARRAY['branch_chat_threads', 'branch_chat_messages'] LOOP
    EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL;', rt);
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', rt);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public._chat_resolve_actor(
  p_rest_id uuid,
  p_staff_id uuid,
  p_branch_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch text := coalesce(nullif(trim(p_branch_id), ''), 'main');
  v_rest record;
  v_st record;
BEGIN
  IF p_rest_id IS NULL THEN RETURN NULL; END IF;
  SELECT id, owner_id, owner_name INTO v_rest FROM public.restaurants WHERE id = p_rest_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF p_staff_id IS NOT NULL THEN
    SELECT id, name, role, branch_id, is_active, suspended_type, suspended_until
    INTO v_st
    FROM public.staff_members
    WHERE id = p_staff_id AND restaurant_id = p_rest_id AND is_active = true;
    IF NOT FOUND THEN RETURN NULL; END IF;
    IF v_st.suspended_type = 'indefinite'
       OR (v_st.suspended_type = 'timed' AND v_st.suspended_until IS NOT NULL AND v_st.suspended_until > now()) THEN
      RETURN NULL;
    END IF;
    IF coalesce(v_st.branch_id, '') <> ''
       AND v_st.branch_id <> v_branch
       AND v_st.role NOT IN ('owner', 'general_manager') THEN
      RETURN NULL;
    END IF;
    RETURN jsonb_build_object(
      'actorKey', v_st.id::text,
      'name', v_st.name,
      'role', v_st.role,
      'branchId', CASE WHEN v_st.role IN ('owner', 'general_manager') THEN v_branch ELSE coalesce(nullif(v_st.branch_id, ''), v_branch) END,
      'isMgmt', (v_st.role IN ('owner', 'general_manager', 'manager', 'branch_manager', 'accountant', 'hall_manager'))
    );
  END IF;

  IF public.has_restaurant_access(p_rest_id) THEN
    RETURN jsonb_build_object(
      'actorKey', 'owner',
      'name', coalesce(nullif(v_rest.owner_name, ''), 'مالك المنشأة'),
      'role', 'owner',
      'branchId', v_branch,
      'isMgmt', true
    );
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_load_branch_workspace(
  p_rest_id uuid,
  p_staff_id uuid DEFAULT NULL,
  p_branch_id text DEFAULT 'main'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor jsonb := public._chat_resolve_actor(p_rest_id, p_staff_id, p_branch_id);
  v_key text;
  v_branch text;
  v_is_mgmt boolean;
BEGIN
  IF v_actor IS NULL THEN RETURN NULL; END IF;
  v_key := v_actor ->> 'actorKey';
  v_branch := v_actor ->> 'branchId';
  v_is_mgmt := (v_actor ->> 'isMgmt')::boolean;

  DELETE FROM public.branch_chat_messages WHERE restaurant_id = p_rest_id AND expires_at <= now();

  IF NOT EXISTS (
    SELECT 1 FROM public.branch_chat_threads
    WHERE restaurant_id = p_rest_id AND branch_id = v_branch AND thread_type = 'branch_general'
  ) THEN
    INSERT INTO public.branch_chat_threads (restaurant_id, branch_id, thread_type, title_ar, title_en, created_by_key)
    VALUES (p_rest_id, v_branch, 'branch_general', 'الجروب العام للفرع', 'Branch General Chat', 'owner');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.branch_chat_threads
    WHERE restaurant_id = p_rest_id AND branch_id = v_branch AND thread_type = 'management'
  ) THEN
    INSERT INTO public.branch_chat_threads (restaurant_id, branch_id, thread_type, title_ar, title_en, participant_keys, created_by_key)
    VALUES (p_rest_id, v_branch, 'management', 'جروب الإدارة والمشرفين', 'Management Group', '["owner"]'::jsonb, 'owner');
  END IF;

  RETURN jsonb_build_object(
    'actorKey', v_key,
    'actorRole', v_actor ->> 'role',
    'actorName', v_actor ->> 'name',
    'branchId', v_branch,
    'threads', coalesce((
      SELECT jsonb_agg(to_jsonb(th) ORDER BY
        CASE th.thread_type WHEN 'management' THEN 1 WHEN 'branch_general' THEN 2 ELSE 3 END,
        th.last_message_at DESC)
      FROM public.branch_chat_threads th
      WHERE th.restaurant_id = p_rest_id AND th.branch_id = v_branch
        AND (
          th.thread_type = 'branch_general'
          OR (th.thread_type = 'management' AND (v_is_mgmt OR th.participant_keys ? v_key))
          OR (th.thread_type = 'direct' AND th.participant_keys ? v_key)
        )
    ), '[]'::jsonb),
    'messages', coalesce((
      SELECT jsonb_agg(to_jsonb(m) ORDER BY m.created_at ASC)
      FROM (
        SELECT msg.* FROM public.branch_chat_messages msg
        JOIN public.branch_chat_threads th ON th.id = msg.thread_id
        WHERE msg.restaurant_id = p_rest_id AND msg.branch_id = v_branch AND msg.expires_at > now()
          AND (
            th.thread_type = 'branch_general'
            OR (th.thread_type = 'management' AND (v_is_mgmt OR th.participant_keys ? v_key))
            OR (th.thread_type = 'direct' AND th.participant_keys ? v_key)
          )
        ORDER BY msg.created_at DESC LIMIT 350
      ) m
    ), '[]'::jsonb),
    'colleagues', coalesce((
      SELECT jsonb_agg(c) FROM (
        SELECT jsonb_build_object(
          'key', 'owner', 'name', coalesce(nullif(r.owner_name, ''), 'المالك'),
          'role', 'owner', 'jobTitleAr', 'مالك المنشأة', 'branchId', 'all'
        ) AS c FROM public.restaurants r WHERE r.id = p_rest_id
        UNION ALL
        SELECT jsonb_build_object(
          'key', s.id::text, 'name', s.name, 'role', s.role,
          'jobTitleAr', coalesce(nullif(s.job_title_name, ''), s.role), 'branchId', coalesce(s.branch_id, '')
        ) AS c
        FROM public.staff_members s
        WHERE s.restaurant_id = p_rest_id AND s.is_active = true
          AND (coalesce(s.branch_id, '') = '' OR s.branch_id = v_branch OR s.role IN ('owner', 'general_manager'))
      ) u
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_open_or_create_thread(
  p_rest_id uuid, p_staff_id uuid DEFAULT NULL, p_branch_id text DEFAULT 'main',
  p_thread_type text DEFAULT 'direct', p_title_ar text DEFAULT '', p_title_en text DEFAULT '', p_target_keys jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor jsonb := public._chat_resolve_actor(p_rest_id, p_staff_id, p_branch_id);
  v_key text;
  v_branch text;
  v_other text;
  v_pair text;
  v_row public.branch_chat_threads%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN RETURN NULL; END IF;
  v_key := v_actor ->> 'actorKey';
  v_branch := v_actor ->> 'branchId';

  IF p_thread_type = 'direct' THEN
    v_other := trim(coalesce(p_target_keys ->> 0, ''));
    IF v_other = '' OR v_other = v_key THEN RETURN NULL; END IF;
    v_pair := least(v_key, v_other) || '__' || greatest(v_key, v_other);
    SELECT * INTO v_row FROM public.branch_chat_threads
    WHERE restaurant_id = p_rest_id AND branch_id = v_branch AND thread_type = 'direct' AND direct_pair_key = v_pair LIMIT 1;
    IF NOT FOUND THEN
      INSERT INTO public.branch_chat_threads (
        restaurant_id, branch_id, thread_type, title_ar, title_en, direct_pair_key, participant_keys, created_by_key
      ) VALUES (
        p_rest_id, v_branch, 'direct', coalesce(nullif(p_title_ar, ''), 'محادثة خاصة'),
        coalesce(nullif(p_title_en, ''), 'Direct Message'), v_pair, jsonb_build_array(v_key, v_other), v_key
      ) RETURNING * INTO v_row;
    END IF;
    RETURN to_jsonb(v_row);
  ELSIF p_thread_type = 'management' THEN
    IF NOT ((v_actor ->> 'isMgmt')::boolean) THEN RETURN NULL; END IF;
    INSERT INTO public.branch_chat_threads (
      restaurant_id, branch_id, thread_type, title_ar, title_en, participant_keys, created_by_key
    ) VALUES (
      p_rest_id, v_branch, 'management', coalesce(nullif(trim(p_title_ar), ''), 'مجموعة إدارة جديدة'),
      coalesce(nullif(trim(p_title_en), ''), 'Management Room'),
      CASE WHEN jsonb_typeof(p_target_keys) = 'array' THEN (p_target_keys || jsonb_build_array(v_key)) ELSE jsonb_build_array(v_key) END,
      v_key
    ) RETURNING * INTO v_row;
    RETURN to_jsonb(v_row);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_send_message(
  p_rest_id uuid, p_staff_id uuid DEFAULT NULL, p_thread_id uuid DEFAULT NULL,
  p_content text DEFAULT '', p_attachment_url text DEFAULT '', p_ref_label text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_th public.branch_chat_threads%ROWTYPE;
  v_actor jsonb;
  v_key text;
  v_msg public.branch_chat_messages%ROWTYPE;
BEGIN
  IF p_thread_id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO v_th FROM public.branch_chat_threads WHERE id = p_thread_id AND restaurant_id = p_rest_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  v_actor := public._chat_resolve_actor(p_rest_id, p_staff_id, v_th.branch_id);
  IF v_actor IS NULL THEN RETURN NULL; END IF;
  v_key := v_actor ->> 'actorKey';

  IF v_th.thread_type = 'direct' AND NOT (v_th.participant_keys ? v_key) THEN RETURN NULL; END IF;
  IF v_th.thread_type = 'management' AND NOT ((v_actor ->> 'isMgmt')::boolean OR v_th.participant_keys ? v_key) THEN RETURN NULL; END IF;
  IF trim(coalesce(p_content, '')) = '' AND trim(coalesce(p_attachment_url, '')) = '' THEN RETURN NULL; END IF;

  INSERT INTO public.branch_chat_messages (
    thread_id, restaurant_id, branch_id, sender_key, sender_name, sender_role,
    content, attachment_url, ref_label, expires_at
  ) VALUES (
    v_th.id, p_rest_id, v_th.branch_id, v_key, v_actor ->> 'name', v_actor ->> 'role',
    left(trim(coalesce(p_content, '')), 2000), trim(coalesce(p_attachment_url, '')),
    left(trim(coalesce(p_ref_label, '')), 60), now() + interval '30 days'
  ) RETURNING * INTO v_msg;

  UPDATE public.branch_chat_threads
  SET last_message_preview = coalesce(nullif(left(trim(p_content), 90), ''), '📷 صورة مرفقة'), last_message_at = now()
  WHERE id = v_th.id;
  RETURN to_jsonb(v_msg);
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_react_message(
  p_rest_id uuid, p_staff_id uuid DEFAULT NULL, p_message_id uuid DEFAULT NULL, p_emoji text DEFAULT '👍'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_msg public.branch_chat_messages%ROWTYPE;
  v_actor jsonb;
  v_key text;
  v_arr jsonb;
BEGIN
  IF p_message_id IS NULL OR trim(coalesce(p_emoji, '')) = '' THEN RETURN NULL; END IF;
  SELECT * INTO v_msg FROM public.branch_chat_messages WHERE id = p_message_id AND restaurant_id = p_rest_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_actor := public._chat_resolve_actor(p_rest_id, p_staff_id, v_msg.branch_id);
  IF v_actor IS NULL THEN RETURN NULL; END IF;
  v_key := v_actor ->> 'actorKey';

  v_arr := coalesce(v_msg.reactions -> p_emoji, '[]'::jsonb);
  IF v_arr ? v_key THEN
    v_arr := coalesce((SELECT jsonb_agg(x) FROM jsonb_array_elements(v_arr) x WHERE x #>> '{}' <> v_key), '[]'::jsonb);
  ELSE
    v_arr := v_arr || jsonb_build_array(v_key);
  END IF;

  UPDATE public.branch_chat_messages
  SET reactions = jsonb_set(coalesce(reactions, '{}'::jsonb), ARRAY[p_emoji], v_arr, true)
  WHERE id = v_msg.id RETURNING * INTO v_msg;
  RETURN to_jsonb(v_msg);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_valid_staff_portal_session(
  p_rest_id uuid,
  p_staff_id uuid,
  p_token text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_restaurant_access(p_rest_id)
    OR EXISTS (
      SELECT 1
      FROM public.staff_portal_sessions ps
      JOIN public.staff_members s ON s.id = ps.staff_id
      WHERE ps.token = p_token
        AND ps.staff_id = p_staff_id
        AND ps.restaurant_id = p_rest_id
        AND ps.expires_at > now()
        AND s.is_active = true
        AND (
          s.suspended_type = ''
          OR (s.suspended_type = 'timed' AND s.suspended_until IS NOT NULL AND s.suspended_until <= now())
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.chat_load_branch_workspace_secure(
  p_rest_id uuid,
  p_staff_id uuid DEFAULT NULL,
  p_branch_id text DEFAULT 'main',
  p_portal_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_staff_portal_session(p_rest_id, p_staff_id, p_portal_token) THEN
    RETURN NULL;
  END IF;
  RETURN public.chat_load_branch_workspace(p_rest_id, p_staff_id, p_branch_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_open_or_create_thread_secure(
  p_rest_id uuid,
  p_staff_id uuid DEFAULT NULL,
  p_branch_id text DEFAULT 'main',
  p_thread_type text DEFAULT 'direct',
  p_title_ar text DEFAULT '',
  p_title_en text DEFAULT '',
  p_target_keys jsonb DEFAULT '[]'::jsonb,
  p_portal_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_staff_portal_session(p_rest_id, p_staff_id, p_portal_token) THEN
    RETURN NULL;
  END IF;
  RETURN public.chat_open_or_create_thread(
    p_rest_id, p_staff_id, p_branch_id, p_thread_type, p_title_ar, p_title_en, p_target_keys
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_send_message_secure(
  p_rest_id uuid,
  p_staff_id uuid DEFAULT NULL,
  p_thread_id uuid DEFAULT NULL,
  p_content text DEFAULT '',
  p_attachment_url text DEFAULT '',
  p_ref_label text DEFAULT '',
  p_portal_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_staff_portal_session(p_rest_id, p_staff_id, p_portal_token) THEN
    RETURN NULL;
  END IF;
  RETURN public.chat_send_message(
    p_rest_id, p_staff_id, p_thread_id, p_content, p_attachment_url, p_ref_label
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_react_message_secure(
  p_rest_id uuid,
  p_staff_id uuid DEFAULT NULL,
  p_message_id uuid DEFAULT NULL,
  p_emoji text DEFAULT '👍',
  p_portal_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_staff_portal_session(p_rest_id, p_staff_id, p_portal_token) THEN
    RETURN NULL;
  END IF;
  RETURN public.chat_react_message(p_rest_id, p_staff_id, p_message_id, p_emoji);
END;
$$;

-- Keep legacy helpers only for internal SECURITY DEFINER delegation (do NOT DROP).
REVOKE EXECUTE ON FUNCTION public.chat_load_branch_workspace(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.chat_open_or_create_thread(uuid, uuid, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.chat_send_message(uuid, uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.chat_react_message(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.chat_load_branch_workspace_secure(uuid, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_open_or_create_thread_secure(uuid, uuid, text, text, text, text, jsonb, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_send_message_secure(uuid, uuid, uuid, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_react_message_secure(uuid, uuid, uuid, text, text) TO anon, authenticated;

SELECT
  'ok' AS batch13_status,
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('branch_chat_threads','branch_chat_messages')) AS chat_tables_ready;`,
  },
  {
    id: 'batch-14-per-restaurant-telegram-bot',
    order: 14,
    titleAr: 'الدفعة ١٤: بوت تليجرام المستقل لكل مطعم (بالوردية الفعّالة)',
    titleEn: 'Batch 14: Per-Restaurant Shift-Scoped Telegram Bot & Secret Isolation',
    summaryAr:
      'إنشاء جداول بوت التليجرام المستقل لكل مطعم (مع إخفاء التوكنات تماماً عن المتصفح)، وإضافة الربط الذكي للمالك والكاشير والكابتن حسب الوردية المفتوحة فعلياً دون إزعاج.',
    summaryEn:
      'Adds per-restaurant Telegram bot settings and shift-scoped user bindings with strict service_role protection for bot tokens and chat IDs, plus staff pairing code RPCs.',
    highlightsAr: [
      'restaurant_telegram_bots (Hidden Secrets)',
      'telegram_chat_bindings (Pairing)',
      'Active-Shift Cashier & Captain Routing',
      'Service-Role Webhook & Dispatch RPCs',
    ],
    sql: `-- ============================================================================
-- TYGOS (تايجوس) — BATCH 14: PER-RESTAURANT SHIFT-SCOPED TELEGRAM BOT
-- Idempotent & safe for repeated execution (<= 400 lines)
-- ============================================================================

ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS cashier_staff_id text DEFAULT '';

CREATE TABLE IF NOT EXISTS public.restaurant_telegram_bots (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  bot_token text NOT NULL DEFAULT '',
  bot_username text NOT NULL DEFAULT '',
  webhook_secret text NOT NULL DEFAULT '',
  is_enabled boolean NOT NULL DEFAULT false,
  owner_alert_prefs jsonb NOT NULL DEFAULT '{"shiftCloseVariance":true,"cancellationsEdits":true,"lowStock":true,"overdueBills":true,"newOrders":false}'::jsonb,
  active_cashier_alerts boolean NOT NULL DEFAULT true,
  captain_shift_alerts boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.telegram_chat_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id text NOT NULL DEFAULT '',
  actor_key text NOT NULL,
  actor_role text NOT NULL DEFAULT 'owner',
  actor_name text NOT NULL DEFAULT '',
  telegram_chat_id text NOT NULL DEFAULT '',
  telegram_username text NOT NULL DEFAULT '',
  pairing_code text UNIQUE,
  pairing_expires_at timestamptz,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, actor_key)
);

ALTER TABLE public.restaurant_telegram_bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_chat_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restaurant_telegram_bots FROM anon, authenticated;
REVOKE ALL ON public.telegram_chat_bindings FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.owner_upsert_telegram_bot(
  p_rest_id uuid, p_bot_token text, p_bot_username text, p_webhook_secret text,
  p_prefs jsonb, p_is_enabled boolean, p_cashier_alerts boolean DEFAULT true, p_captain_alerts boolean DEFAULT true
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_restaurant_owner(p_rest_id) OR public.is_super_admin()) THEN RETURN false; END IF;
  INSERT INTO public.restaurant_telegram_bots (
    restaurant_id, bot_token, bot_username, webhook_secret, is_enabled,
    owner_alert_prefs, active_cashier_alerts, captain_shift_alerts, updated_at
  ) VALUES (
    p_rest_id,
    CASE WHEN p_bot_token = '__KEEP__' THEN '' ELSE trim(coalesce(p_bot_token, '')) END,
    trim(coalesce(p_bot_username, '')),
    trim(coalesce(p_webhook_secret, '')),
    coalesce(p_is_enabled, true),
    coalesce(p_prefs, '{"shiftCloseVariance":true,"cancellationsEdits":true,"lowStock":true,"overdueBills":true,"newOrders":false}'::jsonb),
    coalesce(p_cashier_alerts, true),
    coalesce(p_captain_alerts, true),
    now()
  )
  ON CONFLICT (restaurant_id) DO UPDATE SET
    bot_token = CASE WHEN p_bot_token = '__KEEP__' OR trim(coalesce(p_bot_token, '')) = '' THEN restaurant_telegram_bots.bot_token ELSE trim(p_bot_token) END,
    bot_username = CASE WHEN trim(coalesce(p_bot_username, '')) = '' THEN restaurant_telegram_bots.bot_username ELSE trim(p_bot_username) END,
    webhook_secret = CASE WHEN trim(coalesce(p_webhook_secret, '')) = '' THEN restaurant_telegram_bots.webhook_secret ELSE trim(p_webhook_secret) END,
    is_enabled = coalesce(p_is_enabled, restaurant_telegram_bots.is_enabled),
    owner_alert_prefs = coalesce(p_prefs, restaurant_telegram_bots.owner_alert_prefs),
    active_cashier_alerts = coalesce(p_cashier_alerts, restaurant_telegram_bots.active_cashier_alerts),
    captain_shift_alerts = coalesce(p_captain_alerts, restaurant_telegram_bots.captain_shift_alerts),
    updated_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_telegram_bot_status(p_rest_id uuid, p_staff_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bot public.restaurant_telegram_bots%ROWTYPE;
  v_actor_key text := CASE WHEN p_staff_id IS NOT NULL THEN p_staff_id::text ELSE 'owner' END;
  v_is_owner boolean := public.is_restaurant_owner(p_rest_id) OR public.is_super_admin();
BEGIN
  IF NOT (v_is_owner OR public.is_verified_portal_staff(p_rest_id, p_staff_id)) THEN RETURN NULL; END IF;
  SELECT * INTO v_bot FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id;
  RETURN jsonb_build_object(
    'isConfigured', coalesce(v_bot.bot_token <> '', false),
    'botUsername', coalesce(v_bot.bot_username, ''),
    'maskedToken', CASE WHEN coalesce(v_bot.bot_token, '') <> '' THEN left(v_bot.bot_token, 6) || '••••' || right(v_bot.bot_token, 4) ELSE '' END,
    'isEnabled', coalesce(v_bot.is_enabled, false),
    'ownerAlertPrefs', coalesce(v_bot.owner_alert_prefs, '{"shiftCloseVariance":true,"cancellationsEdits":true,"lowStock":true,"overdueBills":true,"newOrders":false}'::jsonb),
    'activeCashierAlerts', coalesce(v_bot.active_cashier_alerts, true),
    'captainShiftAlerts', coalesce(v_bot.captain_shift_alerts, true),
    'myBinding', (
      SELECT jsonb_build_object('isVerified', b.is_verified, 'telegramUsername', b.telegram_username, 'pairingCode', b.pairing_code, 'pairingExpiresAt', b.pairing_expires_at)
      FROM public.telegram_chat_bindings b WHERE b.restaurant_id = p_rest_id AND b.actor_key = v_actor_key LIMIT 1
    ),
    'bindings', CASE WHEN v_is_owner THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', b.id, 'actorKey', b.actor_key, 'actorName', b.actor_name, 'actorRole', b.actor_role,
        'branchId', b.branch_id, 'telegramUsername', b.telegram_username, 'isVerified', b.is_verified,
        'pairingCode', b.pairing_code, 'pairingExpiresAt', b.pairing_expires_at
      ) ORDER BY b.updated_at DESC)
      FROM public.telegram_chat_bindings b WHERE b.restaurant_id = p_rest_id
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_telegram_pairing_code(
  p_rest_id uuid, p_staff_id uuid DEFAULT NULL, p_branch_id text DEFAULT '',
  p_target_actor_key text DEFAULT 'owner', p_target_role text DEFAULT 'owner', p_target_name text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := 'tg_' || substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 14);
  v_bot_user text;
  v_key text := coalesce(nullif(trim(p_target_actor_key), ''), 'owner');
BEGIN
  IF NOT (public.is_restaurant_owner(p_rest_id) OR public.is_super_admin() OR (public.is_verified_portal_staff(p_rest_id, p_staff_id) AND v_key = p_staff_id::text)) THEN
    RETURN NULL;
  END IF;
  SELECT bot_username INTO v_bot_user FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id;
  INSERT INTO public.telegram_chat_bindings (
    restaurant_id, branch_id, actor_key, actor_role, actor_name, pairing_code, pairing_expires_at, updated_at
  ) VALUES (
    p_rest_id, coalesce(p_branch_id, ''), v_key, coalesce(nullif(p_target_role, ''), 'owner'),
    coalesce(nullif(p_target_name, ''), 'موظف'), v_code, now() + interval '15 minutes', now()
  )
  ON CONFLICT (restaurant_id, actor_key) DO UPDATE SET
    branch_id = EXCLUDED.branch_id, actor_role = EXCLUDED.actor_role, actor_name = EXCLUDED.actor_name,
    pairing_code = v_code, pairing_expires_at = now() + interval '15 minutes', updated_at = now();
  RETURN jsonb_build_object('ok', true, 'pairingCode', v_code, 'botUsername', coalesce(v_bot_user, ''), 'expiresAt', now() + interval '15 minutes');
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_telegram_binding(p_rest_id uuid, p_staff_id uuid DEFAULT NULL, p_binding_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_restaurant_owner(p_rest_id) OR public.is_super_admin() THEN
    DELETE FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND (p_binding_id IS NULL OR id = p_binding_id);
    RETURN FOUND;
  ELSIF p_staff_id IS NOT NULL AND public.is_verified_portal_staff(p_rest_id, p_staff_id) THEN
    DELETE FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND actor_key = p_staff_id::text;
    RETURN FOUND;
  END IF;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.telegram_webhook_pair_and_info(
  p_rest_id uuid, p_secret text, p_pair_code text, p_chat_id text, p_tg_user text DEFAULT '', p_tg_name text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bot public.restaurant_telegram_bots%ROWTYPE;
  v_rest_name text;
  v_bind public.telegram_chat_bindings%ROWTYPE;
BEGIN
  SELECT * INTO v_bot FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id;
  IF NOT FOUND OR v_bot.bot_token = '' OR v_bot.webhook_secret <> coalesce(p_secret, '') THEN RETURN NULL; END IF;
  SELECT name_ar INTO v_rest_name FROM public.restaurants WHERE id = p_rest_id;

  IF p_pair_code = '__STATUS__' THEN
    SELECT * INTO v_bind FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND telegram_chat_id = p_chat_id AND is_verified = true LIMIT 1;
    RETURN jsonb_build_object('ok', FOUND, 'botToken', v_bot.bot_token, 'restaurantName', coalesce(v_rest_name, ''), 'actorName', coalesce(v_bind.actor_name, ''), 'actorRole', coalesce(v_bind.actor_role, ''));
  ELSIF p_pair_code = '__UNLINK__' THEN
    DELETE FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND telegram_chat_id = p_chat_id;
    RETURN jsonb_build_object('ok', FOUND, 'botToken', v_bot.bot_token, 'restaurantName', coalesce(v_rest_name, ''));
  END IF;

  UPDATE public.telegram_chat_bindings
  SET telegram_chat_id = p_chat_id, telegram_username = coalesce(nullif(p_tg_user, ''), p_tg_name),
      is_verified = true, pairing_code = NULL, pairing_expires_at = NULL, updated_at = now()
  WHERE restaurant_id = p_rest_id AND pairing_code = p_pair_code AND pairing_expires_at > now()
  RETURNING * INTO v_bind;
  RETURN jsonb_build_object('ok', FOUND, 'botToken', v_bot.bot_token, 'restaurantName', coalesce(v_rest_name, ''), 'actorName', coalesce(v_bind.actor_name, ''), 'actorRole', coalesce(v_bind.actor_role, ''));
END;
$$;

CREATE OR REPLACE FUNCTION public.telegram_resolve_dispatch(
  p_rest_id uuid, p_event_type text, p_branch_id text DEFAULT '', p_ref_id text DEFAULT '', p_hall_id text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bot public.restaurant_telegram_bots%ROWTYPE;
  v_rest_name text;
  v_chats text[] := ARRAY[]::text[];
  v_pref boolean := false;
BEGIN
  SELECT * INTO v_bot FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id AND is_enabled = true AND bot_token <> '';
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false); END IF;
  SELECT name_ar INTO v_rest_name FROM public.restaurants WHERE id = p_rest_id;

  IF p_event_type = 'test' THEN
    SELECT array_agg(DISTINCT telegram_chat_id) INTO v_chats FROM public.telegram_chat_bindings
    WHERE restaurant_id = p_rest_id AND is_verified = true AND telegram_chat_id <> '' AND actor_role IN ('owner', 'general_manager');
    RETURN jsonb_build_object('ok', true, 'botToken', v_bot.bot_token, 'restaurantName', coalesce(v_rest_name, ''), 'chatIds', coalesce(to_jsonb(v_chats), '[]'::jsonb));
  END IF;

  v_pref := CASE p_event_type
    WHEN 'shift_closed_variance' THEN coalesce((v_bot.owner_alert_prefs ->> 'shiftCloseVariance')::boolean, true)
    WHEN 'order_edited' THEN coalesce((v_bot.owner_alert_prefs ->> 'cancellationsEdits')::boolean, true)
    WHEN 'low_stock' THEN coalesce((v_bot.owner_alert_prefs ->> 'lowStock')::boolean, true)
    WHEN 'bill_requested' THEN coalesce((v_bot.owner_alert_prefs ->> 'overdueBills')::boolean, true)
    WHEN 'overdue_bill' THEN coalesce((v_bot.owner_alert_prefs ->> 'overdueBills')::boolean, true)
    WHEN 'new_order' THEN coalesce((v_bot.owner_alert_prefs ->> 'newOrders')::boolean, false)
    ELSE false
  END;

  IF v_pref THEN
    SELECT array_cat(v_chats, coalesce(array_agg(DISTINCT telegram_chat_id), ARRAY[]::text[])) INTO v_chats
    FROM public.telegram_chat_bindings
    WHERE restaurant_id = p_rest_id AND is_verified = true AND telegram_chat_id <> ''
      AND actor_role IN ('owner', 'general_manager', 'manager', 'branch_manager');
  END IF;

  IF v_bot.active_cashier_alerts AND p_event_type IN ('new_order', 'bill_requested', 'overdue_bill') THEN
    SELECT array_cat(v_chats, coalesce(array_agg(DISTINCT b.telegram_chat_id), ARRAY[]::text[])) INTO v_chats
    FROM public.telegram_chat_bindings b
    JOIN public.shifts sh ON sh.restaurant_id = p_rest_id AND sh.status = 'open'
      AND (coalesce(p_branch_id, '') = '' OR coalesce(sh.branch_id, '') = '' OR sh.branch_id = p_branch_id)
    WHERE b.restaurant_id = p_rest_id AND b.is_verified = true AND b.telegram_chat_id <> ''
      AND (b.actor_key = sh.cashier_staff_id OR b.actor_key = sh.cashier_uid::text OR lower(trim(b.actor_name)) = lower(trim(sh.cashier_name)));
  END IF;

  IF v_bot.captain_shift_alerts AND p_event_type IN ('service_call', 'dish_ready') THEN
    SELECT array_cat(v_chats, coalesce(array_agg(DISTINCT b.telegram_chat_id), ARRAY[]::text[])) INTO v_chats
    FROM public.telegram_chat_bindings b
    LEFT JOIN public.staff_members s ON s.id::text = b.actor_key AND s.restaurant_id = p_rest_id
    WHERE b.restaurant_id = p_rest_id AND b.is_verified = true AND b.telegram_chat_id <> ''
      AND b.actor_role IN ('captain', 'hall_manager')
      AND (coalesce(p_branch_id, '') = '' OR coalesce(b.branch_id, '') = '' OR b.branch_id = p_branch_id)
      AND (coalesce(p_hall_id, '') = '' OR s.hall_id IS NULL OR s.hall_id::text = p_hall_id)
      AND EXISTS (
        SELECT 1 FROM public.shifts sh WHERE sh.restaurant_id = p_rest_id AND sh.status = 'open'
          AND (coalesce(p_branch_id, '') = '' OR coalesce(sh.branch_id, '') = '' OR sh.branch_id = p_branch_id)
      );
  END IF;

  SELECT coalesce(array_agg(DISTINCT x), ARRAY[]::text[]) INTO v_chats FROM unnest(v_chats) x WHERE x <> '';
  RETURN jsonb_build_object('ok', true, 'botToken', v_bot.bot_token, 'restaurantName', coalesce(v_rest_name, ''), 'chatIds', coalesce(to_jsonb(v_chats), '[]'::jsonb));
END;
$$;

GRANT EXECUTE ON FUNCTION public.owner_upsert_telegram_bot(uuid, text, text, text, jsonb, boolean, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_telegram_bot_status(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_telegram_pairing_code(uuid, uuid, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_telegram_binding(uuid, uuid, uuid) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.telegram_webhook_pair_and_info(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_webhook_pair_and_info(uuid, text, text, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.telegram_resolve_dispatch(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_resolve_dispatch(uuid, text, text, text, text) TO service_role;

SELECT
  'ok' AS batch14_status,
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('restaurant_telegram_bots','telegram_chat_bindings')) AS telegram_tables_ready;`,
  },
  {
    id: 'batch-15-telemetry-demographics',
    order: 15,
    titleAr: 'الدفعة ١٥: بيانات النوع والعمر وجدول تتبع المنيو',
    titleEn: 'Batch 15: Customer Demographics & Menu Telemetry Table',
    summaryAr:
      'إضافة عمودي النوع والفئة العمرية للعملاء، جدول تتبع زيارات ونقرات المنيو (menu_analytics_events) مع حماية RLS، وتحديث دوال ملف العميل.',
    summaryEn:
      'Adds customer gender/age_group columns, guest profile RPCs, and the menu_analytics_events telemetry table + RLS + tracking RPC.',
    highlightsAr: [
      'customers (gender, age_group)',
      'upsert_guest_customer + guest_lookup_profile',
      'menu_analytics_events + RLS',
      'track_menu_telemetry_event',
    ],
    sql: `-- ============================================================================
-- TYGOS - BATCH 15/17: CUSTOMER DEMOGRAPHICS & MENU TELEMETRY TABLE
-- ============================================================================

-- 1. Customer Demographics & Updated Guest Profile RPCs
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS gender text DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS age_group text DEFAULT '';

DROP FUNCTION IF EXISTS public.upsert_guest_customer(uuid, text, text, text, text, text[], jsonb, boolean);
DROP FUNCTION IF EXISTS public.upsert_guest_customer(uuid, text, text, text, text, text[], jsonb, boolean, text, text, text);
DROP FUNCTION IF EXISTS public.upsert_guest_customer(uuid, text, text, text, text, text[], jsonb, boolean, text, text, text, text, text);

CREATE OR REPLACE FUNCTION public.upsert_guest_customer(
  p_rest_id uuid, p_full_name text, p_phone text, p_preferred_order_type text DEFAULT 'dine_in',
  p_address text DEFAULT '', p_favorite_item_ids text[] DEFAULT NULL, p_last_order_items jsonb DEFAULT NULL,
  p_increment_orders boolean DEFAULT false, p_birth_date text DEFAULT '',
  p_branch_id text DEFAULT '', p_branch_name text DEFAULT '', p_gender text DEFAULT '', p_age_group text DEFAULT ''
)
RETURNS TABLE (
  id uuid, restaurant_id uuid, full_name text, phone text, preferred_order_type text,
  address text, birth_date text, branch_id text, branch_name text, gender text, age_group text,
  total_orders integer, dine_in_count integer, pickup_count integer, delivery_count integer,
  first_order_discount_used boolean, favorite_item_ids text[], last_order_items jsonb, last_visit_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn15$
DECLARE
  v_type text := CASE WHEN p_preferred_order_type IN ('dine_in','delivery','pickup') THEN p_preferred_order_type ELSE 'dine_in' END;
  v_phone text := trim(coalesce(p_phone, ''));
  v_gender text := CASE WHEN lower(trim(coalesce(p_gender,''))) IN ('male','female') THEN lower(trim(p_gender)) ELSE '' END;
  v_age text := CASE WHEN trim(coalesce(p_age_group,'')) IN ('<25','25-34','35-44','45+') THEN trim(p_age_group) ELSE '' END;
BEGIN
  IF v_phone = '' THEN RETURN; END IF;
  INSERT INTO public.customers (
    restaurant_id, full_name, phone, preferred_order_type, address, birth_date, branch_id, branch_name,
    gender, age_group, total_orders, dine_in_count, pickup_count, delivery_count, favorite_item_ids, last_order_items, last_visit_at
  ) VALUES (
    p_rest_id, coalesce(nullif(trim(p_full_name),''),'Guest'), v_phone, v_type, coalesce(p_address,''),
    coalesce(nullif(trim(p_birth_date),''),''), coalesce(p_branch_id,''), coalesce(p_branch_name,''), v_gender, v_age,
    CASE WHEN p_increment_orders THEN 1 ELSE 0 END,
    CASE WHEN p_increment_orders AND v_type='dine_in' THEN 1 ELSE 0 END,
    CASE WHEN p_increment_orders AND v_type='pickup' THEN 1 ELSE 0 END,
    CASE WHEN p_increment_orders AND v_type='delivery' THEN 1 ELSE 0 END,
    coalesce(p_favorite_item_ids, ARRAY[]::text[]), coalesce(p_last_order_items, '[]'::jsonb), now()
  ) ON CONFLICT (restaurant_id, phone) DO UPDATE SET
    full_name = coalesce(nullif(trim(EXCLUDED.full_name),''), public.customers.full_name), preferred_order_type = v_type,
    address = CASE WHEN coalesce(EXCLUDED.address,'') <> '' THEN EXCLUDED.address ELSE public.customers.address END,
    birth_date = CASE WHEN coalesce(EXCLUDED.birth_date,'') <> '' THEN EXCLUDED.birth_date ELSE public.customers.birth_date END,
    branch_id = CASE WHEN coalesce(EXCLUDED.branch_id,'') <> '' THEN EXCLUDED.branch_id ELSE public.customers.branch_id END,
    branch_name = CASE WHEN coalesce(EXCLUDED.branch_name,'') <> '' THEN EXCLUDED.branch_name ELSE public.customers.branch_name END,
    gender = CASE WHEN v_gender <> '' THEN v_gender ELSE coalesce(public.customers.gender,'') END,
    age_group = CASE WHEN v_age <> '' THEN v_age ELSE coalesce(public.customers.age_group,'') END,
    total_orders = CASE WHEN p_increment_orders THEN public.customers.total_orders + 1 ELSE public.customers.total_orders END,
    dine_in_count = CASE WHEN p_increment_orders AND v_type='dine_in' THEN public.customers.dine_in_count + 1 ELSE public.customers.dine_in_count END,
    pickup_count = CASE WHEN p_increment_orders AND v_type='pickup' THEN public.customers.pickup_count + 1 ELSE public.customers.pickup_count END,
    delivery_count = CASE WHEN p_increment_orders AND v_type='delivery' THEN public.customers.delivery_count + 1 ELSE public.customers.delivery_count END,
    first_order_discount_used = CASE WHEN p_increment_orders AND public.customers.total_orders = 0 THEN true ELSE public.customers.first_order_discount_used END,
    favorite_item_ids = coalesce(p_favorite_item_ids, public.customers.favorite_item_ids),
    last_order_items = coalesce(p_last_order_items, public.customers.last_order_items), last_visit_at = now();
  RETURN QUERY SELECT c.id, c.restaurant_id, c.full_name, c.phone, c.preferred_order_type, c.address,
    coalesce(c.birth_date,''), coalesce(c.branch_id,''), coalesce(c.branch_name,''), coalesce(c.gender,''), coalesce(c.age_group,''),
    c.total_orders, coalesce(c.dine_in_count,0), coalesce(c.pickup_count,0), coalesce(c.delivery_count,0),
    c.first_order_discount_used, c.favorite_item_ids, c.last_order_items, c.last_visit_at
  FROM public.customers c WHERE c.restaurant_id = p_rest_id AND c.phone = v_phone LIMIT 1;
END; $fn15$;

CREATE OR REPLACE FUNCTION public.guest_lookup_profile(
  p_rest_id uuid,
  p_phone text,
  p_session_token text
)
RETURNS TABLE (
  id uuid,
  full_name text,
  preferred_order_type text,
  address text,
  birth_date text,
  branch_id text,
  branch_name text,
  total_orders integer,
  dine_in_count integer,
  pickup_count integer,
  delivery_count integer,
  first_order_discount_used boolean,
  favorite_item_ids text[],
  last_order_items jsonb,
  last_visit_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn15$
  SELECT c.id, c.full_name, c.preferred_order_type, c.address,
    coalesce(c.birth_date,''), coalesce(c.branch_id,''), coalesce(c.branch_name,''),
    c.total_orders, coalesce(c.dine_in_count,0), coalesce(c.pickup_count,0), coalesce(c.delivery_count,0),
    c.first_order_discount_used, c.favorite_item_ids, c.last_order_items, c.last_visit_at
  FROM public.customers c
  JOIN public.restaurants r ON r.id = c.restaurant_id
  WHERE public.is_valid_guest_session(p_rest_id, p_session_token)
    AND c.restaurant_id = p_rest_id
    AND r.is_suspended = false
    AND length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) >= 8
    AND regexp_replace(c.phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  LIMIT 1;
$fn15$;

DROP FUNCTION IF EXISTS public.lookup_guest_profile(uuid, text);
CREATE OR REPLACE FUNCTION public.lookup_guest_profile(p_rest_id uuid, p_phone text)
RETURNS TABLE (
  full_name text,
  total_orders integer,
  first_order_discount_used boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn15$
  SELECT c.full_name, c.total_orders, c.first_order_discount_used
  FROM public.customers c
  JOIN public.restaurants r ON r.id = c.restaurant_id
  WHERE c.restaurant_id = p_rest_id
    AND r.is_suspended = false
    AND length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) >= 8
    AND regexp_replace(c.phone, '[^0-9]', '', 'g') = regexp_replace(p_phone, '[^0-9]', '', 'g')
  LIMIT 1;
$fn15$;

-- 2. Menu Traffic & Clicks Telemetry Table + RLS
CREATE TABLE IF NOT EXISTS public.menu_analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  branch_id text NOT NULL DEFAULT '',
  visitor_id text NOT NULL DEFAULT '',
  event_type text NOT NULL CHECK (event_type IN ('qr_scan','menu_view','category_click','item_click','add_to_cart','order_placed')),
  source text NOT NULL DEFAULT 'direct' CHECK (source IN ('qr','direct')),
  category_id text NOT NULL DEFAULT '',
  category_name text NOT NULL DEFAULT '',
  menu_item_id text NOT NULL DEFAULT '',
  item_name text NOT NULL DEFAULT '',
  order_type text NOT NULL DEFAULT '',
  gender text NOT NULL DEFAULT '',
  age_group text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_menu_analytics_rest_created ON public.menu_analytics_events (restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_menu_analytics_rest_type ON public.menu_analytics_events (restaurant_id, event_type);
ALTER TABLE public.menu_analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "menu_analytics_read" ON public.menu_analytics_events;
CREATE POLICY "menu_analytics_read" ON public.menu_analytics_events
  FOR SELECT TO authenticated USING (public.has_restaurant_access(restaurant_id) OR public.is_super_admin());

CREATE OR REPLACE FUNCTION public.track_menu_telemetry_event(
  p_rest_id uuid, p_branch_id text DEFAULT '', p_visitor_id text DEFAULT '', p_event_type text DEFAULT 'menu_view',
  p_source text DEFAULT 'direct', p_category_id text DEFAULT '', p_category_name text DEFAULT '',
  p_menu_item_id text DEFAULT '', p_item_name text DEFAULT '', p_order_type text DEFAULT '', p_gender text DEFAULT '', p_age_group text DEFAULT ''
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn15$
BEGIN
  IF p_rest_id IS NULL OR p_event_type NOT IN ('qr_scan','menu_view','category_click','item_click','add_to_cart','order_placed') THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = p_rest_id AND r.is_suspended = false) THEN RETURN; END IF;
  INSERT INTO public.menu_analytics_events (
    restaurant_id, branch_id, visitor_id, event_type, source, category_id, category_name, menu_item_id, item_name, order_type, gender, age_group
  ) VALUES (
    p_rest_id, left(coalesce(p_branch_id,''),80), left(coalesce(nullif(trim(p_visitor_id),''),'anon'),80),
    p_event_type, CASE WHEN lower(coalesce(p_source,''))='qr' THEN 'qr' ELSE 'direct' END,
    left(coalesce(p_category_id,''),80), left(coalesce(p_category_name,''),120), left(coalesce(p_menu_item_id,''),80),
    left(coalesce(p_item_name,''),160), left(coalesce(p_order_type,''),24), left(coalesce(p_gender,''),16), left(coalesce(p_age_group,''),16)
  );
END; $fn15$;

-- 3. Grants & Realtime for Telemetry Table
REVOKE ALL ON FUNCTION public.track_menu_telemetry_event(uuid, text, text, text, text, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_menu_telemetry_event(uuid, text, text, text, text, text, text, text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_guest_customer(uuid, text, text, text, text, text[], jsonb, boolean, text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_lookup_profile(uuid, text, text) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.lookup_guest_profile(uuid, text) FROM PUBLIC, anon;

DO $do15$
BEGIN
  ALTER TABLE public.menu_analytics_events REPLICA IDENTITY FULL;
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.menu_analytics_events; EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END; $do15$;

SELECT 'ok' AS batch15_status,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'customers' AND column_name IN ('gender','age_group')) AS customer_demo_cols,
  (SELECT to_regclass('public.menu_analytics_events') IS NOT NULL) AS telemetry_table_ready;`,
  },
  {
    id: 'batch-16-owner-superadmin-analytics',
    order: 16,
    titleAr: 'الدفعة ١٦: دوال تقارير العملاء للمالك وتشخيصات السوبر أدمن',
    titleEn: 'Batch 16: Owner Customer Analytics & SuperAdmin Platform RPCs',
    summaryAr:
      'إنشاء دوال التقارير الشاملة لصاحب المطعم (المشاهدات، النقرات، QR مقابل الروابط المباشرة، القنوات، الأعمار والنوع، والأصناف الأكثر طلباً) وتقارير السوبر أدمن عبر جميع المنشآت.',
    summaryEn:
      'Creates get_restaurant_customer_analytics and get_superadmin_platform_analytics RPCs with strict role authorization and zero CREATE TABLE calls.',
    highlightsAr: [
      'get_restaurant_customer_analytics',
      'get_superadmin_platform_analytics',
      'Channel, Gender & Age Breakdown',
      'Daily Traffic Series & Top Dishes',
    ],
    sql: `-- ============================================================================
-- TYGOS - BATCH 16/17: OWNER & SUPERADMIN ANALYTICS RPCS
-- ============================================================================

-- 1. Owner Comprehensive Customer & Traffic Analytics RPC
CREATE OR REPLACE FUNCTION public.get_restaurant_customer_analytics(
  p_rest_id uuid,
  p_days integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn16$
DECLARE
  v_days integer := least(90, greatest(1, coalesce(p_days, 30)));
  v_since timestamptz := date_trunc('day', now()) - ((v_days - 1) || ' days')::interval;
BEGIN
  IF NOT (public.has_restaurant_access(p_rest_id) OR public.is_super_admin()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN (
    WITH ev AS (
      SELECT * FROM public.menu_analytics_events
      WHERE restaurant_id = p_rest_id AND created_at >= v_since
    ),
    ord AS (
      SELECT * FROM public.orders
      WHERE restaurant_id = p_rest_id AND status <> 'cancelled' AND created_at >= v_since
    ),
    cust AS (
      SELECT
        gender,
        CASE
          WHEN age_group IN ('<25','25-34','35-44','45+') THEN age_group
          WHEN birth_date ~ '^[0-9]{4}' THEN
            CASE
              WHEN extract(year from now())::int - substring(birth_date,1,4)::int < 25 THEN '<25'
              WHEN extract(year from now())::int - substring(birth_date,1,4)::int <= 34 THEN '25-34'
              WHEN extract(year from now())::int - substring(birth_date,1,4)::int <= 44 THEN '35-44'
              ELSE '45+'
            END
          ELSE 'unknown'
        END AS bucket
      FROM public.customers WHERE restaurant_id = p_rest_id
    ),
    days_seq AS (
      SELECT generate_series(date_trunc('day', v_since), date_trunc('day', now()), interval '1 day')::date AS d
    )
    SELECT jsonb_build_object(
      'daily_visitors', (SELECT count(DISTINCT visitor_id) FROM ev WHERE created_at >= date_trunc('day', now())),
      'menu_views', (SELECT count(*) FROM ev WHERE event_type = 'menu_view'),
      'total_clicks', (SELECT count(*) FROM ev WHERE event_type IN ('category_click','item_click','add_to_cart')),
      'qr_scans', (SELECT count(*) FROM ev WHERE event_type = 'qr_scan' OR (event_type = 'menu_view' AND source = 'qr')),
      'direct_links', (SELECT count(*) FROM ev WHERE event_type = 'menu_view' AND source = 'direct'),
      'total_orders', (SELECT count(*) FROM ord),
      'total_revenue', coalesce((SELECT round(sum(total)::numeric, 2) FROM ord), 0),
      'unique_customers', (SELECT count(*) FROM cust),
      'order_channels', jsonb_build_object(
        'dine_in', (SELECT count(*) FROM ord WHERE order_type = 'dine_in'),
        'pickup', (SELECT count(*) FROM ord WHERE order_type = 'pickup'),
        'delivery', (SELECT count(*) FROM ord WHERE order_type = 'delivery')
      ),
      'gender_counts', jsonb_build_object(
        'male', (SELECT count(*) FROM cust WHERE gender = 'male'),
        'female', (SELECT count(*) FROM cust WHERE gender = 'female'),
        'unknown', (SELECT count(*) FROM cust WHERE coalesce(gender,'') NOT IN ('male','female'))
      ),
      'age_groups', jsonb_build_object(
        '<25', (SELECT count(*) FROM cust WHERE bucket = '<25'),
        '25-34', (SELECT count(*) FROM cust WHERE bucket = '25-34'),
        '35-44', (SELECT count(*) FROM cust WHERE bucket = '35-44'),
        '45+', (SELECT count(*) FROM cust WHERE bucket = '45+'),
        'unknown', (SELECT count(*) FROM cust WHERE bucket = 'unknown')
      ),
      'daily_series', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'date', to_char(ds.d, 'YYYY-MM-DD'),
          'visitors', (SELECT count(DISTINCT e.visitor_id) FROM ev e WHERE e.created_at::date = ds.d),
          'views', (SELECT count(*) FROM ev e WHERE e.created_at::date = ds.d AND e.event_type = 'menu_view'),
          'clicks', (SELECT count(*) FROM ev e WHERE e.created_at::date = ds.d AND e.event_type IN ('category_click','item_click','add_to_cart')),
          'orders', (SELECT count(*) FROM ord o WHERE o.created_at::date = ds.d)
        ) ORDER BY ds.d) FROM days_seq ds
      ), '[]'::jsonb),
      'top_categories', coalesce((
        SELECT jsonb_agg(t) FROM (
          SELECT coalesce(nullif(category_id,''), category_name) AS category_id,
            coalesce(nullif(category_name,''), category_id) AS name, count(*) AS clicks
          FROM ev WHERE event_type = 'category_click' AND (category_name <> '' OR category_id <> '')
          GROUP BY 1, 2 ORDER BY clicks DESC LIMIT 8
        ) t
      ), '[]'::jsonb),
      'top_clicked_dishes', coalesce((
        SELECT jsonb_agg(t) FROM (
          SELECT coalesce(nullif(menu_item_id,''), item_name) AS menu_item_id,
            coalesce(nullif(item_name,''), menu_item_id) AS name,
            count(*) FILTER (WHERE event_type = 'item_click') AS clicks,
            count(*) FILTER (WHERE event_type = 'add_to_cart') AS add_to_carts
          FROM ev WHERE event_type IN ('item_click','add_to_cart') AND (item_name <> '' OR menu_item_id <> '')
          GROUP BY 1, 2 ORDER BY count(*) DESC LIMIT 10
        ) t
      ), '[]'::jsonb),
      'top_ordered_dishes', coalesce((
        SELECT jsonb_agg(t) FROM (
          SELECT coalesce(oi.menu_item_id::text, oi.item_name) AS menu_item_id,
            coalesce(nullif(oi.item_name,''), oi.item_name_en) AS name,
            sum(oi.quantity) AS quantity,
            round(sum(oi.line_total)::numeric, 2) AS revenue,
            count(DISTINCT oi.order_id) AS order_count
          FROM public.order_items oi JOIN ord o ON o.id = oi.order_id
          GROUP BY 1, 2 ORDER BY quantity DESC LIMIT 10
        ) t
      ), '[]'::jsonb)
    )
  );
END; $fn16$;

-- 2. SuperAdmin Cross-Establishment Analytics RPC
CREATE OR REPLACE FUNCTION public.get_superadmin_platform_analytics(p_days integer DEFAULT 30)
RETURNS TABLE (
  restaurant_id uuid, menu_views bigint, total_clicks bigint, qr_scans bigint, direct_links bigint,
  orders_count bigint, revenue numeric, customers_count bigint, top_dish_name text, last_order_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn16$
DECLARE
  v_since timestamptz := now() - (least(90, greatest(1, coalesce(p_days, 30))) || ' days')::interval;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY SELECT
    r.id,
    coalesce((SELECT count(*) FROM public.menu_analytics_events e WHERE e.restaurant_id = r.id AND e.created_at >= v_since AND e.event_type = 'menu_view'), 0)::bigint,
    coalesce((SELECT count(*) FROM public.menu_analytics_events e WHERE e.restaurant_id = r.id AND e.created_at >= v_since AND e.event_type IN ('category_click','item_click','add_to_cart')), 0)::bigint,
    coalesce((SELECT count(*) FROM public.menu_analytics_events e WHERE e.restaurant_id = r.id AND e.created_at >= v_since AND (e.event_type = 'qr_scan' OR (e.event_type = 'menu_view' AND e.source = 'qr'))), 0)::bigint,
    coalesce((SELECT count(*) FROM public.menu_analytics_events e WHERE e.restaurant_id = r.id AND e.created_at >= v_since AND e.event_type = 'menu_view' AND e.source = 'direct'), 0)::bigint,
    coalesce((SELECT count(*) FROM public.orders o WHERE o.restaurant_id = r.id AND o.status <> 'cancelled' AND o.created_at >= v_since), 0)::bigint,
    coalesce((SELECT round(sum(o.total)::numeric, 2) FROM public.orders o WHERE o.restaurant_id = r.id AND o.status <> 'cancelled' AND o.created_at >= v_since), 0)::numeric,
    coalesce((SELECT count(*) FROM public.customers c WHERE c.restaurant_id = r.id), 0)::bigint,
    coalesce((SELECT oi.item_name FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id WHERE o.restaurant_id = r.id AND o.status <> 'cancelled' AND o.created_at >= v_since GROUP BY oi.item_name ORDER BY sum(oi.quantity) DESC LIMIT 1), '')::text,
    (SELECT max(o.created_at) FROM public.orders o WHERE o.restaurant_id = r.id AND o.status <> 'cancelled')
  FROM public.restaurants r;
END; $fn16$;

-- 3. Explicit Grants & Verification
REVOKE ALL ON FUNCTION public.get_restaurant_customer_analytics(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_restaurant_customer_analytics(uuid, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.get_superadmin_platform_analytics(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_superadmin_platform_analytics(integer) TO authenticated;

SELECT 'ok' AS batch16_status,
  (to_regprocedure('public.get_restaurant_customer_analytics(uuid,integer)') IS NOT NULL) AS owner_analytics_ready,
  (to_regprocedure('public.get_superadmin_platform_analytics(integer)') IS NOT NULL) AS superadmin_analytics_ready;`,
  },
  {
    id: 'batch-17-live-alerts-telegram-catalog',
    order: 17,
    titleAr: 'الدفعة ١٧: إشعارات الطلبات اللحظية، إصلاح التليجرام، والمزامنة الفورية للمنيو',
    titleEn: 'Batch 17: Atomic Order Alerts, Telegram Hotfix & Live Menu Sync',
    summaryAr:
      'حقن الإشعار الفوري داخل طلبات QR ونداء الخدمة وربطها بالبث الفوري للمطبخ والكاشير، إصلاح عمود name في بوت التليجرام، وتفعيل البث الفوري لتحديثات المنيو.',
    summaryEn:
      'Upgrades guest_submit_order and guest_create_service_call with atomic operational_notifications, fixes Batch 14 name_ar->name column bug, and enables live menu Realtime.',
    highlightsAr: [
      'guest_submit_order + Notifications',
      'guest_create_service_call + Alerts',
      'Telegram restaurants.name Fix',
      'Live Catalog Realtime Replication',
    ],
    sql: `-- ============================================================================
-- TYGOS - BATCH 17/17: ATOMIC ALERTS, TELEGRAM HOTFIX & LIVE CATALOG SYNC
-- ============================================================================

-- 1. Atomic Operational Notifications Inside Guest QR Orders
CREATE OR REPLACE FUNCTION public.guest_submit_order(
  p_rest_id uuid, p_order jsonb, p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn17$
DECLARE
  v_order_id uuid := coalesce(public.safe_uuid(p_order ->> 'id'), gen_random_uuid());
  v_shift_id uuid := public.safe_uuid(p_order ->> 'shiftId');
  v_order_type text := CASE WHEN (p_order ->> 'orderType') IN ('dine_in','delivery','pickup') THEN (p_order ->> 'orderType') ELSE 'dine_in' END;
  v_table_number text := trim(coalesce(p_order ->> 'tableNumber', ''));
  v_ord_num text := coalesce(nullif(p_order ->> 'orderNumber',''), 'ORD-1');
  v_cust_name text := coalesce(nullif(p_order ->> 'customerName',''), 'Guest');
  v_stations jsonb := '["kitchen"]'::jsonb;
  v_item jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = p_rest_id AND ((r.is_open = true AND r.is_suspended = false) OR public.has_restaurant_access(p_rest_id))) THEN RETURN false; END IF;
  IF v_shift_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.shifts sh WHERE sh.id = v_shift_id AND sh.restaurant_id = p_rest_id) THEN v_shift_id := NULL; END IF;
  INSERT INTO public.orders (
    id, restaurant_id, order_number, customer_name, customer_phone, order_type, branch_id, branch_name, hall_name, table_number,
    delivery_address, notes, subtotal, service_charge, tax_amount, discount_amount, promo_code, total, status, shift_id, created_at
  ) VALUES (
    v_order_id, p_rest_id, v_ord_num, v_cust_name, coalesce(p_order ->> 'customerPhone',''), v_order_type,
    coalesce(p_order ->> 'branchId',''), coalesce(p_order ->> 'branchName',''), coalesce(p_order ->> 'hallName',''), v_table_number,
    coalesce(p_order ->> 'deliveryAddress',''), coalesce(p_order ->> 'notes',''), coalesce((p_order ->> 'subtotal')::numeric,0),
    coalesce((p_order ->> 'serviceCharge')::numeric,0), coalesce((p_order ->> 'taxAmount')::numeric,0), coalesce((p_order ->> 'discountAmount')::numeric,0),
    coalesce(p_order ->> 'promoCode',''), coalesce((p_order ->> 'total')::numeric,0), 'pending', v_shift_id, coalesce(NULLIF(p_order ->> 'createdAt','')::timestamptz, now())
  ) ON CONFLICT (id) DO NOTHING;
  IF jsonb_typeof(p_items) = 'array' AND jsonb_array_length(p_items) > 0 THEN
    v_stations := coalesce((SELECT jsonb_agg(DISTINCT coalesce(nullif(x ->> 'stationKey',''), 'kitchen')) FROM jsonb_array_elements(p_items) x), '["kitchen"]'::jsonb);
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
      INSERT INTO public.order_items (
        id, order_id, restaurant_id, menu_item_id, station_key, station_name, item_name, item_name_en,
        size_name, addon_names, quantity, unit_price, line_total, notes, guest_name, prep_state
      ) VALUES (
        coalesce(public.safe_uuid(v_item ->> 'id'), gen_random_uuid()), v_order_id, p_rest_id, public.safe_uuid(v_item ->> 'menuItemId'),
        coalesce(v_item ->> 'stationKey','kitchen'), coalesce(v_item ->> 'stationNameAr',''), coalesce(v_item ->> 'nameAr',''),
        coalesce(v_item ->> 'nameEn',''), coalesce(v_item ->> 'sizeName',''),
        coalesce(ARRAY(SELECT jsonb_array_elements_text(v_item -> 'addonNames')), ARRAY[]::text[]),
        greatest(1, coalesce((v_item ->> 'quantity')::integer,1)), coalesce((v_item ->> 'unitPrice')::numeric,0),
        coalesce((v_item ->> 'lineTotal')::numeric,0), coalesce(v_item ->> 'notes',''), coalesce(v_item ->> 'guestName',''), 'pending'
      ) ON CONFLICT (id) DO NOTHING;
    END LOOP;
  END IF;
  IF v_order_type = 'dine_in' AND v_table_number <> '' THEN
    UPDATE public.restaurant_tables SET status = CASE WHEN status = 'empty' THEN 'occupied' ELSE status END, occupied_since = coalesce(occupied_since, now()), updated_at = now()
    WHERE restaurant_id = p_rest_id AND lower(trim(table_number)) = lower(v_table_number);
  END IF;
  INSERT INTO public.operational_notifications (
    id, restaurant_id, category, target_roles, target_stations, target_hall_ids, target_table_numbers, title_ar, title_en, body_ar, body_en, severity, dismissed_by_ids
  ) VALUES (
    v_order_id, p_rest_id, 'new_order', '["owner","general_manager","manager","branch_manager","cashier"]'::jsonb, v_stations, '[]'::jsonb,
    CASE WHEN v_table_number <> '' THEN jsonb_build_array(v_table_number) ELSE '[]'::jsonb END,
    E'\u0637\u0644\u0628 QR \u062c\u062f\u064a\u062f #' || v_ord_num, 'New QR Order #' || v_ord_num,
    CASE WHEN v_table_number <> '' THEN E'\u0637\u0627\u0648\u0644\u0629 ' || v_table_number || E' \u2014 ' || v_cust_name ELSE v_cust_name || ' (' || v_order_type || ')' END,
    CASE WHEN v_table_number <> '' THEN 'Table ' || v_table_number || ' - ' || v_cust_name ELSE v_cust_name || ' (' || v_order_type || ')' END,
    'urgent', '[]'::jsonb
  ) ON CONFLICT (id) DO NOTHING;
  RETURN true;
END; $fn17$;

-- 2. Atomic Operational Notifications Inside Guest Service Calls
CREATE OR REPLACE FUNCTION public.guest_create_service_call(
  p_id uuid, p_rest_id uuid, p_hall_name text, p_table_number text, p_guest_name text, p_call_type text
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn17$
DECLARE
  v_call_id uuid := coalesce(p_id, gen_random_uuid());
  v_call_type text := CASE WHEN p_call_type IN ('call_waiter','clean_table','request_napkins','request_bill_cash','request_bill_card','cutlery_water') THEN p_call_type ELSE 'call_waiter' END;
  v_table_number text := trim(coalesce(p_table_number, ''));
  v_guest text := coalesce(nullif(trim(p_guest_name), ''), 'Guest');
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.restaurants r WHERE r.id = p_rest_id AND ((r.is_open = true AND r.is_suspended = false) OR public.has_restaurant_access(p_rest_id))) THEN RETURN false; END IF;
  INSERT INTO public.service_calls (id, restaurant_id, hall_name, table_number, guest_name, call_type, status)
  VALUES (v_call_id, p_rest_id, coalesce(p_hall_name,''), v_table_number, v_guest, v_call_type, 'pending') ON CONFLICT (id) DO NOTHING;
  IF v_call_type IN ('request_bill_cash','request_bill_card') AND v_table_number <> '' THEN
    UPDATE public.restaurant_tables SET status = 'bill_requested', occupied_since = coalesce(occupied_since, now()), updated_at = now()
    WHERE restaurant_id = p_rest_id AND lower(trim(table_number)) = lower(v_table_number);
  END IF;
  INSERT INTO public.operational_notifications (
    id, restaurant_id, category, target_roles, target_stations, target_hall_ids, target_table_numbers, title_ar, title_en, body_ar, body_en, severity, dismissed_by_ids
  ) VALUES (
    v_call_id, p_rest_id, 'service_call', '["captain","host","cashier","owner","manager"]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    CASE WHEN v_table_number <> '' THEN jsonb_build_array(v_table_number) ELSE '[]'::jsonb END,
    CASE WHEN v_call_type LIKE 'request_bill%' THEN E'\u0637\u0644\u0628 \u062d\u0633\u0627\u0628 \u2014 \u0637\u0627\u0648\u0644\u0629 ' || v_table_number ELSE E'\u0646\u062f\u0627\u0621 \u062e\u062f\u0645\u0629 \u2014 \u0637\u0627\u0648\u0644\u0629 ' || v_table_number END,
    CASE WHEN v_call_type LIKE 'request_bill%' THEN 'Bill Requested - Table ' || v_table_number ELSE 'Service Call - Table ' || v_table_number END,
    v_guest || E' \u2022 ' || v_call_type, v_guest || ' - ' || v_call_type, 'urgent', '[]'::jsonb
  ) ON CONFLICT (id) DO NOTHING;
  RETURN true;
END; $fn17$;

-- 3. Batch 14 Telegram Hotfix (restaurants.name instead of missing name_ar)
CREATE OR REPLACE FUNCTION public.telegram_webhook_pair_and_info(
  p_rest_id uuid, p_secret text, p_pair_code text, p_chat_id text, p_tg_user text DEFAULT '', p_tg_name text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn17$
DECLARE
  v_bot_token text := coalesce((SELECT bot_token FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id LIMIT 1), '');
  v_secret text := coalesce((SELECT webhook_secret FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id LIMIT 1), '');
  v_rest_name text := coalesce((SELECT name FROM public.restaurants WHERE id = p_rest_id LIMIT 1), '');
BEGIN
  IF v_bot_token = '' OR v_secret <> coalesce(p_secret, '') THEN RETURN NULL; END IF;
  IF p_pair_code = '__STATUS__' THEN
    RETURN coalesce(
      (SELECT jsonb_build_object('ok', true, 'botToken', v_bot_token, 'restaurantName', v_rest_name, 'actorName', b.actor_name, 'actorRole', b.actor_role)
       FROM public.telegram_chat_bindings b WHERE b.restaurant_id = p_rest_id AND b.telegram_chat_id = p_chat_id AND b.is_verified = true LIMIT 1),
      jsonb_build_object('ok', false, 'botToken', v_bot_token, 'restaurantName', v_rest_name, 'actorName', '', 'actorRole', '')
    );
  ELSIF p_pair_code = '__UNLINK__' THEN
    DELETE FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND telegram_chat_id = p_chat_id;
    RETURN jsonb_build_object('ok', FOUND, 'botToken', v_bot_token, 'restaurantName', v_rest_name);
  END IF;
  RETURN coalesce(
    (WITH upd AS (
      UPDATE public.telegram_chat_bindings SET telegram_chat_id = p_chat_id, telegram_username = coalesce(nullif(p_tg_user,''), p_tg_name),
        is_verified = true, pairing_code = NULL, pairing_expires_at = NULL, updated_at = now()
      WHERE restaurant_id = p_rest_id AND pairing_code = p_pair_code AND pairing_expires_at > now() RETURNING actor_name, actor_role
    ) SELECT jsonb_build_object('ok', true, 'botToken', v_bot_token, 'restaurantName', v_rest_name, 'actorName', upd.actor_name, 'actorRole', upd.actor_role) FROM upd LIMIT 1),
    jsonb_build_object('ok', false, 'botToken', v_bot_token, 'restaurantName', v_rest_name, 'actorName', '', 'actorRole', '')
  );
END; $fn17$;

CREATE OR REPLACE FUNCTION public.telegram_resolve_dispatch(
  p_rest_id uuid, p_event_type text, p_branch_id text DEFAULT '', p_ref_id text DEFAULT '', p_hall_id text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $fn17$
DECLARE
  v_bot_token text := coalesce((SELECT bot_token FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id AND is_enabled = true AND bot_token <> '' LIMIT 1), '');
  v_prefs jsonb := coalesce((SELECT owner_alert_prefs FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id LIMIT 1), '{}'::jsonb);
  v_cashier_on boolean := coalesce((SELECT active_cashier_alerts FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id LIMIT 1), false);
  v_captain_on boolean := coalesce((SELECT captain_shift_alerts FROM public.restaurant_telegram_bots WHERE restaurant_id = p_rest_id LIMIT 1), false);
  v_rest_name text := coalesce((SELECT name FROM public.restaurants WHERE id = p_rest_id LIMIT 1), '');
  v_chats text[] := ARRAY[]::text[];
  v_pref boolean := false;
BEGIN
  IF v_bot_token = '' THEN RETURN jsonb_build_object('ok', false); END IF;
  IF p_event_type = 'test' THEN
    RETURN jsonb_build_object('ok', true, 'botToken', v_bot_token, 'restaurantName', v_rest_name,
      'chatIds', coalesce((SELECT jsonb_agg(DISTINCT telegram_chat_id) FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND is_verified = true AND telegram_chat_id <> '' AND actor_role IN ('owner','general_manager')), '[]'::jsonb));
  END IF;
  v_pref := CASE p_event_type WHEN 'shift_closed_variance' THEN coalesce((v_prefs ->> 'shiftCloseVariance')::boolean, true) WHEN 'order_edited' THEN coalesce((v_prefs ->> 'cancellationsEdits')::boolean, true) WHEN 'low_stock' THEN coalesce((v_prefs ->> 'lowStock')::boolean, true) WHEN 'bill_requested' THEN coalesce((v_prefs ->> 'overdueBills')::boolean, true) WHEN 'overdue_bill' THEN coalesce((v_prefs ->> 'overdueBills')::boolean, true) WHEN 'new_order' THEN coalesce((v_prefs ->> 'newOrders')::boolean, false) ELSE false END;
  IF v_pref THEN
    v_chats := v_chats || coalesce((SELECT array_agg(DISTINCT telegram_chat_id) FROM public.telegram_chat_bindings WHERE restaurant_id = p_rest_id AND is_verified = true AND telegram_chat_id <> '' AND actor_role IN ('owner','general_manager','manager','branch_manager')), ARRAY[]::text[]);
  END IF;
  IF v_cashier_on AND p_event_type IN ('new_order','bill_requested','overdue_bill') THEN
    v_chats := v_chats || coalesce((SELECT array_agg(DISTINCT b.telegram_chat_id) FROM public.telegram_chat_bindings b JOIN public.shifts sh ON sh.restaurant_id = p_rest_id AND sh.status = 'open' AND (coalesce(p_branch_id,'')='' OR coalesce(sh.branch_id,'')='' OR sh.branch_id=p_branch_id) WHERE b.restaurant_id = p_rest_id AND b.is_verified = true AND b.telegram_chat_id <> '' AND (b.actor_key = sh.cashier_staff_id OR b.actor_key = sh.cashier_uid::text OR lower(trim(b.actor_name)) = lower(trim(sh.cashier_name)))), ARRAY[]::text[]);
  END IF;
  IF v_captain_on AND p_event_type IN ('service_call','dish_ready') THEN
    v_chats := v_chats || coalesce((SELECT array_agg(DISTINCT b.telegram_chat_id) FROM public.telegram_chat_bindings b LEFT JOIN public.staff_members s ON s.id::text = b.actor_key AND s.restaurant_id = p_rest_id WHERE b.restaurant_id = p_rest_id AND b.is_verified = true AND b.telegram_chat_id <> '' AND b.actor_role IN ('captain','hall_manager') AND (coalesce(p_branch_id,'')='' OR coalesce(b.branch_id,'')='' OR b.branch_id=p_branch_id) AND (coalesce(p_hall_id,'')='' OR s.hall_id IS NULL OR s.hall_id::text=p_hall_id) AND EXISTS (SELECT 1 FROM public.shifts sh WHERE sh.restaurant_id = p_rest_id AND sh.status = 'open' AND (coalesce(p_branch_id,'')='' OR coalesce(sh.branch_id,'')='' OR sh.branch_id=p_branch_id))), ARRAY[]::text[]);
  END IF;
  RETURN jsonb_build_object('ok', true, 'botToken', v_bot_token, 'restaurantName', v_rest_name,
    'chatIds', coalesce((SELECT jsonb_agg(DISTINCT x) FROM unnest(v_chats) x WHERE x <> ''), '[]'::jsonb));
END; $fn17$;

-- 4. Live Catalog Realtime & Explicit Grants
DO $do17$
DECLARE rt text;
BEGIN
  FOREACH rt IN ARRAY ARRAY['menu_categories','menu_items','menu_offers','prep_stations'] LOOP
    BEGIN EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL;', rt); EXCEPTION WHEN undefined_table THEN NULL; END;
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
      BEGIN EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', rt); EXCEPTION WHEN duplicate_object OR undefined_table THEN NULL; END;
    END IF;
  END LOOP;
END; $do17$;

GRANT EXECUTE ON FUNCTION public.guest_submit_order(uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_create_service_call(uuid, uuid, text, text, text, text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.telegram_webhook_pair_and_info(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_webhook_pair_and_info(uuid, text, text, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.telegram_resolve_dispatch(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_resolve_dispatch(uuid, text, text, text, text) TO service_role;

SELECT 'ok' AS batch17_status,
  (to_regprocedure('public.guest_submit_order(uuid,jsonb,jsonb)') IS NOT NULL) AS live_order_notif_ready,
  (to_regprocedure('public.telegram_resolve_dispatch(uuid,text,text,text,text)') IS NOT NULL) AS telegram_fixed;`,
  },
  {
    id: 'batch-18-blueprint-v2-enterprise',
    order: 18,
    titleAr: 'الدفعة ١٨: منظومة Master Blueprint V2 (التكيّف، التحضيرات، الطلبيات، Auto 86، الخزائن الهرمية، الفنادق)',
    titleEn: 'Batch 18: Master Blueprint V2 Enterprise Tables & RLS',
    summaryAr:
      'إنشاء جداول دائمة مع عزل Multi-Tenant وسياسات RLS لإعدادات التكيّف، حركات المخزون والجرد الفعلي، الوصفات الفرعية وأوامر الإنتاج، طلبيات الإدارات، استثناءات Auto 86، توريدات الخزائن الهرمية، الأسباب القياسية، سجل التدقيق غير القابل للحذف، ووحدات الفنادق (PMS، البوفيهات، تطبيقات التوصيل، HACCP، الأصول).',
    summaryEn:
      'Adds persistent idempotent tables, indexes, and tenant-scoped RLS policies for Adaptive Blueprint, Stock Movements, Physical Counts, Sub-Recipes, Production Orders, Requisitions, Auto 86 Overrides, 3-Tier Treasury Transfers, Reason Codes, Audit Logs, Hotel PMS, Catering, Aggregators, HACCP, and Assets.',
    highlightsAr: [
      'Adaptive Blueprint & Sub-Recipes',
      'Requisitions & Auto 86 Overrides',
      '3-Tier Treasury & Audit Trail',
      'PMS, Catering, HACCP & Assets',
    ],
    sql: `-- ============================================================================
-- TYGOS - BATCH 18/18: MASTER BLUEPRINT V2 ENTERPRISE PERSISTENCE & RLS
-- Idempotent migration (safe to re-run in Supabase SQL Editor)
-- ============================================================================

-- 1. Adaptive Operating Blueprint per Restaurant
CREATE TABLE IF NOT EXISTS public.tygos_operating_blueprints (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  scale_preset text NOT NULL DEFAULT 'single_restaurant',
  kitchen_mode text NOT NULL DEFAULT 'prep_and_line',
  warehouse_mode text NOT NULL DEFAULT 'hierarchical',
  recipe_mode text NOT NULL DEFAULT 'backflushing',
  treasury_mode text NOT NULL DEFAULT 'three_tier',
  blueprint_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Persistent Stock Movement Audit Ledger (append-only)
CREATE TABLE IF NOT EXISTS public.tygos_stock_movements (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  item_name text NOT NULL,
  warehouse_id text NOT NULL,
  movement_type text NOT NULL,
  quantity_delta numeric(14,3) NOT NULL DEFAULT 0,
  unit text NOT NULL,
  unit_cost numeric(14,4) NOT NULL DEFAULT 0,
  total_value numeric(14,2) NOT NULL DEFAULT 0,
  reference text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_stock_movements_rest ON public.tygos_stock_movements(restaurant_id, created_at DESC);

-- 3. Physical Stocktake Counts
CREATE TABLE IF NOT EXISTS public.tygos_physical_counts (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  item_name text NOT NULL,
  system_qty numeric(14,3) NOT NULL DEFAULT 0,
  counted_qty numeric(14,3) NOT NULL DEFAULT 0,
  variance_qty numeric(14,3) NOT NULL DEFAULT 0,
  variance_value numeric(14,2) NOT NULL DEFAULT 0,
  unit text NOT NULL,
  notes text NOT NULL DEFAULT '',
  recorded_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_physical_counts_rest ON public.tygos_physical_counts(restaurant_id, created_at DESC);

-- 4. Multi-Level Sub-Recipes & Production Orders
CREATE TABLE IF NOT EXISTS public.tygos_sub_recipes (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  output_item_id text NOT NULL,
  output_qty numeric(14,3) NOT NULL DEFAULT 1,
  output_unit text NOT NULL DEFAULT 'kg',
  yield_percent numeric(6,2) NOT NULL DEFAULT 100,
  mode text NOT NULL DEFAULT 'production_orders',
  ingredients_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_sub_recipes_rest ON public.tygos_sub_recipes(restaurant_id);

CREATE TABLE IF NOT EXISTS public.tygos_production_orders (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  sub_recipe_id text NOT NULL,
  sub_recipe_name text NOT NULL,
  planned_qty numeric(14,3) NOT NULL DEFAULT 0,
  actual_qty numeric(14,3) NOT NULL DEFAULT 0,
  unit text NOT NULL,
  source_warehouse_id text NOT NULL,
  dest_warehouse_id text NOT NULL,
  total_raw_cost numeric(14,2) NOT NULL DEFAULT 0,
  unit_cost_produced numeric(14,4) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'completed',
  created_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_prod_orders_rest ON public.tygos_production_orders(restaurant_id, created_at DESC);

-- 5. Automated Department Requisitions (Chef / Bar / Pastry / Hall Manager <-> Storekeeper)
CREATE TABLE IF NOT EXISTS public.tygos_requisitions (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  req_number text NOT NULL,
  department_key text NOT NULL,
  department_label_ar text NOT NULL,
  department_label_en text NOT NULL,
  from_warehouse_id text NOT NULL,
  to_warehouse_id text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  is_auto_generated boolean NOT NULL DEFAULT false,
  lines_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text NOT NULL DEFAULT '',
  requested_by text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  dispatched_at timestamptz,
  dispatched_by text,
  received_at timestamptz,
  received_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_reqs_rest ON public.tygos_requisitions(restaurant_id, created_at DESC);

-- 6. Auto 86 Controlled Chef/Barman Overrides
CREATE TABLE IF NOT EXISTS public.tygos_auto86_overrides (
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  menu_item_id text NOT NULL,
  remaining_orders integer NOT NULL DEFAULT 0,
  approved_by text NOT NULL DEFAULT '',
  approved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (restaurant_id, menu_item_id)
);

-- 7. 3-Tier Treasury Transfers (Cashier Drawer -> Branch Sub-Safe -> HQ Main Safe)
CREATE TABLE IF NOT EXISTS public.tygos_treasury_transfers (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  from_tier text NOT NULL,
  to_tier text NOT NULL,
  branch_id text,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  created_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_tr_transfers_rest ON public.tygos_treasury_transfers(restaurant_id, created_at DESC);

-- 8. Governed Standard Reason Codes
CREATE TABLE IF NOT EXISTS public.tygos_reason_codes (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  code text NOT NULL,
  category text NOT NULL,
  label_ar text NOT NULL,
  label_en text NOT NULL,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_reason_codes_rest ON public.tygos_reason_codes(restaurant_id);

-- 9. Immutable Audit Trail
CREATE TABLE IF NOT EXISTS public.tygos_audit_logs (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  module text NOT NULL,
  action text NOT NULL,
  summary_ar text NOT NULL,
  summary_en text NOT NULL,
  financial_impact numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_audit_logs_rest ON public.tygos_audit_logs(restaurant_id, created_at DESC);

-- 10. Chapter 9 Hospitality & Expansion Suite Tables
CREATE TABLE IF NOT EXISTS public.tygos_hotel_rooms (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  room_number text NOT NULL,
  floor text NOT NULL DEFAULT '1',
  guest_name text,
  status text NOT NULL DEFAULT 'vacant_clean',
  folio_balance numeric(14,2) NOT NULL DEFAULT 0,
  check_in_date text,
  charges_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_hotel_rooms_rest ON public.tygos_hotel_rooms(restaurant_id);

CREATE TABLE IF NOT EXISTS public.tygos_catering_events (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  title_ar text NOT NULL,
  title_en text NOT NULL,
  event_date text NOT NULL,
  pax_count integer NOT NULL DEFAULT 1,
  price_per_pax numeric(14,2) NOT NULL DEFAULT 0,
  estimated_cost_per_pax numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'confirmed',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_catering_rest ON public.tygos_catering_events(restaurant_id, event_date DESC);

CREATE TABLE IF NOT EXISTS public.tygos_aggregator_channels (
  id text NOT NULL,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name text NOT NULL,
  commission_pct numeric(6,2) NOT NULL DEFAULT 0,
  packaging_fee_per_order numeric(10,2) NOT NULL DEFAULT 0,
  markup_pct numeric(6,2) NOT NULL DEFAULT 0,
  monthly_orders integer NOT NULL DEFAULT 0,
  avg_base_order_value numeric(12,2) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (restaurant_id, id)
);

CREATE TABLE IF NOT EXISTS public.tygos_haccp_logs (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  check_type text NOT NULL,
  zone_name text NOT NULL,
  reading_value text NOT NULL,
  passed boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  recorded_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_haccp_rest ON public.tygos_haccp_logs(restaurant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.tygos_assets (
  id text PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  category text NOT NULL,
  location text NOT NULL,
  status text NOT NULL DEFAULT 'operational',
  next_maintenance_date text,
  last_repair_cost numeric(14,2) NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tygos_assets_rest ON public.tygos_assets(restaurant_id);

-- 11. Enable RLS & Create Strict Multi-Tenant Policies (Immutable Audit Logs)
DO $do18$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tygos_operating_blueprints','tygos_stock_movements','tygos_physical_counts',
    'tygos_sub_recipes','tygos_production_orders','tygos_requisitions',
    'tygos_auto86_overrides','tygos_treasury_transfers','tygos_reason_codes',
    'tygos_audit_logs','tygos_hotel_rooms','tygos_catering_events',
    'tygos_aggregator_channels','tygos_haccp_logs','tygos_assets'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_select_pol', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.is_super_admin() OR public.has_restaurant_access(restaurant_id));', t || '_select_pol', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_insert_pol', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_super_admin() OR public.has_restaurant_access(restaurant_id));', t || '_insert_pol', t);
    IF t <> 'tygos_audit_logs' AND t <> 'tygos_stock_movements' THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_update_pol', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.is_super_admin() OR public.has_restaurant_access(restaurant_id)) WITH CHECK (public.is_super_admin() OR public.has_restaurant_access(restaurant_id));', t || '_update_pol', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_delete_pol', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.is_super_admin() OR public.is_restaurant_owner(restaurant_id));', t || '_delete_pol', t);
    END IF;
  END LOOP;
END; $do18$;

-- 12. Verification Query
SELECT 'ok' AS batch18_status,
  (to_regclass('public.tygos_operating_blueprints') IS NOT NULL) AS blueprint_ready,
  (to_regclass('public.tygos_requisitions') IS NOT NULL) AS requisitions_ready,
  (to_regclass('public.tygos_stock_movements') IS NOT NULL) AS stock_ledger_ready,
  (to_regclass('public.tygos_audit_logs') IS NOT NULL) AS audit_trail_ready,
  (to_regclass('public.tygos_hotel_rooms') IS NOT NULL) AS pms_ready;`,
  },
];
