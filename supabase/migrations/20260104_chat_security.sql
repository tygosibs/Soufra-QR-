-- ============================================================================
-- TYGOS Migration 20260104: Secure Team Chat RPCs (p_portal_token verified)
-- Covers Round-1 Correction Item #6.
-- IMPORTANT: Run AFTER 20260102_staff_portal_security.sql.
-- Legacy chat_* functions remain temporarily untouched until the updated
-- frontend is deployed; uncomment Section 5 in Round 2 after verifying.
-- ============================================================================

-- 1) Secure workspace loader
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

-- 2) Secure thread open/create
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

-- 3) Secure send message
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

-- 4) Secure react message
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

GRANT EXECUTE ON FUNCTION public.chat_load_branch_workspace_secure(uuid, uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_open_or_create_thread_secure(uuid, uuid, text, text, text, text, jsonb, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_send_message_secure(uuid, uuid, uuid, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_react_message_secure(uuid, uuid, uuid, text, text) TO anon, authenticated;

-- Note: Keep internal legacy helpers callable only by owner/definer once the frontend is deployed.
-- 5) ROUND 2 ROLLOUT (Run manually ONLY AFTER deploying updated frontend using chat_*_secure):
-- REVOKE EXECUTE ON FUNCTION public.chat_load_branch_workspace(uuid, uuid, text) FROM anon, authenticated;
-- REVOKE EXECUTE ON FUNCTION public.chat_open_or_create_thread(uuid, uuid, text, text, text, text, jsonb) FROM anon, authenticated;
-- REVOKE EXECUTE ON FUNCTION public.chat_send_message(uuid, uuid, uuid, text, text, text) FROM anon, authenticated;
-- REVOKE EXECUTE ON FUNCTION public.chat_react_message(uuid, uuid, uuid, text) FROM anon, authenticated;
--
-- Note: Do NOT DROP the legacy functions while the *_secure wrappers delegate to them!
-- If you want to DROP them completely, inline their bodies into *_secure first,
-- or keep them REVOKEd from anon/authenticated/PUBLIC (SECURITY DEFINER wrappers can still invoke them).
