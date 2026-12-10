-- Hapus tabel cadangan lama (penutup audit B8), atas persetujuan KA IPSRS 10-12-2026.
-- Seluruh isi sudah diarsipkan dan dicek ulang (37 tabel, 4952 baris, 0 gagal) di bucket privat
-- Supabase Storage arsip-cadangan-lhi/arsip-2026-12-10. Bila arsip tidak lengkap, migrasi ini berhenti.
-- Sebelum menghapus sudah dicek: tidak ada view, foreign key, fungsi, atau jadwal cron yang memakai tabel ini.
do $$
begin
  if (select count(*) from storage.objects where bucket_id = 'arsip-cadangan-lhi'
        and name like 'arsip-2026-12-10/%') < 38 then
    raise exception 'Arsip tabel cadangan belum lengkap; penghapusan dibatalkan.';
  end if;
end $$;

-- Kelompok A: salinan sebelum perubahan 26-09 (8 tabel).
drop schema if exists rollback_20260926_1816 cascade;
-- Kelompok B: titik simpan Tahap 1 tanggal 02-11 (10 tabel).
drop schema if exists lhi_stage1_checkpoint_20261102 cascade;
-- Kelompok C: kembaran titik simpan 02-11 di schema public (7 tabel).
drop table if exists public.lhi_access_settings_backup_20261102;
drop table if exists public.lhi_agung_obligations_backup_20261102;
drop table if exists public.lhi_cron_job_backup_20261102;
drop table if exists public.lhi_discipline_scheduler_backup_20261102;
drop table if exists public.lhi_incidents_backup_20261102;
drop table if exists public.lhi_staff_agung_backup_20261102;
-- Kelompok D: salinan kode fungsi server 02-11 (kodenya ada di GitHub).
drop table if exists private.lhi_stage2_edge_backup_20261102;
-- Kelompok E: salinan sebelum perbaikan 5 dan 6 Desember (11 tabel).
drop table if exists public.lhi_access_settings_backup_20261205;
drop table if exists public.lhi_cron_job_backup_20261205;
drop table if exists public.lhi_function_backup_20261206;
drop table if exists public.lhi_functions_backup_20261205;
drop table if exists public.lhi_incidents_backup_20261205;
drop table if exists public.lhi_notifications_backup_20261205;
drop table if exists public.lhi_obligations_backup_20261205;
drop table if exists public.lhi_staff_backup_20261205;
drop table if exists public.lhi_triggers_backup_20261205;
-- Kelompok F: salinan reklasifikasi Oktober (3 tabel).
drop table if exists public.master_data_sipil_backup_20261010;
drop table if exists public.report_elektromedik_snapshot_20261012;
drop table if exists public.report_reclass_snapshot_20261011;
