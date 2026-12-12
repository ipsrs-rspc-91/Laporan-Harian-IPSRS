-- Audit ulang Tahap 20 (12-12-2026): fungsi pemicu private.protect_report_identity (pemicu trg_protect_report_identity
-- pada public.reports) masih dapat dipanggil peran anon dan authenticated. Migrasi 20261209150000 menutup hak panggil
-- fungsi pemicu di skema public saja, sehingga fungsi di skema private terlewat. Fungsi pemicu tidak membutuhkan hak
-- EXECUTE dari pemanggil agar pemicunya berjalan.
-- Diuji di produksi 12-12-2026 dalam blok yang dibatalkan: sesudah dicabut, anon dan authenticated tidak lagi punya
-- hak panggil; sebagai service_role, ubah laporan biasa tetap berjalan dan penggantian pemilik laporan tetap ditolak
-- ("Identitas pemilik laporan tidak dapat diubah").
-- Rollback: grant execute on function private.protect_report_identity() to anon, authenticated;
revoke execute on function private.protect_report_identity() from public, anon, authenticated;
