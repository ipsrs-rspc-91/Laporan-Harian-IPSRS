-- Fungsi schema public
-- Diekspor otomatis dari produksi Supabase (tcrmlhfsroyhaxdfwyll) oleh scripts/export-production-schema.mjs.
-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.

-- consume_lhi_recovery_challenge(p_nonce_hash text, p_auth_user_id uuid, p_session_token_hash text)
CREATE OR REPLACE FUNCTION public.consume_lhi_recovery_challenge(p_nonce_hash text, p_auth_user_id uuid, p_session_token_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_challenge public.lhi_recovery_challenges%ROWTYPE;
  v_staff public.staff%ROWTYPE;
  v_lock text;
BEGIN
  SELECT * INTO v_challenge
  FROM public.lhi_recovery_challenges
  WHERE nonce_hash=p_nonce_hash
  FOR UPDATE;

  IF NOT FOUND OR v_challenge.consumed_at IS NOT NULL OR v_challenge.expires_at <= now() THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT value INTO v_lock
  FROM public.access_settings
  WHERE key='LHI_GLOBAL_BLOCK'
  FOR UPDATE;

  IF v_lock IS DISTINCT FROM 'AKTIF' THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT * INTO v_staff
  FROM public.staff
  WHERE auth_user_id=p_auth_user_id
    AND role='KA_IPSRS'
    AND status='Aktif'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.lhi_discipline_incidents
    WHERE incident_id=v_challenge.incident_id
      AND status IN ('LOCKED','EXPIRED')
  ) THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  UPDATE public.lhi_recovery_challenges
  SET consumed_at=now()
  WHERE nonce_hash=p_nonce_hash;

  INSERT INTO public.lhi_recovery_sessions(
    session_token_hash,auth_user_id,staff_id,staff_name,role,incident_id,expires_at
  )
  VALUES(
    p_session_token_hash,p_auth_user_id,v_staff.staff_id,v_staff.nama,
    'KA_IPSRS',v_challenge.incident_id,now()+interval '10 minutes'
  );

  RETURN jsonb_build_object(
    'ok',true,
    'expires_at',now()+interval '10 minutes',
    'staff_name',v_staff.nama,
    'role',v_staff.role,
    'incident_id',v_challenge.incident_id
  );
END;
$function$;

