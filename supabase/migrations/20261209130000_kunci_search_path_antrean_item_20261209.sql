-- Temuan R132 (Audit Tahap 23, 09-12-2026): fungsi pemicu antrean peninjauan item baru berjalan dengan hak
-- pemilik database (SECURITY DEFINER) tetapi search_path-nya 'public', lebih longgar dari fungsi lain.
-- Semua nama di dalamnya sudah lengkap (public.*), jadi cukup dikunci ke search_path kosong.
-- Diuji di produksi 09-12-2026 dalam blok yang dibatalkan: item baru tetap masuk antrean dengan nama area benar.
-- Rollback: alter function public.queue_new_master_item_for_review() set search_path = public;
alter function public.queue_new_master_item_for_review() set search_path = '';
