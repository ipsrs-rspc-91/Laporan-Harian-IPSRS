-- Temuan R134 (Audit Tahap 24, 09-12-2026): dua fungsi pemicu dari aturan blokir lama 31-10-2026 tertinggal
-- di database. Pemicunya sudah dicopot oleh migrasi 20261205211416 (aturan Form Blok baru), dan tidak ada
-- fungsi lain, fungsi server, jadwal, atau aturan akses yang memanggilnya.
-- Diuji di produksi 09-12-2026 dalam blok yang dibatalkan: terbuang tanpa ketergantungan; penjadwal tetap ada.
-- Rollback: jalankan ulang definisi fungsi dari
--   20261031195642_reactivate_day8_staff_on_valid_lhi_20261101.sql (reactivate_lhi_staff_after_report)
--   20261031201917_protect_lhi_manual_unblock_from_scheduler_20261101.sql (protect_lhi_manual_unblock_status)
drop function if exists public.protect_lhi_manual_unblock_status();
drop function if exists public.reactivate_lhi_staff_after_report();
