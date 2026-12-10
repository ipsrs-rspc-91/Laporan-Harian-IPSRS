-- Keputusan KA IPSRS 06-12-2026: selama masa kelonggaran 5 hari (120 jam), SEMUA petugas
-- dapat membuka aplikasi untuk mengisi LHI. Tidak ada blokir hak akses individual selama
-- kelonggaran, termasuk petugas yang tidak tercantum dalam daftar kewajiban kelonggaran.
-- Peringatan tetap dikirim. Teks peringatan hari ke-7 dan ke-10 disesuaikan saat kelonggaran
-- (tindakan berlaku setelah kelonggaran berakhir). Petugas hari ke-8/9 selama kelonggaran
-- tercantum dalam peringatan biasa. Setelah kelonggaran berakhir, aturan normal berlaku.

do $mig$
declare
  d text := pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);
  pairs text[][] := array[
    -- 1. variabel status kelonggaran
    array[$a$v_nka text[] := '{}';$a$,
          $b$v_nka text[] := '{}'; v_grace_active boolean := false;$b$],
    -- 2. status kelonggaran dihitung sebelum memeriksa petugas
    array[$a$  for r in
    select s.staff_id, s.nama, s.bidang, s.role,$a$,
          $b$  v_grace_active := exists (select 1 from public.lhi_discipline_incidents where status='GRACE');

  for r in
    select s.staff_id, s.nama, s.bidang, s.role,$b$],
    -- 3. hari ke-8/9 selama kelonggaran masuk peringatan biasa
    array[$a$if r.d in (8,9) and upper(coalesce(r.role,'')) = 'KA_IPSRS' then$a$,
          $b$if r.d in (8,9) and (upper(coalesce(r.role,'')) = 'KA_IPSRS' or v_grace_active) then$b$],
    -- 4. tidak ada blokir individual selama kelonggaran
    array[$a$       and not exists (select 1 from public.lhi_discipline_obligations o
                       join public.lhi_discipline_incidents i on i.incident_id=o.incident_id
                       where o.staff_id=r.staff_id and i.status='GRACE' and o.excluded_at is null) then$a$,
          $b$       and not v_grace_active then$b$],
    -- 5. teks hari ke-7 saat kelonggaran
    array[$a$'Jika hari ini belum menginput LHI, pukul 00.01 WIB nanti malam hak akses aplikasi petugas tersebut DIBLOKIR.'$a$,
          $b$case when v_grace_active
          then 'Masa kelonggaran sedang berlaku. Jika belum menginput LHI sampai masa kelonggaran berakhir, hak akses aplikasi petugas tersebut DIBLOKIR.'
          else 'Jika hari ini belum menginput LHI, pukul 00.01 WIB nanti malam hak akses aplikasi petugas tersebut DIBLOKIR.' end$b$],
    -- 6. teks hari ke-10 saat kelonggaran
    array[$a$'Jika hari ini belum diisi, pukul 00.01 WIB nanti malam APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.'$a$,
          $b$case when v_grace_active
          then 'Masa kelonggaran sedang berlaku. Jika belum diisi sampai masa kelonggaran berakhir, APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.'
          else 'Jika hari ini belum diisi, pukul 00.01 WIB nanti malam APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.' end$b$]
  ];
  i int;
  cnt int;
begin
  for i in 1..array_length(pairs,1) loop
    cnt := (length(d) - length(replace(d, pairs[i][1], ''))) / length(pairs[i][1]);
    if cnt <> 1 then
      raise exception 'Langkah % : teks harus muncul tepat 1 kali, ditemukan %', i, cnt;
    end if;
    d := replace(d, pairs[i][1], pairs[i][2]);
  end loop;
  execute d;
end $mig$;
