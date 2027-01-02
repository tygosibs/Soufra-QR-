-- ============================================================================
-- TYGOS Migration 20260105: Hierarchical Platform Admin System
-- Idempotent & safe for repeated execution in Supabase SQL Editor.
--
-- Hierarchy:
--   1) primary_super_admin (rank 100, is_protected = true)
--      -> tygosibs@gmail.com
--      -> Immutable: CANNOT be deleted, demoted, suspended, or stripped of rights.
--      -> Can appoint, promote, demote, edit permissions, or remove ANY role below.
--   2) super_admin (rank 90, delegated super admin)
--      -> Seeded with cruch.ropes@gmail.com (FULL platform permissions).
--      -> Can only be appointed, edited, demoted, or removed by primary_super_admin.
--      -> Can manage lower tiers (supervisor & admin), NEVER primary or peer super_admin.
--   3) supervisor (rank 60)
--      -> Custom permissions per section/function.
--   4) admin (rank 40)
--      -> Custom permissions per section/function.
-- ============================================================================

-- 1) Table: public.platform_admins
CREATE TABLE IF NOT EXISTS public.platform_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(trim(email)) AND position('@' IN email) > 1),
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL CHECK (role IN ('primary_super_admin', 'super_admin', 'supervisor', 'admin')),
  is_protected boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text NOT NULL DEFAULT '',
  appointed_by_email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_admins_role_active
  ON public.platform_admins (role, is_active);

-- 2) Role Rank Helper
CREATE OR REPLACE FUNCTION public.platform_admin_role_rank(p_role text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE lower(coalesce(p_role, ''))
    WHEN 'primary_super_admin' THEN 100
    WHEN 'super_admin'         THEN 90
    WHEN 'supervisor'          THEN 60
    WHEN 'admin'               THEN 40
    ELSE 0
  END;
$$;

-- 3) Full Permissions JSON Builder
CREATE OR REPLACE FUNCTION public.platform_admin_full_permissions()
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'home', true,
    'restaurants', true,
    'turnkey_onboarding', true,
    'platform_analytics', true,
    'tygos_cms', true,
    'landing_studio', true,
    'theme_studio', true,
    'cms_branding', true,
    'cms_navigation', true,
    'governance', true,
    'sql_and_links', true,
    'sanfor_brain', true,
    'platform_team', true,
    'can_manage_venues', true,
    'can_manage_billing', true,
    'can_unlock_orders', true
  );
$$;

-- 4) Guard Trigger: Protects primary_super_admin accounts unconditionally
CREATE OR REPLACE FUNCTION public.tygos_guard_platform_admins()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_protected = true OR OLD.role = 'primary_super_admin' THEN
      RAISE EXCEPTION 'Protected primary super admin (%) cannot be removed.', OLD.email
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  -- Normalize email
  NEW.email := lower(trim(NEW.email));
  NEW.updated_at := now();

  -- Enforce immutable primary_super_admin state
  IF TG_OP = 'UPDATE' AND (OLD.is_protected = true OR OLD.role = 'primary_super_admin') THEN
    IF NEW.email <> OLD.email THEN
      RAISE EXCEPTION 'Cannot change email of protected primary super admin (%).', OLD.email
        USING ERRCODE = '42501';
    END IF;
    IF NEW.role <> 'primary_super_admin' THEN
      RAISE EXCEPTION 'Cannot demote protected primary super admin (%).', OLD.email
        USING ERRCODE = '42501';
    END IF;
    IF NEW.is_active = false THEN
      RAISE EXCEPTION 'Cannot deactivate protected primary super admin (%).', OLD.email
        USING ERRCODE = '42501';
    END IF;
    NEW.is_protected := true;
    NEW.permissions := public.platform_admin_full_permissions();
    RETURN NEW;
  END IF;

  -- Force protection & full permissions for primary_super_admin
  IF NEW.role = 'primary_super_admin' THEN
    NEW.is_protected := true;
    NEW.is_active := true;
    NEW.permissions := public.platform_admin_full_permissions();
  ELSIF NEW.role = 'super_admin' THEN
    -- Delegated super admin always keeps full platform permissions
    NEW.is_protected := false;
    NEW.permissions := public.platform_admin_full_permissions();
  ELSE
    NEW.is_protected := false;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_platform_admins ON public.platform_admins;
CREATE TRIGGER trg_guard_platform_admins
  BEFORE INSERT OR UPDATE OR DELETE ON public.platform_admins
  FOR EACH ROW
  EXECUTE FUNCTION public.tygos_guard_platform_admins();

-- 5) Auth & Hierarchy Helper Functions
CREATE OR REPLACE FUNCTION public.is_primary_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'tygosibs@gmail.com'
    OR EXISTS (
      SELECT 1
      FROM public.platform_admins pa
      WHERE pa.email = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND pa.role = 'primary_super_admin'
        AND pa.is_active = true
    );
$$;

