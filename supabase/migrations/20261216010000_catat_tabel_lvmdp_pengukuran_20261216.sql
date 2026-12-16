-- Audit 16-12-2026: tabel public.lvmdp_pengukuran dibuat langsung di database pada 14-12-2026 (tanpa file migrasi),
-- berisi angka LVMDP (suhu trafo, ampere tertinggi) yang dibaca dari laporan Cek List Utilitas lama berteks bebas.
-- File ini mencatat bentuk tabel tersebut di GitHub agar database baru atau pemulihan menghasilkan tabel yang sama.
-- Di produksi tabel sudah ada dengan bentuk persis ini, sehingga seluruh perintah di bawah tidak mengubah apa pun
-- (create table if not exists, batasan dan RLS dipasang hanya bila belum ada). Data tidak disentuh.
-- Diuji di produksi 16-12-2026 dalam blok yang dibatalkan: tabel, 15 baris, 3 batasan, RLS, dan hak akses sama
-- sebelum dan sesudah.
create table if not exists public.lvmdp_pengukuran (
  report_id text not null,
  tanggal date not null,
  pukul time without time zone,
  staff_id text,
  nama_petugas text,
  suhu_trafo_c numeric(6,2),
  ampere_tertinggi_a numeric(8,2),
  fase text,
  klasifikasi_arus text not null default 'arus_tertinggi',
  sumber_pengukuran text,
  catatan_normalisasi text,
  dibuat_pada timestamp with time zone not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.lvmdp_pengukuran'::regclass and conname = 'lvmdp_pengukuran_pkey') then
    alter table public.lvmdp_pengukuran add constraint lvmdp_pengukuran_pkey primary key (report_id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.lvmdp_pengukuran'::regclass and conname = 'lvmdp_pengukuran_report_id_fkey') then
    alter table public.lvmdp_pengukuran add constraint lvmdp_pengukuran_report_id_fkey foreign key (report_id) references public.reports(report_id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.lvmdp_pengukuran'::regclass and conname = 'lvmdp_klasifikasi_check') then
    alter table public.lvmdp_pengukuran add constraint lvmdp_klasifikasi_check check (klasifikasi_arus = any (array['arus_tertinggi', 'beban_tercatat']));
  end if;
end $$;

-- Hanya server (service_role) yang membaca tabel ini; aplikasi menerima angkanya lewat ipsrs-api apiCekListData.
alter table public.lvmdp_pengukuran enable row level security;
revoke all on table public.lvmdp_pengukuran from anon, authenticated;

comment on table public.lvmdp_pengukuran is 'Angka LVMDP dari laporan Cek List Utilitas lama tanpa angka baku; dibaca server untuk Grafik Cek List. Satu baris per laporan.';
