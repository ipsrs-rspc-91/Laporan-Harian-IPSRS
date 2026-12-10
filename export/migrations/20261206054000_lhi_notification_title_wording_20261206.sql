-- Permintaan KA IPSRS 06-12-2026: judul peringatan dibuat tidak rancu.
-- "Peringatan 2 LHI (hari ke-5)" menjadi "Peringatan ke-2 (hari ke-5)", dan kata "LHI" di judul dihapus.
-- Berlaku untuk penjadwal (notifikasi berikutnya) dan notifikasi yang sudah terkirim.

do $mig$
declare
  d text := pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);
  n text := d;
  pairs text[][] := array[
    array[$a$'Peringatan 1 LHI (hari ke-4)'$a$, $b$'Peringatan ke-1 (hari ke-4)'$b$],
    array[$a$'Peringatan 2 LHI (hari ke-5)'$a$, $b$'Peringatan ke-2 (hari ke-5)'$b$],
    array[$a$'Peringatan 3 LHI (hari ke-6)'$a$, $b$'Peringatan ke-3 (hari ke-6)'$b$],
    array[$a$'Peringatan terakhir LHI (hari ke-7)'$a$, $b$'Peringatan terakhir (hari ke-7)'$b$],
    array[$a$'PERINGATAN KERAS LHI (hari ke-10)'$a$, $b$'PERINGATAN KERAS (hari ke-10)'$b$],
    array[$a$'Peringatan 1: petugas berikut$a$, $b$'Peringatan ke-1: petugas berikut$b$],
    array[$a$'Peringatan 2: petugas berikut$a$, $b$'Peringatan ke-2: petugas berikut$b$],
    array[$a$'Peringatan 3: petugas berikut$a$, $b$'Peringatan ke-3: petugas berikut$b$]
  ];
  i int;
begin
  for i in 1..array_length(pairs,1) loop
    if position(pairs[i][1] in n) = 0 then
      raise exception 'Teks tidak ditemukan di penjadwal: %', pairs[i][1];
    end if;
    n := replace(n, pairs[i][1], pairs[i][2]);
  end loop;
  execute n;
end $mig$;

-- Notifikasi yang sudah terkirim ikut diperbarui agar tampilan konsisten.
update public.lhi_discipline_notifications set
  subject = replace(replace(replace(replace(replace(subject,
    'Peringatan 1 LHI (hari ke-4)','Peringatan ke-1 (hari ke-4)'),
    'Peringatan 2 LHI (hari ke-5)','Peringatan ke-2 (hari ke-5)'),
    'Peringatan 3 LHI (hari ke-6)','Peringatan ke-3 (hari ke-6)'),
    'Peringatan terakhir LHI (hari ke-7)','Peringatan terakhir (hari ke-7)'),
    'PERINGATAN KERAS LHI (hari ke-10)','PERINGATAN KERAS (hari ke-10)'),
  message = regexp_replace(message, '^Peringatan ([123]): ', 'Peringatan ke-\1: ')
where subject in ('Peringatan 1 LHI (hari ke-4)','Peringatan 2 LHI (hari ke-5)','Peringatan 3 LHI (hari ke-6)',
                  'Peringatan terakhir LHI (hari ke-7)','PERINGATAN KERAS LHI (hari ke-10)');
