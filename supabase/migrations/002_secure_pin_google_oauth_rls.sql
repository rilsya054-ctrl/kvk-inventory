-- ============================================================================
-- 002_secure_pin_google_oauth_rls.sql
-- Hardened migration:
-- - pgcrypto PIN hashing & server-side verification
-- - Rate limiting & temporary lockout on failed PIN attempts
-- - Server-generated account IDs & strict input validation
-- - Secure Master Passcode storage & rotation function
-- - Verified Google OAuth linking & dual-auth session resolution
-- - Least-privilege RLS & grants on all 7 tables
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Non-exposed private schema for secrets, sessions, and rate limits
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

-- 1a. Master Passcode secret table (never exposed to Data API)
CREATE TABLE IF NOT EXISTS private.app_secrets (
  key text PRIMARY KEY,
  value_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Initial seed only if not yet set; rotate before production using private.set_master_passcode()
INSERT INTO private.app_secrets (key, value_hash)
VALUES ('master_passcode', extensions.crypt('KV123', extensions.gen_salt('bf')))
ON CONFLICT (key) DO NOTHING;

-- Admin-only helper (run in Supabase SQL Editor as postgres/service_role) to change Master Passcode
CREATE OR REPLACE FUNCTION private.set_master_passcode(p_new_passcode text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, extensions
AS $$
BEGIN
  IF p_new_passcode IS NULL OR length(trim(p_new_passcode)) < 8 THEN
    RAISE EXCEPTION 'Master passcode must be at least 8 characters.';
  END IF;

  INSERT INTO private.app_secrets (key, value_hash, updated_at)
  VALUES ('master_passcode', extensions.crypt(upper(trim(p_new_passcode)), extensions.gen_salt('bf')), now())
  ON CONFLICT (key) DO UPDATE
    SET value_hash = EXCLUDED.value_hash,
        updated_at = now();
END;
$$;

-- 1b. Active PIN session bindings (maps anonymous auth.uid() -> verified account)
CREATE TABLE IF NOT EXISTS private.pin_sessions (
  session_uid uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.kv_user_accounts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1c. Rate-limiting & temporary lockout table for PIN verification & Google linking
CREATE TABLE IF NOT EXISTS private.pin_rate_limits (
  scope_key text PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0,
  first_failed_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

-- 2. Non-destructive upgrade of kv_user_accounts (preserves all existing rows)
ALTER TABLE public.kv_user_accounts
  ALTER COLUMN id SET DEFAULT ('usr-' || encode(extensions.gen_random_bytes(8), 'hex')),
  ADD COLUMN IF NOT EXISTS pin_hash text,
  ADD COLUMN IF NOT EXISTS auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS email text UNIQUE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'kv_user_accounts' AND column_name = 'pin'
  ) THEN
    EXECUTE $sql$
      UPDATE public.kv_user_accounts
      SET pin_hash = extensions.crypt(pin, extensions.gen_salt('bf'))
      WHERE pin_hash IS NULL AND pin IS NOT NULL AND pin <> ''
    $sql$;

    EXECUTE 'ALTER TABLE public.kv_user_accounts DROP COLUMN IF EXISTS pin';
  END IF;
END $$;

ALTER TABLE public.kv_user_accounts
  DROP CONSTRAINT IF EXISTS kv_user_accounts_role_check,
  ADD CONSTRAINT kv_user_accounts_role_check
    CHECK (role IN ('Ketua Bengkel', 'PIC', 'Pensyarah'));

ALTER TABLE public.kv_user_accounts
  DROP CONSTRAINT IF EXISTS kv_user_accounts_workshop_check,
  ADD CONSTRAINT kv_user_accounts_workshop_check
    CHECK (workshop IN (
      'Perakaunan',
      'Teknologi Penyejukan dan Penyamanan Udara',
      'Teknologi Automotif',
      'Pengurusan Perniagaan'
    ));

-- 3. Private helper: validate role & workshop inputs
CREATE OR REPLACE FUNCTION private.validate_kv_role_workshop(p_role text, p_workshop text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_role IN ('Ketua Bengkel', 'PIC', 'Pensyarah')
     AND p_workshop IN (
       'Perakaunan',
       'Teknologi Penyejukan dan Penyamanan Udara',
       'Teknologi Automotif',
       'Pengurusan Perniagaan'
     );
$$;

-- 4. Private helper: rate-limit check & failure recording
CREATE OR REPLACE FUNCTION private.check_pin_rate_limit(p_name text, p_uid uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private
AS $$
DECLARE
  v_acct_key text := 'acct:' || lower(trim(p_name));
  v_uid_key  text := 'uid:' || p_uid::text;
  v_locked   timestamptz;
  v_mins     integer;
BEGIN
  SELECT greatest(
    (SELECT locked_until FROM private.pin_rate_limits WHERE scope_key = v_acct_key),
    (SELECT locked_until FROM private.pin_rate_limits WHERE scope_key = v_uid_key)
  ) INTO v_locked;

  IF v_locked IS NOT NULL AND v_locked > now() THEN
    v_mins := greatest(1, ceil(extract(epoch FROM (v_locked - now())) / 60.0)::integer);
    RETURN format('Terlalu banyak percubaan PIN gagal. Akaun dikunci sementara selama %s minit.', v_mins);
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.record_pin_failure(p_name text, p_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private
AS $$
DECLARE
  v_acct_key text := 'acct:' || lower(trim(p_name));
  v_uid_key  text := 'uid:' || p_uid::text;
  v_rec      private.pin_rate_limits%ROWTYPE;
BEGIN
  SELECT * INTO v_rec FROM private.pin_rate_limits WHERE scope_key = v_acct_key;
  IF NOT FOUND OR v_rec.first_failed_at < now() - interval '15 minutes' THEN
    INSERT INTO private.pin_rate_limits (scope_key, failed_count, first_failed_at, locked_until)
    VALUES (v_acct_key, 1, now(), NULL)
    ON CONFLICT (scope_key) DO UPDATE
      SET failed_count = 1, first_failed_at = now(), locked_until = NULL;
  ELSE
    UPDATE private.pin_rate_limits
    SET failed_count = failed_count + 1,
        locked_until = CASE WHEN failed_count + 1 >= 5 THEN now() + interval '15 minutes' ELSE NULL END
    WHERE scope_key = v_acct_key;
  END IF;

  SELECT * INTO v_rec FROM private.pin_rate_limits WHERE scope_key = v_uid_key;
  IF NOT FOUND OR v_rec.first_failed_at < now() - interval '15 minutes' THEN
    INSERT INTO private.pin_rate_limits (scope_key, failed_count, first_failed_at, locked_until)
    VALUES (v_uid_key, 1, now(), NULL)
    ON CONFLICT (scope_key) DO UPDATE
      SET failed_count = 1, first_failed_at = now(), locked_until = NULL;
  ELSE
    UPDATE private.pin_rate_limits
    SET failed_count = failed_count + 1,
        locked_until = CASE WHEN failed_count + 1 >= 10 THEN now() + interval '15 minutes' ELSE NULL END
    WHERE scope_key = v_uid_key;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.clear_pin_failures(p_name text, p_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private
AS $$
BEGIN
  DELETE FROM private.pin_rate_limits
  WHERE scope_key IN ('acct:' || lower(trim(p_name)), 'uid:' || p_uid::text);
END;
$$;

-- 5. Private helper: resolve current authenticated user's KV profile (Google OR PIN session)
CREATE OR REPLACE FUNCTION private.current_kv_profile()
RETURNS TABLE (account_id text, role text, workshop text, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT a.id, a.role, a.workshop, a.name
  FROM public.kv_user_accounts a
  WHERE auth.uid() IS NOT NULL AND a.auth_user_id = (SELECT auth.uid())
  UNION ALL
  SELECT a.id, a.role, a.workshop, a.name
  FROM private.pin_sessions s
  JOIN public.kv_user_accounts a ON a.id = s.account_id
  WHERE auth.uid() IS NOT NULL AND s.session_uid = (SELECT auth.uid())
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_user_workshop()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT workshop FROM private.current_kv_profile() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT role FROM private.current_kv_profile() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_account_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT account_id FROM private.current_kv_profile() LIMIT 1;
$$;

-- 6. Minimized login profile list (returns ONLY id, name, role, workshop, avatar_url)
CREATE OR REPLACE FUNCTION public.get_login_profiles()
RETURNS TABLE (
  id text,
  name text,
  role text,
  workshop text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, name, role, workshop, avatar_url
  FROM public.kv_user_accounts
  ORDER BY name ASC;
$$;

-- 7. Server-side PIN login with rate limiting & lockout
CREATE OR REPLACE FUNCTION public.verify_pin_login(p_name text, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lock_msg text;
  v_acc public.kv_user_accounts%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Sesi tidak sah. Sila muat semula halaman.');
  END IF;

  IF p_name IS NULL OR trim(p_name) = '' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Sila masukkan nama pengguna.');
  END IF;

  IF p_pin IS NULL OR p_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah tepat 4-digit nombor.');
  END IF;

  v_lock_msg := private.check_pin_rate_limit(p_name, v_uid);
  IF v_lock_msg IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'message', v_lock_msg);
  END IF;

  SELECT * INTO v_acc
  FROM public.kv_user_accounts
  WHERE lower(trim(name)) = lower(trim(p_name))
  LIMIT 1;

  IF NOT FOUND THEN
    PERFORM private.record_pin_failure(p_name, v_uid);
    RETURN jsonb_build_object('success', false, 'message', 'Nama pengguna atau PIN tidak sah.');
  END IF;

  IF v_acc.pin_hash IS NULL OR extensions.crypt(p_pin, v_acc.pin_hash) <> v_acc.pin_hash THEN
    PERFORM private.record_pin_failure(p_name, v_uid);
    RETURN jsonb_build_object('success', false, 'message', 'Nama pengguna atau PIN tidak sah.');
  END IF;

  PERFORM private.clear_pin_failures(p_name, v_uid);

  INSERT INTO private.pin_sessions (session_uid, account_id)
  VALUES (v_uid, v_acc.id)
  ON CONFLICT (session_uid) DO UPDATE SET account_id = EXCLUDED.account_id, created_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'account', jsonb_build_object(
      'id', v_acc.id,
      'name', v_acc.name,
      'role', v_acc.role,
      'workshop', v_acc.workshop,
      'registeredAt', v_acc.registered_at,
      'avatarUrl', v_acc.avatar_url
    )
  );
END;
$$;

-- 8. Server-side self-registration (server-generated ID, full input validation, Master Passcode check)
CREATE OR REPLACE FUNCTION public.register_kv_account(
  p_name text,
  p_role text,
  p_workshop text,
  p_pin text,
  p_master_passcode text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_trimmed text := trim(coalesce(p_name, ''));
  v_new_id text := 'usr-' || encode(extensions.gen_random_bytes(8), 'hex');
  v_reg_date text := to_char(now() AT TIME ZONE 'Asia/Kuala_Lumpur', 'DD/MM/YYYY');
  v_secret_hash text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Sesi tidak sah. Sila muat semula halaman.');
  END IF;
  IF length(v_trimmed) < 2 OR length(v_trimmed) > 100 THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama penuh mestilah antara 2 hingga 100 aksara.');
  END IF;
  IF NOT private.validate_kv_role_workshop(p_role, p_workshop) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Peranan atau bengkel yang dipilih tidak sah.');
  END IF;
  IF p_pin IS NULL OR p_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah tepat 4-digit nombor.');
  END IF;

  IF p_role IN ('Ketua Bengkel', 'PIC') THEN
    SELECT value_hash INTO v_secret_hash FROM private.app_secrets WHERE key = 'master_passcode';
    IF p_master_passcode IS NULL OR extensions.crypt(upper(trim(p_master_passcode)), v_secret_hash) <> v_secret_hash THEN
      RETURN jsonb_build_object('success', false, 'message', 'Kunci Pengesahan Bengkel tidak sah!');
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.kv_user_accounts WHERE lower(trim(name)) = lower(v_trimmed)) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama ini telah pun didaftarkan dalam sistem.');
  END IF;

  INSERT INTO public.kv_user_accounts (id, name, role, workshop, pin_hash, registered_at)
  VALUES (v_new_id, v_trimmed, p_role, p_workshop, extensions.crypt(p_pin, extensions.gen_salt('bf')), v_reg_date);

  INSERT INTO private.pin_sessions (session_uid, account_id)
  VALUES (v_uid, v_new_id)
  ON CONFLICT (session_uid) DO UPDATE SET account_id = EXCLUDED.account_id, created_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'account', jsonb_build_object(
      'id', v_new_id,
      'name', v_trimmed,
      'role', p_role,
      'workshop', p_workshop,
      'registeredAt', v_reg_date
    )
  );
END;
$$;

-- 9. Google OAuth: link verified Google account to existing PIN account (with rate limit)
CREATE OR REPLACE FUNCTION public.link_google_to_existing_account(p_name text, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_is_anon boolean;
  v_provider text;
  v_lock_msg text;
  v_acc public.kv_user_accounts%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Sila log masuk dengan Google terlebih dahulu.');
  END IF;

  SELECT email, email_confirmed_at, COALESCE(is_anonymous, false), raw_app_meta_data->>'provider'
  INTO v_email, v_confirmed, v_is_anon, v_provider
  FROM auth.users
  WHERE id = v_uid;

  IF v_is_anon OR v_email IS NULL OR v_confirmed IS NULL OR v_provider <> 'google' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Hanya akaun Google yang disahkan boleh dipautkan.');
  END IF;

  IF p_pin IS NULL OR p_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah tepat 4-digit nombor.');
  END IF;

  v_lock_msg := private.check_pin_rate_limit(p_name, v_uid);
  IF v_lock_msg IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'message', v_lock_msg);
  END IF;

  SELECT * INTO v_acc
  FROM public.kv_user_accounts
  WHERE lower(trim(name)) = lower(trim(p_name))
  LIMIT 1;

  IF NOT FOUND THEN
    PERFORM private.record_pin_failure(p_name, v_uid);
    RETURN jsonb_build_object('success', false, 'message', 'Nama pengguna atau PIN tidak sah.');
  END IF;

  IF v_acc.auth_user_id IS NOT NULL AND v_acc.auth_user_id <> v_uid THEN
    RETURN jsonb_build_object('success', false, 'message', 'Akaun ini sudah dipautkan kepada akaun Google lain.');
  END IF;

  IF v_acc.email IS NOT NULL AND lower(v_acc.email) <> lower(v_email) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Emel Google tidak sepadan dengan emel akaun ini.');
  END IF;

  IF v_acc.pin_hash IS NULL OR extensions.crypt(p_pin, v_acc.pin_hash) <> v_acc.pin_hash THEN
    PERFORM private.record_pin_failure(p_name, v_uid);
    RETURN jsonb_build_object('success', false, 'message', 'Nama pengguna atau PIN tidak sah.');
  END IF;

  PERFORM private.clear_pin_failures(p_name, v_uid);

  UPDATE public.kv_user_accounts
  SET auth_user_id = v_uid, email = lower(v_email)
  WHERE id = v_acc.id;

  RETURN jsonb_build_object(
    'success', true,
    'account', jsonb_build_object(
      'id', v_acc.id,
      'name', v_acc.name,
      'role', v_acc.role,
      'workshop', v_acc.workshop,
      'registeredAt', v_acc.registered_at,
      'avatarUrl', v_acc.avatar_url
    )
  );
END;
$$;

-- 10. Google OAuth: create new profile for verified Google user (server-generated ID)
CREATE OR REPLACE FUNCTION public.create_google_profile(
  p_name text,
  p_role text,
  p_workshop text,
  p_pin text DEFAULT NULL,
  p_master_passcode text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_is_anon boolean;
  v_provider text;
  v_trimmed text := trim(coalesce(p_name, ''));
  v_new_id text := 'usr-' || encode(extensions.gen_random_bytes(8), 'hex');
  v_reg_date text := to_char(now() AT TIME ZONE 'Asia/Kuala_Lumpur', 'DD/MM/YYYY');
  v_secret_hash text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Sesi Google tidak sah.');
  END IF;

  SELECT email, email_confirmed_at, COALESCE(is_anonymous, false), raw_app_meta_data->>'provider'
  INTO v_email, v_confirmed, v_is_anon, v_provider
  FROM auth.users
  WHERE id = v_uid;

  IF v_is_anon OR v_email IS NULL OR v_confirmed IS NULL OR v_provider <> 'google' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Hanya akaun Google yang disahkan dibenarkan.');
  END IF;

  IF length(v_trimmed) < 2 OR length(v_trimmed) > 100 THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama penuh mestilah antara 2 hingga 100 aksara.');
  END IF;

  IF NOT private.validate_kv_role_workshop(p_role, p_workshop) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Peranan atau bengkel yang dipilih tidak sah.');
  END IF;

  IF p_role IN ('Ketua Bengkel', 'PIC') THEN
    SELECT value_hash INTO v_secret_hash FROM private.app_secrets WHERE key = 'master_passcode';
    IF p_master_passcode IS NULL OR extensions.crypt(upper(trim(p_master_passcode)), v_secret_hash) <> v_secret_hash THEN
      RETURN jsonb_build_object('success', false, 'message', 'Kunci Pengesahan Bengkel tidak sah!');
    END IF;
  END IF;

  IF p_pin IS NOT NULL AND p_pin <> '' AND p_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah 4 digit nombor.');
  END IF;

  IF EXISTS (SELECT 1 FROM public.kv_user_accounts WHERE auth_user_id = v_uid) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Akaun Google ini sudah mempunyai profil.');
  END IF;

  IF EXISTS (SELECT 1 FROM public.kv_user_accounts WHERE lower(trim(name)) = lower(v_trimmed)) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama ini telah pun didaftarkan dalam sistem.');
  END IF;

  INSERT INTO public.kv_user_accounts (id, name, role, workshop, pin_hash, auth_user_id, email, registered_at, avatar_url)
  VALUES (
    v_new_id,
    v_trimmed,
    p_role,
    p_workshop,
    CASE WHEN p_pin IS NOT NULL AND p_pin <> '' THEN extensions.crypt(p_pin, extensions.gen_salt('bf')) ELSE NULL END,
    v_uid,
    lower(v_email),
    v_reg_date,
    p_avatar_url
  );

  RETURN jsonb_build_object(
    'success', true,
    'account', jsonb_build_object(
      'id', v_new_id,
      'name', v_trimmed,
      'role', p_role,
      'workshop', p_workshop,
      'registeredAt', v_reg_date,
      'avatarUrl', p_avatar_url
    )
  );
END;
$$;

-- 11. Authenticated account management RPCs
CREATE OR REPLACE FUNCTION public.add_kv_member(p_name text, p_role text, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_caller_role text := private.current_user_role();
  v_caller_workshop text := private.current_user_workshop();
  v_trimmed text := trim(coalesce(p_name, ''));
  v_new_id text := 'usr-' || encode(extensions.gen_random_bytes(8), 'hex');
  v_reg_date text := to_char(now() AT TIME ZONE 'Asia/Kuala_Lumpur', 'DD/MM/YYYY');
BEGIN
  IF v_caller_role IS NULL OR v_caller_role <> 'Ketua Bengkel' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Hanya Ketua Bengkel boleh menambah ahli.');
  END IF;
  IF length(v_trimmed) < 2 OR length(v_trimmed) > 100 THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama ahli mestilah antara 2 hingga 100 aksara.');
  END IF;
  IF NOT private.validate_kv_role_workshop(p_role, v_caller_workshop) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Peranan tidak sah.');
  END IF;
  IF p_pin IS NULL OR p_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah 4 digit nombor.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.kv_user_accounts WHERE lower(trim(name)) = lower(v_trimmed)) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama ahli ini telah didaftarkan sebelum ini.');
  END IF;

  INSERT INTO public.kv_user_accounts (id, name, role, workshop, pin_hash, registered_at)
  VALUES (v_new_id, v_trimmed, p_role, v_caller_workshop, extensions.crypt(p_pin, extensions.gen_salt('bf')), v_reg_date);

  RETURN jsonb_build_object(
    'success', true,
    'account', jsonb_build_object(
      'id', v_new_id,
      'name', v_trimmed,
      'role', p_role,
      'workshop', v_caller_workshop,
      'registeredAt', v_reg_date
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_kv_member_pin(p_target_id text, p_new_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_caller_role text := private.current_user_role();
  v_caller_workshop text := private.current_user_workshop();
BEGIN
  IF v_caller_role IS NULL OR v_caller_role <> 'Ketua Bengkel' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak.');
  END IF;
  IF p_new_pin IS NULL OR p_new_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah 4 digit nombor.');
  END IF;

  UPDATE public.kv_user_accounts
  SET pin_hash = extensions.crypt(p_new_pin, extensions.gen_salt('bf'))
  WHERE id = p_target_id AND workshop = v_caller_workshop;

  RETURN jsonb_build_object('success', FOUND);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_kv_own_profile(p_new_name text, p_new_pin text DEFAULT NULL, p_avatar_url text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions
AS $$
DECLARE
  v_acc_id text := private.current_account_id();
  v_trimmed text := trim(coalesce(p_new_name, ''));
BEGIN
  IF v_acc_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Tiada pengguna aktif log masuk.');
  END IF;
  IF length(v_trimmed) < 2 OR length(v_trimmed) > 100 THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nama mestilah antara 2 hingga 100 aksara.');
  END IF;
  IF p_new_pin IS NOT NULL AND p_new_pin <> '' AND p_new_pin !~ '^\d{4}$' THEN
    RETURN jsonb_build_object('success', false, 'message', 'PIN mestilah 4 digit nombor.');
  END IF;

  UPDATE public.kv_user_accounts
  SET name = v_trimmed,
      pin_hash = CASE WHEN p_new_pin IS NOT NULL AND p_new_pin <> '' THEN extensions.crypt(p_new_pin, extensions.gen_salt('bf')) ELSE pin_hash END,
      avatar_url = COALESCE(p_avatar_url, avatar_url)
  WHERE id = v_acc_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- 12. Revoke all direct anon access & enforce least-privilege grants
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'kv_user_accounts',
    'kv_organization_settings',
    'kv_inventory_items',
    'kv_transactions',
    'kv_notifications',
    'kv_audit_logs',
    'kv_pending_transfers'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_anon_auth_select" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_anon_auth_insert" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_anon_auth_update" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_anon_auth_delete" ON public.%I', tbl);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', tbl);
  END LOOP;
END $$;

GRANT SELECT (id, name, role, workshop, auth_user_id, email, registered_at, avatar_url, created_at)
  ON public.kv_user_accounts TO authenticated;
GRANT DELETE ON public.kv_user_accounts TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.kv_inventory_items TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.kv_transactions TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.kv_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.kv_audit_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.kv_pending_transfers TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.kv_organization_settings TO authenticated;

REVOKE ALL ON FUNCTION public.get_login_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_login_profiles() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.verify_pin_login(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_pin_login(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.register_kv_account(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_kv_account(text, text, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.link_google_to_existing_account(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_google_to_existing_account(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.create_google_profile(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_google_profile(text, text, text, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.add_kv_member(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_kv_member(text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_kv_member_pin(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_kv_member_pin(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_kv_own_profile(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_kv_own_profile(text, text, text) TO authenticated;

-- 13. RLS Policies (Workshop-isolated & Role-enforced)
DROP POLICY IF EXISTS "users_select_same_workshop" ON public.kv_user_accounts;
CREATE POLICY "users_select_same_workshop" ON public.kv_user_accounts
  FOR SELECT TO authenticated
  USING (workshop = private.current_user_workshop() OR auth_user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "users_delete_ketua_same_workshop" ON public.kv_user_accounts;
CREATE POLICY "users_delete_ketua_same_workshop" ON public.kv_user_accounts
  FOR DELETE TO authenticated
  USING (
    workshop = private.current_user_workshop()
    AND private.current_user_role() = 'Ketua Bengkel'
    AND id <> private.current_account_id()
  );

DROP POLICY IF EXISTS "items_select_own_workshop" ON public.kv_inventory_items;
CREATE POLICY "items_select_own_workshop" ON public.kv_inventory_items
  FOR SELECT TO authenticated
  USING (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "items_insert_own_workshop_admin" ON public.kv_inventory_items;
CREATE POLICY "items_insert_own_workshop_admin" ON public.kv_inventory_items
  FOR INSERT TO authenticated
  WITH CHECK (
    workshop = private.current_user_workshop()
    AND private.current_user_role() IN ('Ketua Bengkel', 'PIC')
  );

DROP POLICY IF EXISTS "items_update_own_workshop_admin" ON public.kv_inventory_items;
CREATE POLICY "items_update_own_workshop_admin" ON public.kv_inventory_items
  FOR UPDATE TO authenticated
  USING (
    workshop = private.current_user_workshop()
    AND private.current_user_role() IN ('Ketua Bengkel', 'PIC')
  )
  WITH CHECK (
    workshop = private.current_user_workshop()
    AND private.current_user_role() IN ('Ketua Bengkel', 'PIC')
  );

DROP POLICY IF EXISTS "items_delete_own_workshop_admin" ON public.kv_inventory_items;
CREATE POLICY "items_delete_own_workshop_admin" ON public.kv_inventory_items
  FOR DELETE TO authenticated
  USING (
    workshop = private.current_user_workshop()
    AND private.current_user_role() IN ('Ketua Bengkel', 'PIC')
  );

DROP POLICY IF EXISTS "tx_select_own_workshop" ON public.kv_transactions;
CREATE POLICY "tx_select_own_workshop" ON public.kv_transactions
  FOR SELECT TO authenticated
  USING (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "tx_insert_own_workshop" ON public.kv_transactions;
CREATE POLICY "tx_insert_own_workshop" ON public.kv_transactions
  FOR INSERT TO authenticated
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "tx_update_own_workshop_admin" ON public.kv_transactions;
CREATE POLICY "tx_update_own_workshop_admin" ON public.kv_transactions
  FOR UPDATE TO authenticated
  USING (
    workshop = private.current_user_workshop()
    AND private.current_user_role() IN ('Ketua Bengkel', 'PIC')
  )
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "notif_select_own_workshop" ON public.kv_notifications;
CREATE POLICY "notif_select_own_workshop" ON public.kv_notifications
  FOR SELECT TO authenticated
  USING (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "notif_insert_own_workshop" ON public.kv_notifications;
CREATE POLICY "notif_insert_own_workshop" ON public.kv_notifications
  FOR INSERT TO authenticated
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "notif_delete_own_workshop" ON public.kv_notifications;
CREATE POLICY "notif_delete_own_workshop" ON public.kv_notifications
  FOR DELETE TO authenticated
  USING (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "audit_select_own_workshop" ON public.kv_audit_logs;
CREATE POLICY "audit_select_own_workshop" ON public.kv_audit_logs
  FOR SELECT TO authenticated
  USING (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "audit_insert_own_workshop" ON public.kv_audit_logs;
CREATE POLICY "audit_insert_own_workshop" ON public.kv_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "audit_update_own_workshop_ketua" ON public.kv_audit_logs;
CREATE POLICY "audit_update_own_workshop_ketua" ON public.kv_audit_logs
  FOR UPDATE TO authenticated
  USING (
    workshop = private.current_user_workshop()
    AND private.current_user_role() = 'Ketua Bengkel'
  )
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "transfer_select_own_workshop" ON public.kv_pending_transfers;
CREATE POLICY "transfer_select_own_workshop" ON public.kv_pending_transfers
  FOR SELECT TO authenticated
  USING (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "transfer_insert_own_workshop" ON public.kv_pending_transfers;
CREATE POLICY "transfer_insert_own_workshop" ON public.kv_pending_transfers
  FOR INSERT TO authenticated
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "transfer_update_own_workshop_ketua" ON public.kv_pending_transfers;
CREATE POLICY "transfer_update_own_workshop_ketua" ON public.kv_pending_transfers
  FOR UPDATE TO authenticated
  USING (
    workshop = private.current_user_workshop()
    AND private.current_user_role() = 'Ketua Bengkel'
  )
  WITH CHECK (workshop = private.current_user_workshop());

DROP POLICY IF EXISTS "settings_select_authenticated" ON public.kv_organization_settings;
CREATE POLICY "settings_select_authenticated" ON public.kv_organization_settings
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "settings_insert_ketua" ON public.kv_organization_settings;
CREATE POLICY "settings_insert_ketua" ON public.kv_organization_settings
  FOR INSERT TO authenticated
  WITH CHECK (private.current_user_role() = 'Ketua Bengkel');

DROP POLICY IF EXISTS "settings_update_ketua" ON public.kv_organization_settings;
CREATE POLICY "settings_update_ketua" ON public.kv_organization_settings
  FOR UPDATE TO authenticated
  USING (private.current_user_role() = 'Ketua Bengkel')
  WITH CHECK (private.current_user_role() = 'Ketua Bengkel');