-- Backward-compatible: grants FULL super admin DB access to both primary & active delegated super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_primary_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.platform_admins pa
      WHERE pa.email = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND pa.role = 'super_admin'
        AND pa.is_active = true
    );
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_primary_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.platform_admins pa
      WHERE pa.email = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND pa.is_active = true
    );
$$;

CREATE OR REPLACE FUNCTION public.platform_admin_has_permission(p_perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.platform_admins pa
      WHERE pa.email = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND pa.is_active = true
        AND coalesce((pa.permissions ->> p_perm)::boolean, false) = true
    );
$$;

-- 6) Seed Primary Super Admin + Delegated Super Admin (cruch.ropes@gmail.com)
INSERT INTO public.platform_admins (
  email, full_name, role, is_protected, is_active, permissions, notes, appointed_by_email
) VALUES
  (
    'tygosibs@gmail.com',
    'Primary Super Admin',
    'primary_super_admin',
    true,
    true,
    public.platform_admin_full_permissions(),
    'Founding primary super admin — protected from removal or demotion.',
    'system'
  ),
  (
    'cruch.ropes@gmail.com',
    'Delegated Super Admin',
    'super_admin',
    false,
    true,
    public.platform_admin_full_permissions(),
    'Full-access super admin operating under the primary super admin.',
    'tygosibs@gmail.com'
  )
ON CONFLICT (email) DO UPDATE SET
  role = CASE
    WHEN public.platform_admins.is_protected = true OR public.platform_admins.role = 'primary_super_admin'
      THEN 'primary_super_admin'
    ELSE EXCLUDED.role
  END,
  is_protected = CASE
    WHEN public.platform_admins.is_protected = true OR public.platform_admins.role = 'primary_super_admin'
      THEN true
    ELSE EXCLUDED.is_protected
  END,
  is_active = CASE
    WHEN public.platform_admins.is_protected = true OR public.platform_admins.role = 'primary_super_admin'
      THEN true
    ELSE public.platform_admins.is_active
  END,
  permissions = CASE
    WHEN EXCLUDED.role IN ('primary_super_admin', 'super_admin')
      THEN public.platform_admin_full_permissions()
    ELSE public.platform_admins.permissions
  END,
  updated_at = now();

-- 7) Row Level Security on public.platform_admins
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_admins FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_admins TO authenticated;

DROP POLICY IF EXISTS "platform_admins_select" ON public.platform_admins;
CREATE POLICY "platform_admins_select"
  ON public.platform_admins
  FOR SELECT
  TO authenticated
  USING (
    email = lower(coalesce(auth.jwt() ->> 'email', ''))
    OR public.is_super_admin()
    OR public.platform_admin_has_permission('platform_team')
  );

DROP POLICY IF EXISTS "platform_admins_primary_write" ON public.platform_admins;
CREATE POLICY "platform_admins_primary_write"
  ON public.platform_admins
  FOR ALL
  TO authenticated
  USING (public.is_primary_super_admin())
  WITH CHECK (public.is_primary_super_admin());

