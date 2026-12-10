-- Audit Kelompok 1 temuan B1 (08-12-2026, disetujui KA IPSRS).
-- Semua penulisan data harus lewat server ipsrs-api (service_role) supaya tercatat di
-- riwayat edit dan jejak audit serta melewati pemeriksaan server (kolom wajib, Mode Blok).
-- Tampilan aplikasi dan fungsi database tidak pernah memakai jalur tulis langsung ini
-- (sudah diperiksa 08-12-2026). Hak baca (SELECT) dan aturan baca tetap seperti semula.
-- Sudah diuji dulu dengan blok uji yang dibatalkan: aturan tulis 0, tabel bisa ditulis 0.

drop policy if exists reports_insert_own on public.reports;
drop policy if exists reports_update_authorized on public.reports;
drop policy if exists access_settings_insert_ka on public.access_settings;
drop policy if exists access_settings_update_ka on public.access_settings;
drop policy if exists access_settings_delete_ka on public.access_settings;
drop policy if exists edit_permissions_insert_ka on public.edit_permissions;
drop policy if exists edit_permissions_update_ka on public.edit_permissions;
drop policy if exists edit_permissions_delete_ka on public.edit_permissions;

-- Termasuk TRUNCATE (mengosongkan seluruh tabel), yang tidak tersaring aturan per baris.
revoke insert, update, delete, truncate on
  public.reports,
  public.audit_log,
  public.report_history,
  public.access_settings,
  public.edit_permissions,
  public.master_data,
  public.migration_errors
from authenticated, anon;
