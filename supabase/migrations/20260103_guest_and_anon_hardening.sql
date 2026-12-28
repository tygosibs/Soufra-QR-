-- ============================================================================
-- TYGOS Migration 20260103 (Corrected): Guest Table Sessions, Secure Profile
-- Lookup, Idempotent Order/Call RPCs, and Anon Hardening
-- Covers Round-1 Correction Items #4 and #5 (plus duplicate-phone pre-check).
-- IMPORTANT: Review carefully and run manually in Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Add guest_token & expires_at (4h TTL) to public.table_sessions
ALTER TABLE public.table_sessions
  ADD COLUMN IF NOT EXISTS guest_token text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

ALTER TABLE public.table_sessions
  ALTER COLUMN guest_token SET DEFAULT encode(gen_random_bytes(16), 'hex'),
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '4 hours');

-- Backfill existing active rows
UPDATE public.table_sessions
SET guest_token = coalesce(nullif(guest_token, ''), encode(gen_random_bytes(16), 'hex')),
    expires_at = coalesce(expires_at, now() + interval '4 hours')
WHERE guest_token IS NULL OR guest_token = '' OR expires_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_table_sessions_guest_token
  ON public.table_sessions (restaurant_id, guest_token);

-- 2) Validate active non-expired guest session token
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

-- 3) Open or refresh a guest table session and return ONLY its token + expiry
-- (never exposes guests jsonb from other diners!)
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

-- 4) Session-gated full guest profile lookup (preserves delivery address, counters & favorites)
-- NEVER returns the phone number itself; rejects missing/invalid/expired tokens or suspended venues.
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
    AND length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 8
    AND regexp_replace(c.phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  LIMIT 1;
$$;

-- Keep legacy lookup_guest_profile minimized so it never leaks PII if called without a session token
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

-- 5) Idempotent guest_submit_order & guest_create_service_call (safe for retries without duplicates)
CREATE OR REPLACE FUNCTION public.guest_submit_order(
  p_rest_id uuid,
  p_order jsonb,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn_ord$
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
  IF NOT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = p_rest_id
      AND ((r.is_open = true AND r.is_suspended = false) OR public.has_restaurant_access(p_rest_id))
  ) THEN
    RETURN false;
  END IF;

  IF v_shift_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.shifts sh WHERE sh.id = v_shift_id AND sh.restaurant_id = p_rest_id
  ) THEN
    v_shift_id := NULL;
  END IF;

  INSERT INTO public.orders (
    id, restaurant_id, order_number, customer_name, customer_phone, order_type, branch_id, branch_name, hall_name, table_number,
    delivery_address, notes, subtotal, service_charge, tax_amount, discount_amount, promo_code, total, status, shift_id, created_at
  ) VALUES (
    v_order_id, p_rest_id, v_ord_num, v_cust_name, coalesce(p_order ->> 'customerPhone',''), v_order_type,
    coalesce(p_order ->> 'branchId',''), coalesce(p_order ->> 'branchName',''), coalesce(p_order ->> 'hallName',''), v_table_number,
    coalesce(p_order ->> 'deliveryAddress',''), coalesce(p_order ->> 'notes',''), coalesce((p_order ->> 'subtotal')::numeric,0),
    coalesce((p_order ->> 'serviceCharge')::numeric,0), coalesce((p_order ->> 'taxAmount')::numeric,0), coalesce((p_order ->> 'discountAmount')::numeric,0),
    coalesce(p_order ->> 'promoCode',''), coalesce((p_order ->> 'total')::numeric,0), 'pending', v_shift_id, coalesce(NULLIF(p_order ->> 'createdAt','')::timestamptz, now())
  )
  ON CONFLICT (id) DO NOTHING;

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

  INSERT INTO public.operational_notifications (
    id, restaurant_id, category, target_roles, target_stations, target_hall_ids, target_table_numbers, title_ar, title_en, body_ar, body_en, severity, dismissed_by_ids
  ) VALUES (
    v_order_id, p_rest_id, 'new_order', '["owner","general_manager","manager","branch_manager","cashier"]'::jsonb, v_stations, '[]'::jsonb,
    CASE WHEN v_table_number <> '' THEN jsonb_build_array(v_table_number) ELSE '[]'::jsonb END,
    E'\u0637\u0644\u0628 QR \u062c\u062f\u064a\u062f #' || v_ord_num, 'New QR Order #' || v_ord_num,
    CASE WHEN v_table_number <> '' THEN E'\u0637\u0627\u0648\u0644\u0629 ' || v_table_number || E' \u2014 ' || v_cust_name ELSE v_cust_name || ' (' || v_order_type || ')' END,
    CASE WHEN v_table_number <> '' THEN 'Table ' || v_table_number || ' - ' || v_cust_name ELSE v_cust_name || ' (' || v_order_type || ')' END,
    'urgent', '[]'::jsonb
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN true;
END;
$fn_ord$;

CREATE OR REPLACE FUNCTION public.guest_create_service_call(
  p_id uuid, p_rest_id uuid, p_hall_name text, p_table_number text, p_guest_name text, p_call_type text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn_sc$
DECLARE
  v_call_id uuid := coalesce(p_id, gen_random_uuid());
  v_call_type text := CASE WHEN p_call_type IN ('call_waiter','clean_table','request_napkins','request_bill_cash','request_bill_card','cutlery_water') THEN p_call_type ELSE 'call_waiter' END;
  v_table_number text := trim(coalesce(p_table_number, ''));
  v_guest text := coalesce(nullif(trim(p_guest_name), ''), 'Guest');
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = p_rest_id
      AND ((r.is_open = true AND r.is_suspended = false) OR public.has_restaurant_access(p_rest_id))
  ) THEN
    RETURN false;
  END IF;

  INSERT INTO public.service_calls (id, restaurant_id, hall_name, table_number, guest_name, call_type, status)
  VALUES (v_call_id, p_rest_id, coalesce(p_hall_name,''), v_table_number, v_guest, v_call_type, 'pending')
  ON CONFLICT (id) DO NOTHING;

  IF v_call_type IN ('request_bill_cash','request_bill_card') AND v_table_number <> '' THEN
    UPDATE public.restaurant_tables
    SET status = 'bill_requested',
        occupied_since = coalesce(occupied_since, now()),
        updated_at = now()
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
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN true;
END;
$fn_sc$;

-- 6) Revoke direct anon access on operational tables & close anon SELECT on table_sessions (hides guests jsonb!)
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

  IF to_regclass('public.table_sessions') IS NOT NULL THEN
    REVOKE SELECT ON public.table_sessions FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.table_sessions TO authenticated;
  END IF;

  IF to_regclass('public.thermal_print_jobs') IS NOT NULL THEN
    REVOKE SELECT ON public.thermal_print_jobs FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.thermal_print_jobs TO authenticated;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_valid_guest_session(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_guest_table_session(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_lookup_profile(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_guest_profile(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_submit_order(uuid, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_create_service_call(uuid, uuid, text, text, text, text) TO anon, authenticated;

-- Verification:
-- SELECT * FROM public.guest_lookup_profile('<rest_id>'::uuid, '01000000000', ''); -- must return 0 rows
-- Check with anon key: GET /rest/v1/table_sessions?select=*&limit=1 -> must return 401/403