-- 8) RPCs for Safe Hierarchy Management (Strictly Server-Enforced)
CREATE OR REPLACE FUNCTION public.get_my_platform_admin_profile()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN lower(coalesce(auth.jwt() ->> 'email', '')) = '' THEN NULL
    ELSE (
      SELECT jsonb_build_object(
        'id', pa.id,
        'email', pa.email,
        'fullName', pa.full_name,
        'role', pa.role,
        'isProtected', pa.is_protected,
        'isActive', pa.is_active,
        'permissions', pa.permissions,
        'notes', pa.notes,
        'appointedByEmail', pa.appointed_by_email,
        'createdAt', pa.created_at,
        'updatedAt', pa.updated_at
      )
      FROM public.platform_admins pa
      WHERE pa.email = lower(coalesce(auth.jwt() ->> 'email', ''))
        AND pa.is_active = true
      LIMIT 1
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.list_platform_admins()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_super_admin() OR public.platform_admin_has_permission('platform_team')) THEN
    RAISE EXCEPTION 'Unauthorized: platform admin team access required.'
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', pa.id,
        'email', pa.email,
        'fullName', pa.full_name,
        'role', pa.role,
        'isProtected', pa.is_protected,
        'isActive', pa.is_active,
        'permissions', pa.permissions,
        'notes', pa.notes,
        'appointedByEmail', pa.appointed_by_email,
        'createdAt', pa.created_at,
        'updatedAt', pa.updated_at
      )
      ORDER BY public.platform_admin_role_rank(pa.role) DESC, pa.created_at ASC
    )
    FROM public.platform_admins pa
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_platform_admin(
  p_email text,
  p_full_name text DEFAULT '',
  p_role text DEFAULT 'admin',
  p_permissions jsonb DEFAULT '{}'::jsonb,
  p_is_active boolean DEFAULT true,
  p_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_is_primary boolean := public.is_primary_super_admin();
  v_is_super boolean := public.is_super_admin();
  v_email text := lower(trim(coalesce(p_email, '')));
  v_role text := lower(trim(coalesce(p_role, 'admin')));
  v_existing public.platform_admins%ROWTYPE;
  v_saved public.platform_admins%ROWTYPE;
  v_perms jsonb;
BEGIN
  IF v_caller_email = '' THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT (v_is_primary OR (v_is_super AND public.platform_admin_has_permission('platform_team'))) THEN
    RAISE EXCEPTION 'Unauthorized: only super admins can manage platform team roles.'
      USING ERRCODE = '42501';
  END IF;

  IF v_email = '' OR position('@' IN v_email) <= 1 THEN
    RAISE EXCEPTION 'A valid email address is required.' USING ERRCODE = '22023';
  END IF;

  IF v_role NOT IN ('super_admin', 'supervisor', 'admin') THEN
    RAISE EXCEPTION 'Invalid role. Allowed values: super_admin, supervisor, admin.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_existing FROM public.platform_admins WHERE email = v_email;

  -- Nobody can modify or demote a primary_super_admin
  IF FOUND AND (v_existing.is_protected = true OR v_existing.role = 'primary_super_admin') THEN
    RAISE EXCEPTION 'Primary super admin accounts are permanently protected.'
      USING ERRCODE = '42501';
  END IF;

  -- Only primary_super_admin can appoint, promote to, or modify a super_admin
  IF NOT v_is_primary THEN
    IF v_role = 'super_admin' THEN
      RAISE EXCEPTION 'Only the primary super admin can appoint or promote a super admin.'
        USING ERRCODE = '42501';
    END IF;
    IF FOUND AND v_existing.role = 'super_admin' THEN
      RAISE EXCEPTION 'Only the primary super admin can edit or demote a super admin.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  v_perms := CASE
    WHEN v_role = 'super_admin' THEN public.platform_admin_full_permissions()
    WHEN jsonb_typeof(p_permissions) = 'object' THEN p_permissions
    ELSE '{}'::jsonb
  END;

  INSERT INTO public.platform_admins (
    email, full_name, role, is_protected, is_active, permissions, notes, appointed_by_email
  ) VALUES (
    v_email,
    trim(coalesce(p_full_name, '')),
    v_role,
    false,
    coalesce(p_is_active, true),
    v_perms,
    left(trim(coalesce(p_notes, '')), 500),
    v_caller_email
  )
  ON CONFLICT (email) DO UPDATE SET
    full_name = CASE WHEN trim(coalesce(p_full_name, '')) <> '' THEN trim(p_full_name) ELSE public.platform_admins.full_name END,
    role = v_role,
    is_active = coalesce(p_is_active, true),
    permissions = v_perms,
    notes = left(trim(coalesce(p_notes, '')), 500),
    updated_at = now()
  RETURNING * INTO v_saved;

  RETURN jsonb_build_object(
    'id', v_saved.id,
    'email', v_saved.email,
    'fullName', v_saved.full_name,
    'role', v_saved.role,
    'isProtected', v_saved.is_protected,
    'isActive', v_saved.is_active,
    'permissions', v_saved.permissions,
    'notes', v_saved.notes,
    'appointedByEmail', v_saved.appointed_by_email,
    'createdAt', v_saved.created_at,
    'updatedAt', v_saved.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_platform_admin(p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_is_primary boolean := public.is_primary_super_admin();
  v_is_super boolean := public.is_super_admin();
  v_email text := lower(trim(coalesce(p_email, '')));
  v_target public.platform_admins%ROWTYPE;
BEGIN
  IF v_caller_email = '' THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT (v_is_primary OR (v_is_super AND public.platform_admin_has_permission('platform_team'))) THEN
    RAISE EXCEPTION 'Unauthorized: only super admins can remove platform admins.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_target FROM public.platform_admins WHERE email = v_email;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_target.is_protected = true OR v_target.role = 'primary_super_admin' THEN
    RAISE EXCEPTION 'Primary super admin accounts cannot be removed.'
      USING ERRCODE = '42501';
  END IF;

  IF v_target.role = 'super_admin' AND NOT v_is_primary THEN
    RAISE EXCEPTION 'Only the primary super admin can remove a delegated super admin.'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.platform_admins WHERE id = v_target.id;
  RETURN true;
END;
$$;

-- 9) Grants (Authenticated only — never anon!)
REVOKE ALL ON FUNCTION public.is_primary_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.platform_admin_has_permission(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_platform_admin_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_platform_admins() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.upsert_platform_admin(text, text, text, jsonb, boolean, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_platform_admin(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_primary_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.platform_admin_has_permission(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_platform_admin_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_platform_admins() TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_platform_admin(text, text, text, jsonb, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_platform_admin(text) TO authenticated;

-- 10) Verification Query
SELECT email, role, is_protected, is_active, appointed_by_email
FROM public.platform_admins
ORDER BY public.platform_admin_role_rank(role) DESC, created_at ASC;
