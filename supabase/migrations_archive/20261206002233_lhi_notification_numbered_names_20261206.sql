-- Diterapkan ke produksi 06-12-2026 07:22 WIB melalui koneksi Supabase (versi riwayat 20261206002233).
-- Notifikasi Form Blok LHI: nama petugas bernomor, satu nama per baris (permintaan KA IPSRS).
create or replace function public.lhi_numbered_names(p_names text[])
returns text language sql immutable set search_path to 'public','pg_temp' as $$
  select string_agg(n.ord::text||'. '||n.nama, chr(10) order by n.ord)
  from unnest(p_names) with ordinality as n(nama, ord);
$$;
revoke all on function public.lhi_numbered_names(text[]) from anon, authenticated;

do $mig$
declare d text; o text;
begin
  d := pg_get_functiondef('public.run_lhi_discipline_scheduler()'::regprocedure);
  o := d;
  d := replace(d, $q$'LHI_STAGE_'||v_stage||':'||v_today||':'||md5(v_names)$q$, $q$'LHI_STAGE_'||v_stage||':'||v_today||':'||md5(array_to_string(v_arr, ', '))$q$);
  d := replace(d, $q$'LHI_STAGE_8:'||v_today||':'||md5(v_names)$q$, $q$'LHI_STAGE_8:'||v_today||':'||md5(array_to_string(v_n8, ', '))$q$);
  d := replace(d, $q$v_names := array_to_string(v_arr, ', ');$q$, $q$v_names := public.lhi_numbered_names(v_arr);$q$);
  d := replace(d, $q$v_names := array_to_string(v_n8, ', ');$q$, $q$v_names := public.lhi_numbered_names(v_n8);$q$);
  d := replace(d, $q$v_names := array_to_string(v_trig, ', ');$q$, $q$v_names := public.lhi_numbered_names(v_trig);$q$);
  d := replace(d, $q$'Pengingat (hari ke-9): hak akses '||v_names||' masih diblokir dan belum ada LHI sah. Mohon segera menghubungi KA IPSRS.'$q$,
                  $q$'Pengingat (hari ke-9): hak akses petugas berikut masih diblokir dan belum ada LHI sah:'||chr(10)||v_names||chr(10)||'Mohon segera menghubungi KA IPSRS.'$q$);
  d := replace(d, $q$'PERINGATAN KERAS (hari ke-10): LHI '||v_names||' belum diisi. Jika hari ini$q$,
                  $q$'PERINGATAN KERAS (hari ke-10): LHI petugas berikut belum diisi:'||chr(10)||v_names||chr(10)||'Jika hari ini$q$);
  d := replace(d, $q$: '||v_names||'. $q$, $q$:'||chr(10)||v_names||chr(10)||'$q$);
  if d = o or position('lhi_numbered_names' in d) = 0 or position($q$'||v_names||'. $q$ in d) > 0 then
    raise exception 'Penggantian teks penjadwal tidak lengkap; tidak ada perubahan.';
  end if;
  execute d;
end $mig$;

update public.lhi_discipline_notifications
set message = 'Peringatan 2: petugas berikut belum menginput LHI selama 5 hari (hari ke-5):'||chr(10)||
              public.lhi_numbered_names(array['Kabul Wardoyo','Teguh Iman Wahyudi'])||chr(10)||
              'Mohon saling mengingatkan agar LHI segera diinput.'
where event_key like 'LHI_STAGE_5:2026-12-06:%' and read_at is null;
