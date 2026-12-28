-- ============================================================================
-- TYGOS Migration 20260103: Guest PII Minimization & Anon Write Hardening
-- Covers Fix Items #4, #7, and optional duplicate-phone check for Item #6.
-- IMPORTANT: Review carefully and run manually in Supabase SQL Editor.
-- ============================================================================

-- 1) Minimize public.lookup_guest_profile return fields (NO address, birth_date, last_order_items, or phone echo)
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
    AND length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 8
    AND regexp_replace(c.phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_guest_profile(uuid, text) TO anon, authenticated;

-- 2) Revoke direct anon INSERT / UPDATE / DELETE on sensitive operational tables.
-- Guests submit orders & service calls exclusively via validated SECURITY DEFINER RPCs:
--   - public.guest_submit_order(...)
--   - public.guest_create_service_call(...)
--   - public.upsert_guest_customer(...)
-- thermal_print_jobs is strictly authenticated + service_role only.
DO $$
DECLARE
  v_table text;
  v_revoke_tables text[] := ARRAY[
    'orders',
    'order_items',
    'whatsapp_messages',
    'thermal_print_jobs',
    'service_calls',
    'customers',
    'table_sessions'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_revoke_tables LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM anon;', v_table);
    END IF;
  END LOOP;

  -- Also keep thermal_print_jobs completely closed to anon reads
  IF to_regclass('public.thermal_print_jobs') IS NOT NULL THEN
    REVOKE SELECT ON public.thermal_print_jobs FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.thermal_print_jobs TO authenticated;
  END IF;
END;
$$;

-- 3) Item #6 pre-check for duplicate owner phone numbers (run SELECT first before enforcing UNIQUE):
-- SELECT regexp_replace(owner_phone, '\D', '', 'g') AS digits, COUNT(*)
-- FROM public.restaurants
-- WHERE coalesce(owner_phone, '') <> ''
-- GROUP BY 1
-- HAVING COUNT(*) > 1;
--
-- Only after confirming zero duplicates above, uncomment to prevent duplicate phone registration:
-- CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurants_owner_phone_digits
--   ON public.restaurants (regexp_replace(owner_phone, '\D', '', 'g'))
--   WHERE length(regexp_replace(coalesce(owner_phone, ''), '\D', '', 'g')) >= 8;
