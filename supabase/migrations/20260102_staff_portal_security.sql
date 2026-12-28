-- ============================================================================
-- TYGOS Migration 20260102: Staff Portal Password Hashing, Rate Limiting & Sessions
-- Covers Fix Items #2 and #3.
-- IMPORTANT: Review carefully and run manually in Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Add bcrypt hash column and remove insecure '123456' default on portal_password
ALTER TABLE public.staff_members
  ADD COLUMN IF NOT EXISTS portal_password_hash text;

ALTER TABLE public.staff_members
  ALTER COLUMN portal_password DROP DEFAULT;

-- One-time backfill of any existing plaintext portal_password into bcrypt hash
UPDATE public.staff_members
SET portal_password_hash = crypt(portal_password, gen_salt('bf', 10)),
    portal_password = ''
WHERE coalesce(portal_password, '') <> ''
  AND coalesce(portal_password_hash, '') = '';

-- 2) Failed login attempt tracking (progressive lockout against brute force)
CREATE TABLE IF NOT EXISTS public.staff_portal_attempts (
  attempt_key text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_portal_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_portal_attempts FROM anon, authenticated;

-- 3) Short-lived Staff Portal session tokens (8h TTL)
CREATE TABLE IF NOT EXISTS public.staff_portal_sessions (
  token text PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '8 hours')
);

CREATE INDEX IF NOT EXISTS idx_staff_portal_sessions_staff
  ON public.staff_portal_sessions (staff_id, restaurant_id);

ALTER TABLE public.staff_portal_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_portal_sessions FROM anon, authenticated;

-- 4) Helper: verify active staff session token (or authenticated owner/super_admin)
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

-- 5) Hardened verify_staff_portal_credentials with bcrypt + rate limiting + 8h session token
-- Note: drops old 3-arg signature only to replace it cleanly with the same input parameters
-- plus the new portal_token output column.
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
  v_lock_interval interval;
BEGIN
  -- Prune expired sessions opportunistically
  DELETE FROM public.staff_portal_sessions WHERE expires_at <= now();

  -- Check rate-limit lock
  SELECT * INTO v_attempt FROM public.staff_portal_attempts WHERE attempt_key = v_attempt_key;
  IF FOUND AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > now() THEN
    RETURN; -- Unified empty response (does not reveal whether username exists)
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
      -- One-time lazy upgrade for legacy plaintext row (never falls back to '123456')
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

  -- Successful login: reset failure counter & issue 8h session token
  DELETE FROM public.staff_portal_attempts WHERE attempt_key = v_attempt_key;

  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.staff_portal_sessions (token, staff_id, restaurant_id, expires_at)
  VALUES (v_token, v_staff.id, v_staff.restaurant_id, now() + interval '8 hours');

  UPDATE public.staff_members SET last_login_at = now() WHERE id = v_staff.id;

  RETURN QUERY
  SELECT
    v_staff.id,
    v_staff.restaurant_id,
    v_staff.name,
    v_staff.username,
    v_staff.email,
    v_staff.phone,
    v_staff.role,
    v_staff.job_title_name,
    v_staff.allowed_stations,
    v_staff.allowed_screens,
    v_staff.effective_permissions,
    v_staff.hall_id,
    coalesce(v_staff.branch_id, ''),
    coalesce(v_staff.branch_name, ''),
    v_staff.must_change_password,
    v_staff.is_active,
    v_staff.suspended_type,
    v_token;
END;
$$;

-- 6) Hardened update_staff_portal_password (min 6 chars, bcrypt hash, clears plaintext)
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

  -- Invalidate old portal sessions so staff re-authenticates cleanly with the new password
  DELETE FROM public.staff_portal_sessions WHERE staff_id = p_staff_id;

  RETURN true;
END;
$$;

-- 7) Token-gated staff_load_workspace (3-arg overload)
CREATE OR REPLACE FUNCTION public.staff_load_workspace_secure(
  p_rest_id uuid,
  p_staff_id uuid,
  p_portal_token text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_valid_staff_portal_session(p_rest_id, p_staff_id, p_portal_token) THEN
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

-- 8) Bind Supabase Anonymous Auth UID to staff_members after portal login
-- Allows all existing RLS policies using auth.uid() / staff_has_permission()
-- to work seamlessly for Staff Portal sessions without relaxing RLS.
CREATE OR REPLACE FUNCTION public.bind_staff_portal_auth_user(
  p_rest_id uuid,
  p_staff_id uuid,
  p_portal_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_current_uid uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.staff_portal_sessions ps
    JOIN public.staff_members s ON s.id = ps.staff_id
    WHERE ps.token = p_portal_token
      AND ps.staff_id = p_staff_id
      AND ps.restaurant_id = p_rest_id
      AND ps.expires_at > now()
      AND s.is_active = true
      AND (
        s.suspended_type = ''
        OR (s.suspended_type = 'timed' AND s.suspended_until IS NOT NULL AND s.suspended_until <= now())
      )
  ) THEN
    RETURN false;
  END IF;

  SELECT user_id INTO v_current_uid
  FROM public.staff_members
  WHERE id = p_staff_id AND restaurant_id = p_rest_id;

  -- Safe binding: allow binding when unlinked, or refreshing when the previous UID was anonymous
  -- (never overwrite an owner/permanent Auth user link unless it already matches v_uid).
  IF v_current_uid IS NULL OR v_current_uid = v_uid THEN
    UPDATE public.staff_members
    SET user_id = v_uid,
        last_login_at = now()
    WHERE id = p_staff_id AND restaurant_id = p_rest_id;
    RETURN true;
  END IF;

  -- Allow re-binding when the previously linked auth.users row is anonymous (staff switching device)
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v_current_uid AND coalesce(u.is_anonymous, false) = true) THEN
    UPDATE public.staff_members
    SET user_id = v_uid,
        last_login_at = now()
    WHERE id = p_staff_id AND restaurant_id = p_rest_id;
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- 9) Secure staff creation with server-side bcrypt hashing (no plaintext portal_password writes from client)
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
    -- Server-generated strong random 10-char temporary password (returned once)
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

GRANT EXECUTE ON FUNCTION public.verify_staff_portal_credentials(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_staff_portal_password(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_staff_portal_session(uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_load_workspace_secure(uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bind_staff_portal_auth_user(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_staff_member_secure(uuid, uuid, text, text, text, text, text, text, text[], text[], jsonb, text, text, text, text, boolean, boolean, text) TO authenticated;

-- 10) ROLLOUT STEP (Uncomment AFTER deploying updated frontend that calls staff_load_workspace_secure):
-- REVOKE EXECUTE ON FUNCTION public.staff_load_workspace(uuid, uuid) FROM anon;
-- REVOKE EXECUTE ON FUNCTION public.is_verified_portal_staff(uuid, uuid) FROM anon;