-- create_lhi_recovery_challenge(p_nonce_hash text, p_ip_hash text)
CREATE OR REPLACE FUNCTION public.create_lhi_recovery_challenge(p_nonce_hash text, p_ip_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_incident public.lhi_discipline_incidents%ROWTYPE;
  v_lock text;
BEGIN
  IF p_nonce_hash IS NULL OR p_nonce_hash !~ '^[0-9a-f]{64}$'
     OR p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT value INTO v_lock
  FROM public.access_settings
  WHERE key='LHI_GLOBAL_BLOCK'
  FOR UPDATE;

  IF v_lock IS DISTINCT FROM 'AKTIF' THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT * INTO v_incident
  FROM public.lhi_discipline_incidents
  WHERE status IN ('LOCKED','EXPIRED')
  ORDER BY incident_id DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  INSERT INTO public.lhi_recovery_challenges(nonce_hash,ip_hash,incident_id,expires_at)
  VALUES(p_nonce_hash,p_ip_hash,v_incident.incident_id,now()+interval '5 minutes');

  RETURN jsonb_build_object(
    'ok',true,
    'expires_at',now()+interval '5 minutes',
    'incident_id',v_incident.incident_id,
    'incident_status',v_incident.status
  );
END;
$function$;

-- enforce_final_report_kategori()
CREATE OR REPLACE FUNCTION public.enforce_final_report_kategori()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  incoming_category text := upper(regexp_replace(trim(coalesce(NEW.kategori, '')), '[[:space:]]+', ' ', 'g'));
  canonical_category text;
  allowed_categories text[] := ARRAY[
    'PEMELIHARAAN',
    'PERBAIKAN',
    'PEMERIKSAAN / INSPEKSI',
    'PERMINTAAN LAYANAN',
    'PERTEMUAN / KOORDINASI',
    'ADMINISTRASI / MANAJEMEN',
    'MONITORING',
    'KUNJUNGAN',
    'PENGUJIAN / ANALISA',
    'PELATIHAN',
    'PROYEK / RENOVASI',
    'LAINNYA'
  ];
BEGIN
  IF TG_OP = 'INSERT' OR NEW.kategori IS DISTINCT FROM OLD.kategori THEN
    canonical_category := CASE incoming_category
      WHEN 'PEMELIHARAAN RUTIN SESUAI JADWAL' THEN 'PEMELIHARAAN'
      WHEN 'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT' THEN 'PEMELIHARAAN'
      WHEN 'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL' THEN 'PEMELIHARAAN'
      WHEN 'PEMELIHARAAN DILUAR JADWAL RUTIN' THEN 'PEMELIHARAAN'
      WHEN 'PEMELIHARAAN DI LUAR JADWAL RUTIN' THEN 'PEMELIHARAAN'
      WHEN 'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT' THEN 'PEMELIHARAAN'
      WHEN 'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL' THEN 'PEMELIHARAAN'
      WHEN 'PERBAIKAN SAJA' THEN 'PERBAIKAN'
      WHEN 'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT' THEN 'PERBAIKAN'
      WHEN 'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL' THEN 'PERBAIKAN'
      WHEN 'PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT' THEN 'PERBAIKAN'
      ELSE incoming_category
    END;
    IF canonical_category IS NULL OR NOT (canonical_category = ANY(allowed_categories)) THEN
      RAISE EXCEPTION 'Kategori laporan harus salah satu dari 12 kategori baku IPSRS.';
    END IF;
    NEW.kategori := canonical_category;
  END IF;
  RETURN NEW;
END;
$function$;

-- get_lhi_grace_status_v2()
CREATE OR REPLACE FUNCTION public.get_lhi_grace_status_v2()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with latest as (
    select * from public.lhi_discipline_incidents where status in ('LOCKED','EXPIRED','GRACE') order by incident_id desc limit 1),
  members as (
    select o.staff_id, max(s.nama) nama, max(s.status) employment_status, max(o.completed_at) completed_at,
      max(o.last_input_at) last_input_at, max(o.days_without_input) days_without_input,
      bool_or(o.completed_at is null and o.excluded_at is null and s.status='Aktif') has_pending,
      bool_and(o.excluded_at is not null or s.status is distinct from 'Aktif') all_excluded
    from public.lhi_discipline_obligations o join latest i on i.incident_id=o.incident_id
    left join public.staff s on s.staff_id=o.staff_id group by o.staff_id),
  classified as (
    select *, case when coalesce(all_excluded,false) then 'EXCLUDED_INACTIVE'
                   when coalesce(has_pending,false) then 'PENDING' else 'COMPLETED' end obligation_status from members)
  select jsonb_build_object(
    'incident_id',(select incident_id from latest),
    'snapshot_total',(select count(*) from classified),
    'completed',(select count(*) from classified where obligation_status='COMPLETED'),
    'pending',(select count(*) from classified where obligation_status='PENDING'),
    'excluded',(select count(*) from classified where obligation_status='EXCLUDED_INACTIVE'),
    'members',coalesce((select jsonb_agg(jsonb_build_object(
      'staff_id',staff_id,'nama',nama,'current_employment_status',employment_status,
      'obligation_status',obligation_status,'completed_at',completed_at,
      'last_input_at',last_input_at,'days_without_input',days_without_input) order by nama,staff_id)
      from classified),'[]'::jsonb));
$function$;

-- guard_report_item_required()
CREATE OR REPLACE FUNCTION public.guard_report_item_required()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.item IS NULL OR btrim(NEW.item) = '' THEN
      RAISE EXCEPTION 'Item wajib dipilih sebelum laporan disimpan.'
        USING ERRCODE = '23514',
              CONSTRAINT = 'reports_item_required_on_write';
    END IF;
  ELSIF NEW.item IS DISTINCT FROM OLD.item THEN
    IF NEW.item IS NULL OR btrim(NEW.item) = '' THEN
      RAISE EXCEPTION 'Item tidak boleh dikosongkan. Pilih Item yang sesuai.'
        USING ERRCODE = '23514',
              CONSTRAINT = 'reports_item_required_on_write';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- lhi_admin_unblock(p_ka_staff_id text, p_target_staff_id text)
CREATE OR REPLACE FUNCTION public.lhi_admin_unblock(p_ka_staff_id text, p_target_staff_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_ka public.staff%rowtype;
  v_t public.staff%rowtype;
  v_until timestamptz := now() + interval '24 hours';
begin
  select * into v_ka from public.staff where staff_id=p_ka_staff_id and role='KA_IPSRS' and status='Aktif';
  if not found then return jsonb_build_object('ok',false,'msg','Hanya KA IPSRS berstatus AKTIF yang dapat membuka blokir.'); end if;
  if p_ka_staff_id = p_target_staff_id then
    return jsonb_build_object('ok',false,'msg','KA IPSRS tidak dapat membuka blokir akunnya sendiri.');
  end if;
  select * into v_t from public.staff where staff_id=p_target_staff_id for update;
  if not found then return jsonb_build_object('ok',false,'msg','Petugas tidak ditemukan.'); end if;
  if v_t.lhi_access_blocked_at is null then
    return jsonb_build_object('ok',false,'msg','Hak akses '||v_t.nama||' tidak sedang diblokir.');
  end if;
  update public.staff set lhi_access_blocked_at=null, lhi_access_block_reason=null, lhi_manual_unblock_until=v_until
  where staff_id=p_target_staff_id;
  update public.lhi_block_history
  set unblocked_at=now(), unblock_method='KA_IPSRS', unblocked_by_staff_id=v_ka.staff_id,
      unblocked_by_name=v_ka.nama, unblock_until=v_until
  where history_id = (select history_id from public.lhi_block_history
                      where staff_id=p_target_staff_id and unblocked_at is null
                        and block_type in ('INDIVIDUAL','BLOKIR_ULANG')
                      order by blocked_at desc limit 1);
  insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
  values(v_ka.staff_id,p_target_staff_id,'ADMIN_UNBLOCK_LHI_ACCESS_24H',null,
    'KA IPSRS membuka blokir hak akses '||v_t.nama||'. Petugas wajib menginput minimal 1 LHI sah sebelum '||
    to_char(v_until at time zone 'Asia/Jakarta','DD-MM-YYYY HH24:MI')||' WIB; jika tidak, otomatis diblokir kembali.',
    'lhi_access_blocked_at','DIBLOKIR','NORMAL s.d. '||to_char(v_until at time zone 'Asia/Jakarta','DD-MM-YYYY HH24:MI')||' WIB');
  return jsonb_build_object('ok',true,'staff_id',p_target_staff_id,'nama',v_t.nama,'unblock_until',v_until);
end; $function$;

-- lhi_append_only_guard()
CREATE OR REPLACE FUNCTION public.lhi_append_only_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op = 'DELETE' then
    raise exception 'Riwayat % bersifat permanen dan tidak boleh dihapus.', tg_table_name;
  end if;
  if tg_table_name = 'lhi_obligation_events' then
    raise exception 'Riwayat audit kewajiban LHI bersifat append-only.';
  end if;
  if new.staff_id is distinct from old.staff_id or new.block_type is distinct from old.block_type
     or new.blocked_at is distinct from old.blocked_at or new.day_number is distinct from old.day_number
     or new.last_input_at is distinct from old.last_input_at or new.nama is distinct from old.nama then
    raise exception 'Data inti riwayat blokir tidak boleh diubah.';
  end if;
  return new;
end; $function$;

-- lhi_day_number(p_staff_id text, p_today date)
CREATE OR REPLACE FUNCTION public.lhi_day_number(p_staff_id text, p_today date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select greatest(0,
    coalesce(p_today,(now() at time zone 'Asia/Jakarta')::date)
    - greatest(
        coalesce((public.lhi_last_valid_input_at(s.staff_id) at time zone 'Asia/Jakarta')::date, date '1900-01-01'),
        coalesce((coalesce(s.lhi_discipline_reset_at, s.created_at) at time zone 'Asia/Jakarta')::date,
                 coalesce(p_today,(now() at time zone 'Asia/Jakarta')::date))))
  from public.staff s where s.staff_id = p_staff_id;
$function$;

-- lhi_discipline_status_all()
CREATE OR REPLACE FUNCTION public.lhi_discipline_status_all()
 RETURNS TABLE(staff_id text, hari_ke integer, akses_diblokir boolean, blokir_sejak timestamp with time zone, buka_sampai timestamp with time zone, input_terakhir timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select s.staff_id, public.lhi_day_number(s.staff_id), s.lhi_access_blocked_at is not null,
         s.lhi_access_blocked_at,
         case when s.lhi_manual_unblock_until > now() then s.lhi_manual_unblock_until end,
         public.lhi_last_valid_input_at(s.staff_id)
  from public.staff s where s.status = 'Aktif';
$function$;

-- lhi_global_block_triggers()
CREATE OR REPLACE FUNCTION public.lhi_global_block_triggers()
 RETURNS TABLE(staff_id text, nama text, jabatan text, hari_ke integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select s.staff_id, s.nama, s.jabatan, public.lhi_day_number(s.staff_id) as hari_ke
  from public.staff s
  where s.status = any(array['Aktif','DIBLOKIR_LHI_7_HARI','Nonaktif_LHI_HARI_8'])
    and public.lhi_day_number(s.staff_id) >= 11
  order by hari_ke desc, s.nama;
$function$;

-- lhi_guard_discipline_reset_at()
CREATE OR REPLACE FUNCTION public.lhi_guard_discipline_reset_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  -- Hotfix 2026-12-05: kelonggaran yang berhasil tidak boleh me-reset acuan hitung
  -- (penyebab blokir global terkunci ulang otomatis). Reset hanya saat aktivasi kembali.
  if new.lhi_discipline_reset_at is distinct from old.lhi_discipline_reset_at
     and new.status is not distinct from old.status then
    new.lhi_discipline_reset_at := old.lhi_discipline_reset_at;
  end if;
  return new;
end; $function$;

-- lhi_last_valid_input_at(p_staff_id text)
CREATE OR REPLACE FUNCTION public.lhi_last_valid_input_at(p_staff_id text)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select max(r.created_at) from public.reports r where r.staff_id = p_staff_id and r.deleted_at is null;
$function$;

-- lhi_login_gate(p_ip_hash text, p_name_hash text)
CREATE OR REPLACE FUNCTION public.lhi_login_gate(p_ip_hash text, p_name_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
END; $function$;

-- lhi_login_record(p_ip_hash text, p_name_hash text, p_success boolean)
CREATE OR REPLACE FUNCTION public.lhi_login_record(p_ip_hash text, p_name_hash text, p_success boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
END; $function$;

-- lhi_notifications_for(p_staff_id text, p_since timestamp with time zone)
CREATE OR REPLACE FUNCTION public.lhi_notifications_for(p_staff_id text, p_since timestamp with time zone)
 RETURNS TABLE(notification_id bigint, subject text, message text, created_at timestamp with time zone, read_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n record;
  l text;
  nm text;
  sid text;
  v_pre text[]; v_post text[]; v_names text[];
  v_has_list boolean; v_after_list boolean;
  i integer;
  v_list text;
begin
  for n in
    select x.notification_id, x.subject, x.message, x.created_at, x.read_at
    from public.lhi_discipline_notifications x
    where x.recipient_staff_id = p_staff_id and x.created_at >= p_since
    order by x.created_at desc limit 20
  loop
    v_pre := '{}'; v_post := '{}'; v_names := '{}'; v_has_list := false; v_after_list := false;
    foreach l in array string_to_array(coalesce(n.message,''), chr(10)) loop
      if l ~ '^\d+\.\s' then
        v_has_list := true; v_after_list := true;
        nm := regexp_replace(regexp_replace(l, '^\d+\.\s+', ''), '\s*\(hari ke-\d+\)\s*$', '');
        select s.staff_id into sid from public.staff s where s.nama = nm and s.status = 'Aktif' limit 1;
        if sid is null or public.lhi_day_number(sid) >= 1 then
          v_names := v_names || regexp_replace(l, '^\d+\.\s+', '');
        end if;
      elsif v_after_list then
        v_post := v_post || l;
      else
        v_pre := v_pre || l;
      end if;
    end loop;
    if v_has_list then
      if coalesce(array_length(v_names,1),0) = 0 then continue; end if;
      v_list := '';
      for i in 1..array_length(v_names,1) loop
        v_list := v_list || case when i > 1 then chr(10) else '' end || i::text || '. ' || v_names[i];
      end loop;
      notification_id := n.notification_id; subject := n.subject; created_at := n.created_at; read_at := n.read_at;
      message := concat_ws(chr(10), nullif(array_to_string(v_pre, chr(10)),''), v_list, nullif(array_to_string(v_post, chr(10)),''));
    else
      notification_id := n.notification_id; subject := n.subject; message := n.message; created_at := n.created_at; read_at := n.read_at;
    end if;
    return next;
  end loop;
end; $function$;

-- lhi_numbered_names(p_names text[])
CREATE OR REPLACE FUNCTION public.lhi_numbered_names(p_names text[])
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select string_agg(n.ord::text||'. '||n.nama, chr(10) order by n.ord)
  from unnest(p_names) with ordinality as n(nama, ord);
$function$;

-- lhi_on_staff_reactivated()
CREATE OR REPLACE FUNCTION public.lhi_on_staff_reactivated()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.status = 'Nonaktif' and new.status = 'Aktif' then
    new.lhi_discipline_reset_at := now();
    insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
    values('SYSTEM',new.staff_id,'LHI_COUNTER_RESET_ON_REACTIVATION',null,
      'Status kepegawaian NONAKTIF menjadi AKTIF; hitungan hari LHI dimulai dari tanggal aktivasi kembali.',
      'lhi_discipline_reset_at',coalesce(old.lhi_discipline_reset_at::text,''),now()::text);
    if old.lhi_access_blocked_at is not null then
      new.lhi_access_blocked_at := null;
      new.lhi_access_block_reason := null;
      new.lhi_manual_unblock_until := null;
      update public.lhi_block_history set unblocked_at=now(), unblock_method='AKTIVASI_KEMBALI'
      where staff_id=new.staff_id and unblocked_at is null and block_type in ('INDIVIDUAL','BLOKIR_ULANG');
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM',new.staff_id,'AUTO_UNBLOCK_LHI_ACCESS_ON_REACTIVATION',null,
        'Blokir hak akses individual LHI dibuka otomatis karena petugas diaktifkan kembali dari NONAKTIF. Mode Blok global (jika aktif) tetap berlaku.',
        'lhi_access_blocked_at','DIBLOKIR','NORMAL');
    end if;
  end if;
  return new;
end; $function$;

-- open_lhi_global_grace(p_staff_id text, p_staff_name text)
CREATE OR REPLACE FUNCTION public.open_lhi_global_grace(p_staff_id text, p_staff_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_lock text;
  v_incident public.lhi_discipline_incidents%rowtype;
  v_total integer := 0;
  v_unblocked integer := 0;
  v_now timestamptz := clock_timestamp();
  v_today date := (clock_timestamp() at time zone 'Asia/Jakarta')::date;
begin
  if p_staff_id is null or btrim(p_staff_id)='' or p_staff_name is null or btrim(p_staff_name)='' then
    raise exception 'Identitas KA IPSRS tidak lengkap. Blokir tetap aktif.';
  end if;
  if not exists (select 1 from public.staff where staff_id=p_staff_id and role='KA_IPSRS' and status='Aktif') then
    raise exception 'Hanya KA IPSRS berstatus AKTIF yang dapat membuka blokir. Blokir tetap aktif.';
  end if;

  select value into v_lock from public.access_settings where key='LHI_GLOBAL_BLOCK' for update;
  if v_lock is distinct from 'AKTIF' then
    select * into v_incident from public.lhi_discipline_incidents where status='GRACE' order by incident_id desc limit 1 for update;
    if found and v_lock='NONAKTIF' then
      select count(distinct staff_id) into v_total from public.lhi_discipline_obligations where incident_id=v_incident.incident_id;
      return jsonb_build_object('ok',true,'already_open',true,'incident_id',v_incident.incident_id,
        'status',v_incident.status,'started_at',v_incident.started_at,'deadline_at',v_incident.deadline_at,'total',v_total);
    end if;
    raise exception 'Mode Blok Aplikasi tidak dalam kondisi terkunci. Periksa status aplikasi sebelum mencoba kembali.';
  end if;

  select * into v_incident from public.lhi_discipline_incidents
  where status in ('LOCKED','EXPIRED') order by incident_id desc limit 1 for update;
  if not found then
    raise exception 'Data insiden blokir global tidak ditemukan. Blokir tetap aktif dan tidak ada akun yang diubah.';
  end if;

  with ins as (
    insert into public.lhi_discipline_obligations(incident_id,staff_id,required_date,snapshot_at,last_input_at,days_without_input)
    select v_incident.incident_id, s.staff_id, v_today, v_now,
           public.lhi_last_valid_input_at(s.staff_id), public.lhi_day_number(s.staff_id, v_today)
    from public.staff s
    where s.status in ('Aktif','Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI')
      and public.lhi_day_number(s.staff_id, v_today) >= 8
      and not exists (select 1 from public.lhi_discipline_obligations o
                      where o.incident_id=v_incident.incident_id and o.staff_id=s.staff_id
                        and o.completed_at is null and o.excluded_at is null)
    on conflict(incident_id,staff_id,required_date) do nothing
    returning obligation_id, staff_id, days_without_input)
  insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason,actor)
  select v_incident.incident_id, obligation_id, staff_id, 'SNAPSHOT_CREATED', null, 'BELUM TERPENUHI',
    'Masuk snapshot kelonggaran pada hari ke-'||days_without_input||' tanpa LHI sah.', p_staff_id
  from ins;

  select count(distinct o.staff_id) into v_total
  from public.lhi_discipline_obligations o join public.staff s on s.staff_id=o.staff_id
  where o.incident_id=v_incident.incident_id and o.completed_at is null and o.excluded_at is null
    and s.status in ('Aktif','Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI');

  update public.staff set status='Aktif', updated_at=v_now where status in ('Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI');
  update public.lhi_block_history
  set unblocked_at=v_now, unblock_method='PEMULIHAN_GLOBAL', unblocked_by_staff_id=p_staff_id, unblocked_by_name=p_staff_name
  where unblocked_at is null;
  update public.staff
  set lhi_access_blocked_at=null, lhi_access_block_reason=null, lhi_manual_unblock_until=null, updated_at=v_now
  where lhi_access_blocked_at is not null;
  get diagnostics v_unblocked = row_count;

  update public.lhi_discipline_incidents
  set status='GRACE', started_at=v_now, deadline_at=v_now+interval '120 hours',
      started_by_staff_id=p_staff_id, started_by_name=p_staff_name, completed_at=null, reactivated_at=null
  where incident_id=v_incident.incident_id;

  update public.access_settings
  set value='NONAKTIF', updated_at=v_now, updated_by_staff_id=p_staff_id, updated_by_name=p_staff_name
  where key='LHI_GLOBAL_BLOCK';
  if not found then raise exception 'Status blokir global gagal diperbarui. Seluruh perubahan dibatalkan.'; end if;

  insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
  values(p_staff_id,p_staff_id,'OPEN_LHI_GLOBAL_GRACE',null,
    'KA IPSRS membuka blokir global dan '||v_unblocked||' blokir hak akses individual LHI secara atomik serta memulai kelonggaran 5 hari (120 jam). Snapshot petugas lalai: '||v_total||' orang. Insiden sebelumnya berstatus '||v_incident.status||'.',
    'LHI_GLOBAL_BLOCK,staff.lhi_access_blocked_at,lhi_discipline_incidents.status',
    'AKTIF / '||v_incident.status, 'NONAKTIF / GRACE');

  return jsonb_build_object('ok',true,'already_open',false,'incident_id',v_incident.incident_id,
    'status','GRACE','started_at',v_now,'deadline_at',v_now+interval '120 hours',
    'total',v_total,'reactivated_accounts',v_unblocked,'previous_incident_status',v_incident.status);
end; $function$;

-- open_lhi_global_grace_v2(p_recovery_session_token_hash text)
CREATE OR REPLACE FUNCTION public.open_lhi_global_grace_v2(p_recovery_session_token_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_auth jsonb;
BEGIN
  v_auth := public.validate_lhi_recovery_session(p_recovery_session_token_hash,'apiStartLhiGrace');
  IF COALESCE((v_auth->>'ok')::boolean,false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok',false,'reason','RECOVERY_SESSION_INVALID');
  END IF;
  RETURN jsonb_build_object('ok',false,'reason','SAFE_CUTOVER_REQUIRED',
    'message','Pembukaan blokir ditahan sampai snapshot v2 dan prosedur pemulihan produksi tervalidasi.');
END;
$function$;

-- prevent_duplicate_master_item()
CREATE OR REPLACE FUNCTION public.prevent_duplicate_master_item()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  normalized_name text;
  lock_key bigint;
begin
  if upper(coalesce(new.data_type,'')) <> 'ITEM' or coalesce(new.is_active,true) is not true then
    return new;
  end if;

  normalized_name := lower(regexp_replace(btrim(regexp_replace(btrim(coalesce(new.name,'')), '[^[:alnum:]]+', ' ', 'g')), '[[:space:]]+', ' ', 'g'));
  if normalized_name = '' then
    return new;
  end if;

  lock_key := hashtextextended(normalized_name, 0);
  perform pg_catalog.pg_advisory_xact_lock(lock_key);

  if exists (
    select 1
    from public.master_data m
    where upper(m.data_type) = 'ITEM'
      and coalesce(m.is_active,true) = true
      and lower(regexp_replace(btrim(regexp_replace(btrim(coalesce(m.name,'')), '[^[:alnum:]]+', ' ', 'g')), '[[:space:]]+', ' ', 'g')) = normalized_name
      and m.id is distinct from new.id
  ) then
    raise exception 'ITEM SUDAH TERDAFTAR pada master item IPSRS. Duplikasi lintas area diblokir.'
      using errcode = '23505';
  end if;

  return new;
end;
$function$;

-- prevent_kategori_master_mutation()
CREATE OR REPLACE FUNCTION public.prevent_kategori_master_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.data_type = 'KATEGORI' THEN
    RAISE EXCEPTION 'Kategori baku dikunci: penambahan kategori tidak diizinkan.';
  ELSIF TG_OP = 'UPDATE' AND (OLD.data_type = 'KATEGORI' OR NEW.data_type = 'KATEGORI') THEN
    RAISE EXCEPTION 'Kategori baku dikunci: perubahan kategori tidak diizinkan.';
  ELSIF TG_OP = 'DELETE' AND OLD.data_type = 'KATEGORI' THEN
    RAISE EXCEPTION 'Kategori baku dikunci: penghapusan kategori tidak diizinkan.';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$function$;

-- protect_lhi_manual_unblock_status()
CREATE OR REPLACE FUNCTION public.protect_lhi_manual_unblock_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if old.lhi_manual_unblock_until is not null
     and old.lhi_manual_unblock_until > now()
     and new.status = 'Nonaktif_LHI_HARI_8'
     and old.status = 'Aktif' then
    new.status := old.status;
  end if;
  return new;
end;
$function$;

-- queue_new_master_item_for_review()
CREATE OR REPLACE FUNCTION public.queue_new_master_item_for_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_area text;
  v_staff_id text;
  v_staff_name text;
  v_staff_role text;
begin
  if new.data_type <> 'ITEM' or new.is_active is not true then
    return new;
  end if;

  select name into v_area
  from public.master_data
  where id = new.parent_id and data_type = 'AREA';

  -- Resolve the submitter from the authenticated user recorded by the API.
  -- Do not filter by staff.status: inactive/status spelling differences must
  -- not silently erase attribution for a legitimate authenticated submitter.
  if new.created_by is not null then
    select staff_id, nama, role
      into v_staff_id, v_staff_name, v_staff_role
    from public.staff
    where auth_user_id = new.created_by
    order by case when status = 'Aktif' then 0 else 1 end
    limit 1;
  end if;

  insert into public.master_item_review_queue
    (master_data_id, item_name, area_name, submitted_by_staff_id, submitted_by_name, submitted_by_role)
  values
    (new.id, new.name, coalesce(v_area, '(area tidak ditemukan)'), v_staff_id, v_staff_name, v_staff_role)
  on conflict (master_data_id) do nothing;

  return new;
end;
$function$;

-- reactivate_lhi_staff_after_report()
CREATE OR REPLACE FUNCTION public.reactivate_lhi_staff_after_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
 if new.deleted_at is null then
  update public.staff
  set status='Aktif'
  where staff_id=new.staff_id and status='Nonaktif_LHI_HARI_8';
 end if;
 return new;
end;
$function$;

-- register_lhi_reset_attempt(p_ip_hash text)
CREATE OR REPLACE FUNCTION public.register_lhi_reset_attempt(p_ip_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_count integer;
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN RETURN jsonb_build_object('allowed',false); END IF;
  INSERT INTO public.lhi_reset_attempts(ip_hash,window_started_at,attempt_count,updated_at)
  VALUES(p_ip_hash,now(),1,now())
  ON CONFLICT(ip_hash) DO UPDATE SET
    window_started_at=CASE WHEN public.lhi_reset_attempts.window_started_at < now()-interval '15 minutes' THEN now() ELSE public.lhi_reset_attempts.window_started_at END,
    attempt_count=CASE WHEN public.lhi_reset_attempts.window_started_at < now()-interval '15 minutes' THEN 1 ELSE public.lhi_reset_attempts.attempt_count+1 END,
    updated_at=now()
  RETURNING attempt_count INTO v_count;
  RETURN jsonb_build_object('allowed',v_count <= 8,'attempts_remaining',greatest(0,8-v_count));
END; $function$;

-- resolve_login_email(p_name text)
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_name text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
END; $function$;

-- run_lhi_discipline_scheduler()
CREATE OR REPLACE FUNCTION public.run_lhi_discipline_scheduler()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c_monitored constant text[] := array['Aktif','DIBLOKIR_LHI_7_HARI','Nonaktif_LHI_HARI_8'];
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_grace public.lhi_discipline_incidents%rowtype;
  v_lock text;
  v_pending integer;
  v_incident bigint;
  r record;
  v_type text;
  v_names text;
  v_n4 text[] := '{}'; v_n5 text[] := '{}'; v_n6 text[] := '{}'; v_n7 text[] := '{}';
  v_n8 text[] := '{}'; v_n9 text[] := '{}'; v_n10 text[] := '{}'; v_nka text[] := '{}'; v_grace_active boolean := false;
  v_trig text[] := '{}'; v_trig_ids text[] := '{}';
  v_stage integer;
  v_subject text; v_msg text; v_arr text[];
begin
  select * into v_grace from public.lhi_discipline_incidents where status='GRACE' order by incident_id desc limit 1;
  if found then
    with ex as (
      update public.lhi_discipline_obligations o set excluded_at = now()
      from public.staff s
      where o.incident_id=v_grace.incident_id and s.staff_id=o.staff_id
        and not (s.status = any(c_monitored)) and o.excluded_at is null
      returning o.obligation_id,o.staff_id,o.completed_at)
    insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason)
    select v_grace.incident_id,obligation_id,staff_id,'EXCLUDED_NONAKTIF',
      case when completed_at is null then 'BELUM TERPENUHI' else 'TERPENUHI' end,
      'DIKECUALIKAN — STATUS NONAKTIF','Status kepegawaian berubah menjadi NONAKTIF sebelum tenggat.' from ex;

    with rv as (
      update public.lhi_discipline_obligations o set completed_at = null
      where o.incident_id=v_grace.incident_id and o.excluded_at is null and o.completed_at is not null
        and not exists (select 1 from public.reports x where x.staff_id=o.staff_id and x.deleted_at is null
          and x.created_at >= v_grace.started_at and x.created_at < v_grace.deadline_at)
      returning o.obligation_id,o.staff_id)
    insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason)
    select v_grace.incident_id,obligation_id,staff_id,'REVERTED_BY_CANCELLATION','TERPENUHI','BELUM TERPENUHI',
      'LHI sah selama kelonggaran dibatalkan dan tidak ada LHI sah pengganti.' from rv;

    with cp as (
      update public.lhi_discipline_obligations o set completed_at = now()
      where o.incident_id=v_grace.incident_id and o.excluded_at is null and o.completed_at is null
        and exists (select 1 from public.reports x where x.staff_id=o.staff_id and x.deleted_at is null
          and x.created_at >= v_grace.started_at and x.created_at < v_grace.deadline_at)
      returning o.obligation_id,o.staff_id)
    insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason,report_id)
    select v_grace.incident_id,cp.obligation_id,cp.staff_id,'COMPLETED_BY_INPUT','BELUM TERPENUHI','TERPENUHI',
      'Input LHI sah selama kelonggaran.',
      (select x.report_id::text from public.reports x where x.staff_id=cp.staff_id and x.deleted_at is null
         and x.created_at >= v_grace.started_at and x.created_at < v_grace.deadline_at order by x.created_at limit 1)
    from cp;

    if now() >= v_grace.deadline_at then
      select count(*) into v_pending
      from public.lhi_discipline_obligations o join public.staff s on s.staff_id=o.staff_id
      where o.incident_id=v_grace.incident_id and o.completed_at is null and o.excluded_at is null
        and s.status = any(c_monitored);
      insert into public.lhi_obligation_events(incident_id,event_type,status_after,reason)
      values(v_grace.incident_id,'FINAL_EVALUATION',case when v_pending=0 then 'BERHASIL' else 'GAGAL' end,
        'Evaluasi akhir tenggat 5 hari (120 jam). Kewajiban belum terpenuhi: '||v_pending);
      if v_pending = 0 then
        update public.lhi_discipline_incidents set status='COMPLETED', completed_at=now()
        where incident_id=v_grace.incident_id and status='GRACE';
        insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
        values('LHI_GLOBAL_BLOCK','NONAKTIF',now(),'SYSTEM','SYSTEM')
        on conflict(key) do update set value='NONAKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
        insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
        values('SYSTEM','SYSTEM','LHI_GLOBAL_BLOCK_COMPLETED',null,
          'Kelonggaran 5 hari (120 jam) berakhir dan seluruh kewajiban snapshot yang masih berlaku telah dipenuhi. Aplikasi kembali NORMAL.',
          'LHI_GLOBAL_BLOCK','NONAKTIF','NONAKTIF');
        insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
        select 'INCIDENT:'||v_grace.incident_id||':GRACE_COMPLETED',s.staff_id,'Pemulihan LHI berhasil',
          'Masa kelonggaran 5 hari (120 jam) berakhir dan seluruh kewajiban LHI telah dipenuhi. Aplikasi kembali normal.'
        from public.staff s where s.status = any(c_monitored)
        on conflict(event_key,recipient_staff_id) do nothing;
      else
        update public.lhi_discipline_incidents set status='EXPIRED', reactivated_at=now()
        where incident_id=v_grace.incident_id and status='GRACE';
        insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
        values('LHI_GLOBAL_BLOCK','AKTIF',now(),'SYSTEM','SYSTEM')
        on conflict(key) do update set value='AKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
        select string_agg(distinct s.nama, ', ') into v_names
        from public.lhi_discipline_obligations o join public.staff s on s.staff_id=o.staff_id
        where o.incident_id=v_grace.incident_id and o.completed_at is null and o.excluded_at is null and s.status = any(c_monitored);
        insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
        values('SYSTEM','SYSTEM','REACTIVATE_LHI_GLOBAL_BLOCK_TIMEOUT',null,
          'Masa kelonggaran 5 hari (120 jam) berakhir dan masih ada kewajiban LHI yang belum dipenuhi oleh: '||coalesce(v_names,'-'),
          'LHI_GLOBAL_BLOCK','NONAKTIF','AKTIF');
        insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
        select 'INCIDENT:'||v_grace.incident_id||':GRACE_EXPIRED:'||to_char(now(),'YYYYMMDDHH24MI'),s.staff_id,'Mode Blok Aplikasi aktif kembali',
          'Masa kelonggaran 5 hari (120 jam) berakhir. Petugas berikut belum menginput LHI sah selama kelonggaran: '||coalesce(v_names,'-')||'. Mode Blok Aplikasi kembali AKTIF untuk seluruh pengguna.'
        from public.staff s where s.status = any(c_monitored)
        on conflict(event_key,recipient_staff_id) do nothing;
      end if;
    end if;
  end if;

  update public.lhi_block_history h
  set input_within_24h = true,
      input_report_id = (select x.report_id::text from public.reports x where x.staff_id=h.staff_id and x.deleted_at is null
                           and x.created_at >= h.unblocked_at and x.created_at < h.unblock_until order by x.created_at limit 1)
  where h.unblock_method='KA_IPSRS' and h.input_within_24h is null
    and exists (select 1 from public.reports x where x.staff_id=h.staff_id and x.deleted_at is null
                  and x.created_at >= h.unblocked_at and x.created_at < h.unblock_until);
  update public.lhi_block_history h set input_within_24h = false
  where h.unblock_method='KA_IPSRS' and h.input_within_24h is null and h.unblock_until <= now();

  v_grace_active := exists (select 1 from public.lhi_discipline_incidents where status='GRACE');

  for r in
    select s.staff_id, s.nama, s.bidang, s.role, s.lhi_access_blocked_at, s.lhi_manual_unblock_until,
           public.lhi_day_number(s.staff_id, v_today) as d,
           public.lhi_last_valid_input_at(s.staff_id) as last_input
    from public.staff s where s.status = any(c_monitored) order by s.nama
  loop
    if r.d = 4 then v_n4 := v_n4 || r.nama; end if;
    if r.d = 5 then v_n5 := v_n5 || r.nama; end if;
    if r.d = 6 then v_n6 := v_n6 || r.nama; end if;
    if r.d = 7 then v_n7 := v_n7 || r.nama; end if;
    if r.d = 9 and r.lhi_access_blocked_at is not null then v_n9 := v_n9 || r.nama; end if;
    if r.d in (8,9) and (upper(coalesce(r.role,'')) = 'KA_IPSRS' or v_grace_active) then v_nka := v_nka || (r.nama||' (hari ke-'||r.d||')'); end if;
    if r.d = 10 then v_n10 := v_n10 || r.nama; end if;

    if r.d >= 8 and r.lhi_access_blocked_at is null
       and upper(coalesce(r.role,'')) <> 'KA_IPSRS'
       and not coalesce(r.lhi_manual_unblock_until > now(), false)
       and not v_grace_active then
      v_type := case when r.lhi_manual_unblock_until is not null
                       and r.lhi_manual_unblock_until > coalesce(r.last_input, '-infinity'::timestamptz)
                     then 'BLOKIR_ULANG' else 'INDIVIDUAL' end;
      update public.staff
      set lhi_access_blocked_at = now(), lhi_manual_unblock_until = null,
          lhi_access_block_reason = case when v_type='BLOKIR_ULANG'
            then 'Diblokir kembali: tidak menginput LHI sah dalam batas 24 jam setelah dibuka KA IPSRS (hari ke-'||r.d||').'
            else 'Tidak menginput LHI sah selama 7 hari kalender berturut-turut (hari ke-'||r.d||').' end
      where staff_id = r.staff_id and lhi_access_blocked_at is null;
      insert into public.lhi_block_history(staff_id,nama,bidang,block_type,blocked_at,day_number,last_input_at)
      values(r.staff_id,r.nama,r.bidang,v_type,now(),r.d,r.last_input);
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM',r.staff_id,case when v_type='BLOKIR_ULANG' then 'REBLOCK_LHI_ACCESS_24H_EXPIRED' else 'BLOCK_LHI_ACCESS_DAY_8' end,null,
        case when v_type='BLOKIR_ULANG'
          then 'Hak akses diblokir kembali karena batas 24 jam setelah dibuka KA IPSRS berakhir tanpa LHI sah (hari ke-'||r.d||'). Status kepegawaian tetap AKTIF.'
          else 'Hak akses aplikasi diblokir pada hari ke-'||r.d||' karena tidak menginput LHI sah selama 7 hari kalender berturut-turut. Status kepegawaian tetap AKTIF.' end,
        'lhi_access_blocked_at','NORMAL','DIBLOKIR');
      v_n8 := v_n8 || (r.nama||' (hari ke-'||r.d||')');
    end if;

    if r.d >= 11 then
      v_trig := v_trig || (r.nama||' (hari ke-'||r.d||')');
      v_trig_ids := v_trig_ids || r.staff_id;
    end if;
  end loop;

  foreach v_stage in array array[4,5,6,7,9,10] loop
    v_arr := case v_stage when 4 then v_n4 when 5 then v_n5 when 6 then v_n6 when 7 then v_n7 when 9 then v_n9 else v_n10 end;
    if coalesce(array_length(v_arr,1),0) > 0 then
      v_names := public.lhi_numbered_names(v_arr);
      v_subject := case v_stage
        when 4 then 'Peringatan ke-1 (hari ke-4)' when 5 then 'Peringatan ke-2 (hari ke-5)'
        when 6 then 'Peringatan ke-3 (hari ke-6)' when 7 then 'Peringatan terakhir (hari ke-7)'
        when 9 then 'Pengingat: hak akses masih diblokir (hari ke-9)' else 'PERINGATAN KERAS (hari ke-10)' end;
      v_msg := case v_stage
        when 4 then 'Peringatan ke-1: petugas berikut belum menginput LHI selama 4 hari (hari ke-4):'||chr(10)||v_names||chr(10)||'Mohon saling mengingatkan agar LHI segera diinput.'
        when 5 then 'Peringatan ke-2: petugas berikut belum menginput LHI selama 5 hari (hari ke-5):'||chr(10)||v_names||chr(10)||'Mohon saling mengingatkan agar LHI segera diinput.'
        when 6 then 'Peringatan ke-3: petugas berikut belum menginput LHI selama 6 hari (hari ke-6):'||chr(10)||v_names||chr(10)||'Mohon saling mengingatkan agar LHI segera diinput.'
        when 7 then 'Peringatan terakhir (hari ke-7):'||chr(10)||v_names||chr(10)||case when v_grace_active
          then 'Masa kelonggaran sedang berlaku. Jika belum menginput LHI sampai masa kelonggaran berakhir, hak akses aplikasi petugas tersebut DIBLOKIR.'
          else 'Jika hari ini belum menginput LHI, pukul 00.01 WIB nanti malam hak akses aplikasi petugas tersebut DIBLOKIR.' end
        when 9 then 'Pengingat (hari ke-9): hak akses petugas berikut masih diblokir dan belum ada LHI sah:'||chr(10)||v_names||chr(10)||'Mohon segera menghubungi KA IPSRS.'
        else 'PERINGATAN KERAS (hari ke-10): LHI petugas berikut belum diisi:'||chr(10)||v_names||chr(10)||case when v_grace_active
          then 'Masa kelonggaran sedang berlaku. Jika belum diisi sampai masa kelonggaran berakhir, APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.'
          else 'Jika hari ini belum diisi, pukul 00.01 WIB nanti malam APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.' end end;
      insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
      select 'LHI_STAGE_'||v_stage||':'||v_today, s.staff_id, v_subject, v_msg
      from public.staff s where s.status = any(c_monitored)
      on conflict(event_key,recipient_staff_id) do nothing;
    end if;
  end loop;

  if coalesce(array_length(v_n8,1),0) > 0 then
    v_names := public.lhi_numbered_names(v_n8);
    insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
    select 'LHI_STAGE_8:'||v_today||':'||md5(array_to_string(v_n8, ', ')), s.staff_id, 'Hak akses aplikasi diblokir (hari ke-8)',
      'Hak akses aplikasi petugas berikut telah DIBLOKIR karena tidak menginput LHI sah:'||chr(10)||v_names||chr(10)||'Status kepegawaian tetap AKTIF. Hanya KA IPSRS yang dapat membuka blokir. Jika mencapai hari ke-11, aplikasi diblokir global untuk seluruh pengguna.'
    from public.staff s where s.status = any(c_monitored) and s.lhi_access_blocked_at is null
    on conflict(event_key,recipient_staff_id) do nothing;
  end if;

  if coalesce(array_length(v_nka,1),0) > 0 then
    v_names := public.lhi_numbered_names(v_nka);
    insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
    select 'LHI_STAGE_KA:'||v_today, s.staff_id, 'Peringatan LHI',
      'Peringatan: petugas berikut belum menginput LHI:'||chr(10)||v_names||chr(10)||'Mohon saling mengingatkan agar LHI segera diinput.'
    from public.staff s where s.status = any(c_monitored)
    on conflict(event_key,recipient_staff_id) do nothing;
  end if;

  select value into v_lock from public.access_settings where key='LHI_GLOBAL_BLOCK';
  if coalesce(array_length(v_trig,1),0) > 0
     and coalesce(v_lock,'NONAKTIF') <> 'AKTIF'
     and not exists (select 1 from public.lhi_discipline_incidents where status in ('GRACE','LOCKED')) then
    v_names := public.lhi_numbered_names(v_trig);
    insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
    values('LHI_GLOBAL_BLOCK','AKTIF',now(),'SYSTEM','SYSTEM')
    on conflict(key) do update set value='AKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
    insert into public.lhi_discipline_incidents(started_at,deadline_at,status,started_by_staff_id,started_by_name)
    values(now(),now()+interval '120 hours','LOCKED','SYSTEM','SYSTEM') returning incident_id into v_incident;
    insert into public.lhi_block_history(staff_id,nama,bidang,block_type,blocked_at,day_number,last_input_at,incident_id)
    select s.staff_id,s.nama,s.bidang,'PEMICU_BLOKIR_GLOBAL',now(),public.lhi_day_number(s.staff_id,v_today),
           public.lhi_last_valid_input_at(s.staff_id),v_incident
    from public.staff s where s.staff_id = any(v_trig_ids);
    insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
    values('SYSTEM',v_trig_ids[1],'ACTIVATE_LHI_GLOBAL_BLOCK_DAY_11',null,
      'Mode Blok Aplikasi global diaktifkan karena petugas berikut mencapai hari ke-11 tanpa LHI sah: '||v_names||'.',
      'LHI_GLOBAL_BLOCK',coalesce(v_lock,'NONAKTIF'),'AKTIF');
    insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
    select 'INCIDENT:'||v_incident||':GLOBAL_LOCK',s.staff_id,'Mode Blok Aplikasi aktif',
      'Mode Blok Aplikasi aktif untuk seluruh pengguna karena petugas berikut tidak menginput LHI sah hingga hari ke-11:'||chr(10)||v_names||chr(10)||'Hanya KA IPSRS yang dapat membuka melalui Reset.'
    from public.staff s where s.status = any(c_monitored)
    on conflict(event_key,recipient_staff_id) do nothing;
  end if;

  return jsonb_build_object('ok',true,'date_wib',v_today,'processed',true,
    'hari4',coalesce(array_length(v_n4,1),0),'hari5',coalesce(array_length(v_n5,1),0),
    'hari6',coalesce(array_length(v_n6,1),0),'hari7',coalesce(array_length(v_n7,1),0),
    'diblokir_baru',coalesce(array_length(v_n8,1),0),'hari9',coalesce(array_length(v_n9,1),0),
    'hari10',coalesce(array_length(v_n10,1),0),'pemicu_hari11',coalesce(array_length(v_trig,1),0));
end; $function$;

-- set_master_data_updated_at()
CREATE OR REPLACE FUNCTION public.set_master_data_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.updated_at=now();
  return new;
end;
$function$;

-- set_report_created_at()
CREATE OR REPLACE FUNCTION public.set_report_created_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
  end if;
  return new;
end;
$function$;

-- set_reports_updated_at()
CREATE OR REPLACE FUNCTION public.set_reports_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin new.updated_at=now(); return new; end; $function$;

-- set_staff_updated_at()
CREATE OR REPLACE FUNCTION public.set_staff_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin new.updated_at=now(); return new; end; $function$;

-- validate_lhi_recovery_session(p_session_token_hash text, p_action text)
CREATE OR REPLACE FUNCTION public.validate_lhi_recovery_session(p_session_token_hash text, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_session public.lhi_recovery_sessions%ROWTYPE;
  v_incident public.lhi_discipline_incidents%ROWTYPE;
  v_lock text;
BEGIN
  IF p_action NOT IN ('apiRecoveryStatus','apiStartLhiGrace') THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT * INTO v_session
  FROM public.lhi_recovery_sessions
  WHERE session_token_hash=p_session_token_hash
  FOR UPDATE;

  IF NOT FOUND OR v_session.revoked_at IS NOT NULL
     OR v_session.expires_at<=now() OR v_session.role<>'KA_IPSRS' THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT * INTO v_incident
  FROM public.lhi_discipline_incidents
  WHERE incident_id=v_session.incident_id;

  IF NOT FOUND OR v_incident.status NOT IN ('LOCKED','EXPIRED','GRACE') THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  SELECT value INTO v_lock
  FROM public.access_settings
  WHERE key='LHI_GLOBAL_BLOCK';

  IF (p_action='apiStartLhiGrace' AND v_lock IS DISTINCT FROM 'AKTIF' AND v_incident.status<>'GRACE')
     OR (p_action='apiRecoveryStatus' AND v_lock NOT IN ('AKTIF','NONAKTIF')) THEN
    RETURN jsonb_build_object('ok',false);
  END IF;

  RETURN jsonb_build_object(
    'ok',true,'incident_id',v_session.incident_id,
    'incident_status',v_incident.status,'started_at',v_incident.started_at,
    'deadline_at',v_incident.deadline_at,'staff_name',v_session.staff_name
  );
END;
$function$;

-- validate_master_data_parent()
CREATE OR REPLACE FUNCTION public.validate_master_data_parent()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.data_type in ('KATEGORI','AREA') and new.parent_id is not null then
    raise exception 'KATEGORI/AREA tidak boleh memiliki parent_id';
  end if;
  if new.data_type = 'ITEM' then
    if new.parent_id is null then raise exception 'ITEM wajib memiliki parent AREA'; end if;
    if not exists (select 1 from public.master_data p where p.id=new.parent_id and p.data_type='AREA') then
      raise exception 'Parent ITEM harus bertipe AREA';
    end if;
  end if;
  return new;
end;
$function$;
