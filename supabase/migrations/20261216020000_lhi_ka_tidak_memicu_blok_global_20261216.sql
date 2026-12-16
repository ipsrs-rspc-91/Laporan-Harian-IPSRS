-- Keputusan KA IPSRS 16-12-2026: KA IPSRS dikecualikan dari pemicu Mode Blok global hari ke-11.
-- Sebelumnya KA IPSRS hanya dikecualikan dari blokir hak akses individual (06-12-2026) tetapi
-- tetap memicu blokir global. Pengecualian ini hak prerogatif KA IPSRS dan tidak diumumkan:
-- KA IPSRS tetap wajib mengisi LHI, tetap tercantum dalam peringatan hari ke-4 sampai ke-7,
-- dan mulai hari ke-8 tercantum dalam peringatan biasa ("Peringatan LHI") setiap hari,
-- bukan dalam PERINGATAN KERAS hari ke-10 yang mengancam blokir global.
--
-- Yang diubah:
-- 1. run_lhi_discipline_scheduler
--    a. KA IPSRS hari ke-8 ke atas masuk peringatan biasa (dulu hanya hari ke-8 dan ke-9).
--    b. KA IPSRS tidak masuk daftar PERINGATAN KERAS hari ke-10.
--    c. KA IPSRS tidak menjadi pemicu blokir global hari ke-11.
--    d. Evaluasi akhir masa kelonggaran tidak menghitung kewajiban KA IPSRS, sehingga
--       kewajiban KA yang belum dipenuhi tidak mengaktifkan kembali blokir global.
-- 2. open_lhi_global_grace: KA IPSRS tidak dimasukkan ke daftar kewajiban kelonggaran.
-- 3. lhi_global_block_triggers: nama KA IPSRS tidak tampil sebagai pemicu di Form Blok.

do $mig$
declare
  d text;
  pairs text[][];
  i int;
  cnt int;
begin
  -- 1. Penjadwal disiplin LHI
  d := pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);
  pairs := array[
    array[$a$if r.d in (8,9) and (upper(coalesce(r.role,'')) = 'KA_IPSRS' or v_grace_active) then$a$,
          $b$if (r.d >= 8 and upper(coalesce(r.role,'')) = 'KA_IPSRS') or (r.d in (8,9) and v_grace_active) then$b$],
    array[$a$if r.d = 10 then v_n10 := v_n10 || r.nama; end if;$a$,
          $b$if r.d = 10 and upper(coalesce(r.role,'')) <> 'KA_IPSRS' then v_n10 := v_n10 || r.nama; end if;$b$],
    array[$a$    if r.d >= 11 then
      v_trig := v_trig || (r.nama||' (hari ke-'||r.d||')');$a$,
          $b$    if r.d >= 11 and upper(coalesce(r.role,'')) <> 'KA_IPSRS' then
      v_trig := v_trig || (r.nama||' (hari ke-'||r.d||')');$b$],
    array[$a$and o.excluded_at is null
        and s.status = any(c_monitored);$a$,
          $b$and o.excluded_at is null
        and s.status = any(c_monitored) and upper(coalesce(s.role,'')) <> 'KA_IPSRS';$b$],
    array[$a$o.excluded_at is null and s.status = any(c_monitored);$a$,
          $b$o.excluded_at is null and s.status = any(c_monitored) and upper(coalesce(s.role,'')) <> 'KA_IPSRS';$b$]
  ];
  for i in 1..array_length(pairs,1) loop
    cnt := (length(d) - length(replace(d, pairs[i][1], ''))) / length(pairs[i][1]);
    if cnt <> 1 then
      raise exception 'Penjadwal langkah % : teks harus muncul tepat 1 kali, ditemukan %', i, cnt;
    end if;
    d := replace(d, pairs[i][1], pairs[i][2]);
  end loop;
  execute d;

  -- 2. Daftar kewajiban masa kelonggaran
  d := pg_get_functiondef('public.open_lhi_global_grace'::regproc);
  pairs := array[
    array[$a$      and public.lhi_day_number(s.staff_id, v_today) >= 8
$a$,
          $b$      and public.lhi_day_number(s.staff_id, v_today) >= 8
      and upper(coalesce(s.role,'')) <> 'KA_IPSRS'
$b$]
  ];
  for i in 1..array_length(pairs,1) loop
    cnt := (length(d) - length(replace(d, pairs[i][1], ''))) / length(pairs[i][1]);
    if cnt <> 1 then
      raise exception 'Kelonggaran langkah % : teks harus muncul tepat 1 kali, ditemukan %', i, cnt;
    end if;
    d := replace(d, pairs[i][1], pairs[i][2]);
  end loop;
  execute d;
end $mig$;

-- 3. Daftar pemicu yang ditampilkan Form Blok
create or replace function public.lhi_global_block_triggers()
 returns table(staff_id text, nama text, jabatan text, hari_ke integer)
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select s.staff_id, s.nama, s.jabatan, public.lhi_day_number(s.staff_id) as hari_ke
  from public.staff s
  where s.status = any(array['Aktif','DIBLOKIR_LHI_7_HARI','Nonaktif_LHI_HARI_8'])
    and upper(coalesce(s.role,'')) <> 'KA_IPSRS'
    and public.lhi_day_number(s.staff_id) >= 11
  order by hari_ke desc, s.nama;
$function$;
