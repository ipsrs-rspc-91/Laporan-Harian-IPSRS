-- Login lewat server dengan nama login di database (09-12-2026, keputusan KA IPSRS: penyelesaian profesional
-- untuk temuan audit R43). Menggantikan daftar 64 nama login yang dulu tertulis di frontend/modules/auth/auth.js.
--
-- Aturan pencarian akun (fungsi resolve_login_email), berurutan:
--   1. nama panggilan atau nama lengkap di tabel staff_login_alias;
--   2. kode petugas (staff_id) apa adanya, misalnya "shift-01" (tidak perlu dicatat di tabel);
--   3. bagian depan email akun lama, misalnya "staf_me02" (kecocokan dengan cara lama).
-- Email akun diambil dari auth.users lewat staff.auth_user_id, jadi tidak ada salinan email di tabel ini.
-- Semua objek hanya dapat dipakai service_role (fungsi server ipsrs-login), tidak terbuka untuk anon/authenticated.

CREATE TABLE IF NOT EXISTS public.staff_login_alias (
  alias text PRIMARY KEY CHECK (alias = lower(btrim(alias)) AND alias <> '' AND alias !~ '\s{2,}'),
  staff_id text NOT NULL REFERENCES public.staff(staff_id) ON UPDATE CASCADE ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.staff_login_alias IS 'Nama login tambahan (panggilan atau nama lengkap) per petugas. Kode petugas tidak perlu dicatat di sini.';
ALTER TABLE public.staff_login_alias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_login_alias FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_login_alias TO service_role;

INSERT INTO public.staff_login_alias(alias, staff_id) VALUES
  ('riko','ADM01'),
  ('riko ferdyan','ADM01'),
  ('herry','KAIPSRS'),
  ('herry hidayat','KAIPSRS'),
  ('agung','KASIE-ELEKTROMEDIK'),
  ('agung prayitno','KASIE-ELEKTROMEDIK'),
  ('kasie_kesling','KASIE-KESLING'),
  ('rusdi','KASIE-KESLING'),
  ('lamid','KASIE-ME'),
  ('pantiarso','KASIE-ME'),
  ('kartolo','SHIFT-01'),
  ('rahmat kartolo','SHIFT-01'),
  ('kabul','SHIFT-02'),
  ('kabul wardoyo','SHIFT-02'),
  ('setu','SHIFT-03'),
  ('samsuri','SHIFT-04'),
  ('sunandar','SHIFT-05'),
  ('surono','SHIFT-06'),
  ('wawan','SHIFT-07'),
  ('wawan marwan','SHIFT-07'),
  ('selo','SHIFT-08'),
  ('selo setiyawan','SHIFT-08'),
  ('teguh','STAF-ELEKTROMEDIK-01'),
  ('teguh iman wahyudi','STAF-ELEKTROMEDIK-01'),
  ('muhammad raihan rasyid','STAF-KESLING-01'),
  ('raihan','STAF-KESLING-01'),
  ('sulaiman','STAF-ME-01'),
  ('sule','STAF-ME-01'),
  ('mardiyono','STAF-PENDAMPING-01'),
  ('yosep','STAF-PENDAMPING-02'),
  ('yosep kurniawan galang narpathie','STAF-PENDAMPING-02'),
  ('suryadih','STAF-SIPIL-01'),
  ('yadi','STAF-SIPIL-01'),
  ('muhammad sobur','STAF-SIPIL-02'),
  ('sobur','STAF-SIPIL-02'),
  ('abdul rohim','STAF-WORKSHOP-01'),
  ('rohim','STAF-WORKSHOP-01'),
  ('heri','STAF-WORKSHOP-02'),
  ('heri septiawan','STAF-WORKSHOP-02'),
  ('suro','STAF-WORKSHOP-03'),
  ('suryanto','STAF-WORKSHOP-03')
ON CONFLICT (alias) DO UPDATE SET staff_id = EXCLUDED.staff_id;

-- Pembatas percobaan login gagal (per alamat dan per nama, dalam bentuk hash; IP dan nama asli tidak disimpan).
CREATE TABLE IF NOT EXISTS public.lhi_login_attempts (
  key_hash text PRIMARY KEY CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  failure_count integer NOT NULL CHECK (failure_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.lhi_login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lhi_login_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lhi_login_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.resolve_login_email(p_name text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_name text := lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
  v_staff text;
  v_email text;
BEGIN
  IF v_name = '' OR length(v_name) > 100 THEN RETURN NULL; END IF;
  SELECT staff_id INTO v_staff FROM public.staff_login_alias WHERE alias = v_name;
  IF v_staff IS NULL THEN
    SELECT staff_id INTO v_staff FROM public.staff WHERE lower(staff_id) = v_name LIMIT 1;
  END IF;
  IF v_staff IS NOT NULL THEN
    SELECT lower(u.email) INTO v_email
      FROM public.staff s JOIN auth.users u ON u.id = s.auth_user_id
     WHERE s.staff_id = v_staff;
    IF v_email IS NOT NULL THEN RETURN v_email; END IF;
  END IF;
  SELECT lower(u.email) INTO v_email
    FROM auth.users u JOIN public.staff s ON s.auth_user_id = u.id
   WHERE lower(u.email) = regexp_replace(v_name, '[^a-z0-9._-]', '-', 'g') || '@auth.ipsrs.local'
   LIMIT 1;
  RETURN v_email;
END; $$;
REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO service_role;

-- Gerbang: ditolak bila dalam 15 menit terakhir sudah 8 kali gagal untuk nama yang sama,
-- atau 30 kali gagal dari alamat yang sama (satu jaringan rumah sakit bisa dipakai banyak petugas).
CREATE OR REPLACE FUNCTION public.lhi_login_gate(p_ip_hash text, p_name_hash text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_ip integer; v_name integer;
BEGIN
  IF p_ip_hash !~ '^[0-9a-f]{64}$' OR p_name_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('allowed', false);
  END IF;
  SELECT failure_count INTO v_ip FROM public.lhi_login_attempts
   WHERE key_hash = p_ip_hash AND window_started_at >= now() - interval '15 minutes';
  SELECT failure_count INTO v_name FROM public.lhi_login_attempts
   WHERE key_hash = p_name_hash AND window_started_at >= now() - interval '15 minutes';
  RETURN jsonb_build_object('allowed', coalesce(v_ip, 0) < 30 AND coalesce(v_name, 0) < 8);
END; $$;

CREATE OR REPLACE FUNCTION public.lhi_login_record(p_ip_hash text, p_name_hash text, p_success boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE k text;
BEGIN
  IF p_ip_hash !~ '^[0-9a-f]{64}$' OR p_name_hash !~ '^[0-9a-f]{64}$' THEN RETURN; END IF;
  DELETE FROM public.lhi_login_attempts WHERE updated_at < now() - interval '1 day';
  IF p_success THEN
    DELETE FROM public.lhi_login_attempts WHERE key_hash = p_name_hash;
    RETURN;
  END IF;
  FOREACH k IN ARRAY ARRAY[p_ip_hash, p_name_hash] LOOP
    INSERT INTO public.lhi_login_attempts(key_hash, window_started_at, failure_count, updated_at)
    VALUES (k, now(), 1, now())
    ON CONFLICT (key_hash) DO UPDATE SET
      window_started_at = CASE WHEN public.lhi_login_attempts.window_started_at < now() - interval '15 minutes'
                               THEN now() ELSE public.lhi_login_attempts.window_started_at END,
      failure_count = CASE WHEN public.lhi_login_attempts.window_started_at < now() - interval '15 minutes'
                           THEN 1 ELSE public.lhi_login_attempts.failure_count + 1 END,
      updated_at = now();
  END LOOP;
END; $$;
REVOKE ALL ON FUNCTION public.lhi_login_gate(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lhi_login_record(text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lhi_login_gate(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.lhi_login_record(text, text, boolean) TO service_role;

-- Pengaman: ke-64 nama login lama wajib menunjuk akun yang sama persis seperti daftar lama di auth.js.
-- Bila satu saja berbeda, seluruh perubahan ini dibatalkan dan pemasangan berhenti.
DO $$
DECLARE v_beda text;
BEGIN
  SELECT string_agg(o.alias || ' (diharapkan ' || o.login || ', didapat ' || coalesce(public.resolve_login_email(o.alias), 'kosong') || ')', '; ')
    INTO v_beda
    FROM (VALUES
    ('herry','herry'),
    ('herry hidayat','herry'),
    ('kaipsrs','herry'),
    ('rohim','rohim'),
    ('abdul rohim','rohim'),
    ('staf-workshop-01','rohim'),
    ('agung','agung'),
    ('agung prayitno','agung'),
    ('kasie-elektromedik','agung'),
    ('heri','heri'),
    ('heri septiawan','heri'),
    ('staf-workshop-02','heri'),
    ('kabul','kabul'),
    ('kabul wardoyo','kabul'),
    ('shift-02','kabul'),
    ('mardiyono','mardiyono'),
    ('staf-pendamping-01','mardiyono'),
    ('raihan','raihan'),
    ('muhammad raihan rasyid','raihan'),
    ('staf-kesling-01','raihan'),
    ('sobur','sobur'),
    ('muhammad sobur','sobur'),
    ('staf-sipil-02','sobur'),
    ('lamid','lamid'),
    ('pantiarso','lamid'),
    ('kasie-me','lamid'),
    ('kartolo','kartolo'),
    ('rahmat kartolo','kartolo'),
    ('shift-01','kartolo'),
    ('riko','riko'),
    ('riko ferdyan','riko'),
    ('adm01','riko'),
    ('kasie_kesling','kasie_kesling'),
    ('rusdi','kasie_kesling'),
    ('kasie-kesling','kasie_kesling'),
    ('samsuri','samsuri'),
    ('shift-04','samsuri'),
    ('selo','selo'),
    ('selo setiyawan','selo'),
    ('shift-08','selo'),
    ('setu','setu'),
    ('shift-03','setu'),
    ('sule','sule'),
    ('sulaiman','sule'),
    ('staf-me-01','sule'),
    ('sunandar','sunandar'),
    ('shift-05','sunandar'),
    ('surono','surono'),
    ('shift-06','surono'),
    ('yadi','yadi'),
    ('suryadih','yadi'),
    ('staf-sipil-01','yadi'),
    ('suro','suro'),
    ('suryanto','suro'),
    ('staf-workshop-03','suro'),
    ('teguh','teguh'),
    ('teguh iman wahyudi','teguh'),
    ('staf-elektromedik-01','teguh'),
    ('wawan','wawan'),
    ('wawan marwan','wawan'),
    ('shift-07','wawan'),
    ('yosep','yosep'),
    ('yosep kurniawan galang narpathie','yosep'),
    ('staf-pendamping-02','yosep')
    ) AS o(alias, login)
   WHERE public.resolve_login_email(o.alias) IS DISTINCT FROM o.login || '@auth.ipsrs.local';
  IF v_beda IS NOT NULL THEN
    RAISE EXCEPTION 'Nama login tidak sama dengan daftar lama: %', v_beda;
  END IF;
END $$;
