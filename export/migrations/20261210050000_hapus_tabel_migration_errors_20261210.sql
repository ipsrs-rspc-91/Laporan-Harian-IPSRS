-- Penutup audit P5 (10-12-2026), atas persetujuan KA IPSRS: tabel migration_errors adalah sisa pindahan data dari
-- Google Sheets (September 2026). Isinya 0 baris, tidak dipakai kode mana pun, dan tidak ada objek database yang
-- bergantung padanya. Salinan strukturnya tetap ada di skema cadangan rollback_20260926_1816 (ditinjau 13-12).
-- Diuji di produksi 10-12-2026 dalam blok yang dibatalkan: terhapus tanpa ketergantungan.
-- Rollback: create table public.migration_errors (like rollback_20260926_1816.migration_errors including all);
drop table if exists public.migration_errors;
