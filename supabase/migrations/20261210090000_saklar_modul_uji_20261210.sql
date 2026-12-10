-- Saklar modul uji coba (MASTER_PROJECT Bagian 6.4, keputusan KA IPSRS 10-12-2026).
-- Setiap modul baru mulai di tahap UJI_KA (hanya akun KA IPSRS), lalu BERTAHAP (petugas terpilih),
-- SEMUA (masa pemantauan 30 hari tanpa error), lalu TETAP (masuk aplikasi utama).
-- Hanya dibaca dan diubah fungsi server ipsrs-api (kunci layanan); pengguna login dan tamu tidak punya akses.
create table if not exists public.modul_uji (
  kode text primary key check (kode ~ '^[a-z0-9-]{2,40}$'),
  nama text not null check (length(nama) between 2 and 80),
  keterangan text,
  tahap text not null default 'UJI_KA' check (tahap in ('UJI_KA','BERTAHAP','SEMUA','TETAP')),
  petugas_terpilih text[] not null default '{}',
  mulai_pantau_at timestamptz,
  tetap_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists public.modul_uji_error (
  error_id bigint generated always as identity primary key,
  kode text not null references public.modul_uji(kode) on delete cascade,
  sumber text not null check (sumber in ('PERANGKAT','SERVER')),
  staff_id text,
  pesan text not null check (length(pesan) <= 500),
  terjadi_at timestamptz not null default now()
);
create index if not exists modul_uji_error_kode_waktu_idx on public.modul_uji_error (kode, terjadi_at desc);

alter table public.modul_uji enable row level security;
alter table public.modul_uji_error enable row level security;
revoke all on public.modul_uji from public, anon, authenticated;
revoke all on public.modul_uji_error from public, anon, authenticated;
grant select, insert, update, delete on public.modul_uji to service_role;
grant select, insert, delete on public.modul_uji_error to service_role;

comment on table public.modul_uji is 'Saklar modul uji coba: tahap UJI_KA, BERTAHAP, SEMUA, TETAP (MASTER_PROJECT Bagian 6.4).';
comment on table public.modul_uji_error is 'Error modul uji dari perangkat dan server; dasar hitungan 30 hari lancar.';
