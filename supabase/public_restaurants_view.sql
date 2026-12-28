-- ============================================================================
-- TYGOS Public Menu View (Fixed to match real public.restaurants columns)
-- Covers Fix Item #5.
-- Zero impact on Authentication, Sign-Up, or Google OAuth.
-- Real helper used: public.is_super_admin() (from supabase_schema.sql:20).
-- Excludes owner_id, owner_name, owner_phone, owner_email, owner_birth_date,
-- treasury_state, and internal super-admin metadata from public reads.
-- ============================================================================

CREATE OR REPLACE VIEW public.public_restaurants_view AS
SELECT
  id,
  slug,
  facility_type,
  facility_prefix,
  facility_serial,
  facility_code,
  name,
  name_en,
  tagline,
  tagline_en,
  whatsapp_number,
  subscribed_units,
  logo_url,
  active_theme,
  primary_color,
  color_mode,
  theme_colors,
  menu_columns,
  currency,
  tax_rate,
  service_charge,
  delivery_fee,
  is_open,
  is_suspended,
  branches,
  loyalty_config,
  operations_config,
  whatsapp_config,
  created_at
FROM public.restaurants
WHERE is_suspended = false;

GRANT SELECT ON public.public_restaurants_view TO anon, authenticated;

-- IMPORTANT:
-- Do NOT drop "restaurants_public_read" until:
--   1) This view has been created on live Supabase and tested with SELECT * FROM public.public_restaurants_view LIMIT 1;
--   2) The 3 public menu queries in src/contexts/AppContext.tsx (around lines 6752, 6769, 7000)
--      and worker.ts (/rest/v1/restaurants) are verified against public_restaurants_view.
--
-- Then uncomment the two lines below in Supabase SQL Editor:
--
-- DROP POLICY IF EXISTS "restaurants_public_read" ON public.restaurants;
-- CREATE POLICY "restaurants_private_read" ON public.restaurants
--   FOR SELECT USING (public.has_restaurant_access(id) OR public.is_super_admin());
