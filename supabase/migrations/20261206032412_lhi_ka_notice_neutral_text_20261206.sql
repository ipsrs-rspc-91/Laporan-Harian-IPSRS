-- Keputusan KA IPSRS 06-12-2026: pengecualian blokir individual adalah hak prerogatif KA IPSRS
-- dan tidak diumumkan. Notifikasi hari ke-8/9 untuk KA IPSRS memakai teks peringatan biasa.
do $mig$
declare
  d text := pg_get_functiondef('public.run_lhi_discipline_scheduler'::regproc);
  n text;
begin
  n := replace(d, $a$'Peringatan LHI KA IPSRS',
      'Peringatan: KA IPSRS berikut belum menginput LHI:'||chr(10)||v_names||chr(10)||'KA IPSRS dikecualikan dari blokir hak akses individual. Jika mencapai hari ke-11, APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.'$a$,
      $b$'Peringatan LHI',
      'Peringatan: petugas berikut belum menginput LHI:'||chr(10)||v_names||chr(10)||'Mohon saling mengingatkan agar LHI segera diinput.'$b$);
  if n = d then raise exception 'teks tidak cocok'; end if;
  execute n;
end $mig$;
