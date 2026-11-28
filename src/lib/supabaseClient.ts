import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const SUPER_ADMIN_EMAIL = 'tygosibs@gmail.com';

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
        detectSessionInUrl: true,
      },
    })
  : null;

export function isSuperAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());
}

export function isPermissionDeniedError(message?: string | null, code?: string | null): boolean {
  const m = (message || '').toLowerCase();
  return code === '42501' || m.includes('permission denied');
}

export const SUPABASE_QUICK_GRANT_SQL = `-- Soufra QR: Safe Self-Healing Permissions & Branch Table Fix
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;

DO $$
DECLARE
  t text;
BEGIN
  IF to_regclass('public.restaurants') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS owner_email text NOT NULL DEFAULT ''''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_type text NOT NULL DEFAULT ''restaurant''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_prefix text NOT NULL DEFAULT ''RE''';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_serial integer';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS facility_code text';
    EXECUTE 'ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS branches jsonb NOT NULL DEFAULT ''[]''::jsonb';

    EXECUTE $ddl$
      CREATE TABLE IF NOT EXISTS public.restaurant_branches (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
        name_ar text NOT NULL,
        name_en text DEFAULT '',
        phone text DEFAULT '',
        address text DEFAULT '',
        is_main boolean NOT NULL DEFAULT false,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    $ddl$;

    EXECUTE 'ALTER TABLE public.restaurant_branches ENABLE ROW LEVEL SECURITY';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.restaurant_branches TO authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "restaurants_owner_insert" ON public.restaurants';
    EXECUTE 'CREATE POLICY "restaurants_owner_insert" ON public.restaurants FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND (owner_id = auth.uid() OR public.is_super_admin()))';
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

  FOREACH t IN ARRAY ARRAY['table_sessions','customers']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('GRANT INSERT, UPDATE ON public.%I TO anon;', t);
    END IF;
  END LOOP;

  FOREACH t IN ARRAY['service_calls','orders','order_items','whatsapp_messages','thermal_print_jobs']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('GRANT INSERT ON public.%I TO anon;', t);
    END IF;
  END LOOP;
END;
$$;
`;

