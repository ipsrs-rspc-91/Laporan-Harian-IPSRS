-- Perbaikan 06-12-2026: peringatan tahap tampil ganda.
-- Penyebab: kunci notifikasi memuat md5 daftar nama, sehingga setiap kali daftar nama berubah
-- (misalnya satu petugas sudah input LHI) penjadwal membuat peringatan baru untuk tahap yang sama.
-- Aturan README Form Blok Bagian 4: satu notifikasi per tahap per hari. Nama yang sudah input
-- dihapus saat ditampilkan (nama hidup), bukan dengan membuat notifikasi baru.
-- Blokir hari ke-8 tetap memakai kunci per kejadian karena blokir dapat terjadi pada jam berbeda.

do $mig$
declare
  d text := pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);
  pairs text[][] := array[
    array[$a$'LHI_STAGE_'||v_stage||':'||v_today||':'||md5(array_to_string(v_arr, ', '))$a$,
          $b$'LHI_STAGE_'||v_stage||':'||v_today$b$],
    array[$a$'LHI_STAGE_KA:'||v_today||':'||md5(array_to_string(v_nka, ', '))$a$,
          $b$'LHI_STAGE_KA:'||v_today$b$]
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

-- Bersihkan peringatan ganda yang sudah terbentuk: untuk setiap petugas, tahap, dan tanggal,
-- simpan notifikasi yang paling awal saja.
with ranked as (
  select notification_id,
         row_number() over (
           partition by recipient_staff_id,
                        split_part(event_key, ':', 1),
                        split_part(event_key, ':', 2)
           order by created_at, notification_id) as rn
  from public.lhi_discipline_notifications
  where event_key ~ '^LHI_STAGE_(4|5|6|7|9|10|KA):'
)
delete from public.lhi_discipline_notifications n
using ranked r
where n.notification_id = r.notification_id and r.rn > 1;

-- Samakan kunci notifikasi yang tersisa dengan format baru agar penjadwal tidak membuat ulang.
update public.lhi_discipline_notifications
set event_key = split_part(event_key, ':', 1) || ':' || split_part(event_key, ':', 2)
where event_key ~ '^LHI_STAGE_(4|5|6|7|9|10|KA):[0-9]{4}-[0-9]{2}-[0-9]{2}:';
