-- Keputusan KA IPSRS 06-12-2026: KA IPSRS dikecualikan dari blokir hak akses individual
-- (hari ke-8), tetapi tetap menerima dan tercantum dalam peringatan, dan tetap dihitung
-- sebagai pemicu Mode Blok global hari ke-11 (pemulihan melalui Reset).
-- Pengingat hari ke-9 ("masih diblokir") kini hanya memuat petugas yang benar-benar diblokir.
-- KA IPSRS pada hari ke-8 dan ke-9 mendapat peringatan tersendiri.

create table if not exists public.lhi_function_backup_20261206 (
  fn_name text not null, definition text not null, saved_at timestamptz not null default now()
);
insert into public.lhi_function_backup_20261206(fn_name, definition)
select 'run_lhi_discipline_scheduler', pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);

do $mig$
declare
  d text := pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);
  n text;
begin
  -- 1. variabel untuk KA hari ke-8/9
  n := replace(d, $a$v_n8 text[] := '{}'; v_n9 text[] := '{}'; v_n10 text[] := '{}';$a$,
                  $b$v_n8 text[] := '{}'; v_n9 text[] := '{}'; v_n10 text[] := '{}'; v_nka text[] := '{}';$b$);
  if n = d then raise exception 'langkah 1 tidak cocok'; end if; d := n;

  -- 2. ambil role petugas
  n := replace(d, $a$select s.staff_id, s.nama, s.bidang, s.lhi_access_blocked_at, s.lhi_manual_unblock_until,$a$,
                  $b$select s.staff_id, s.nama, s.bidang, s.role, s.lhi_access_blocked_at, s.lhi_manual_unblock_until,$b$);
  if n = d then raise exception 'langkah 2 tidak cocok'; end if; d := n;

  -- 3. pengingat hari ke-9 hanya untuk yang benar-benar diblokir; KA hari ke-8/9 dicatat terpisah
  n := replace(d, $a$if r.d = 9 then v_n9 := v_n9 || r.nama; end if;$a$,
                  $b$if r.d = 9 and r.lhi_access_blocked_at is not null then v_n9 := v_n9 || r.nama; end if;
    if r.d in (8,9) and upper(coalesce(r.role,'')) = 'KA_IPSRS' then v_nka := v_nka || (r.nama||' (hari ke-'||r.d||')'); end if;$b$);
  if n = d then raise exception 'langkah 3 tidak cocok'; end if; d := n;

  -- 4. KA IPSRS tidak diblokir individual
  n := replace(d, $a$if r.d >= 8 and r.lhi_access_blocked_at is null$a$,
                  $b$if r.d >= 8 and r.lhi_access_blocked_at is null
       and upper(coalesce(r.role,'')) <> 'KA_IPSRS'$b$);
  if n = d then raise exception 'langkah 4 tidak cocok'; end if; d := n;

  -- 5. notifikasi KA hari ke-8/9
  n := replace(d, $a$  select value into v_lock from public.access_settings where key='LHI_GLOBAL_BLOCK';$a$,
                  $b$  if coalesce(array_length(v_nka,1),0) > 0 then
    v_names := public.lhi_numbered_names(v_nka);
    insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
    select 'LHI_STAGE_KA:'||v_today||':'||md5(array_to_string(v_nka, ', ')), s.staff_id, 'Peringatan LHI KA IPSRS',
      'Peringatan: KA IPSRS berikut belum menginput LHI:'||chr(10)||v_names||chr(10)||'KA IPSRS dikecualikan dari blokir hak akses individual. Jika mencapai hari ke-11, APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.'
    from public.staff s where s.status = any(c_monitored)
    on conflict(event_key,recipient_staff_id) do nothing;
  end if;

  select value into v_lock from public.access_settings where key='LHI_GLOBAL_BLOCK';$b$);
  if n = d then raise exception 'langkah 5 tidak cocok'; end if; d := n;

  execute d;
end $mig$;

-- KA IPSRS yang terlanjur diblokir individual dibuka (saat migrasi tidak ada).
update public.staff set lhi_access_blocked_at = null, lhi_access_block_reason = null
where upper(coalesce(role,'')) = 'KA_IPSRS' and lhi_access_blocked_at is not null;
