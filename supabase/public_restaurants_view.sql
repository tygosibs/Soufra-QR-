-- Optional Security Hardening Script (do NOT remove public SELECT on restaurants
-- until AppContext public menu queries are switched to read from public_restaurants_view).
-- Zero impact on Authentication, Sign-Up, or Google OAuth.

CREATE OR REPLACE VIEW public.public_restaurants_view AS
SELECT
  id,
  slug,
  facility_type,
  facility_prefix,
  facility_code,
  name_ar,
  name_en,
  description_ar,
  description_en,
  logo_url,
  cover_url,
  active_theme,
  currency,
  whatsapp_number,
  is_suspended,
  created_at
FROM public.restaurants
WHERE is_suspended = false;

GRANT SELECT ON public.public_restaurants_view TO anon, authenticated;

-- Note: Keep owner_name, owner_phone, owner_email strictly accessible inside
-- public.restaurants to the Owner (owner_id = auth.uid()) and Super Admin (tygosibs@gmail.com).
-- Only enable the two lines below AFTER updating the 3 public menu queries in src/contexts/AppContext.tsx:
--
-- DROP POLICY IF EXISTS "tygos_restaurants_select" ON public.restaurants;
-- CREATE POLICY "tygos_restaurants_select" ON public.restaurants
--   FOR SELECT USING (owner_id = auth.uid() OR public.tygos_is_super_admin());
