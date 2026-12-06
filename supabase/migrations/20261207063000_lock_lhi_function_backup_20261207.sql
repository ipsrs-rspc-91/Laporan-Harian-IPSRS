-- Keamanan (audit 07-12-2026): tabel titik pemulihan lhi_function_backup_20261206 tanpa RLS
-- dan dapat dibaca/diubah/dikosongkan oleh setiap pengguna login lewat jalur data langsung.
-- Dikunci agar hanya server (service_role) yang dapat mengaksesnya. Isi tidak diubah.
alter table public.lhi_function_backup_20261206 enable row level security;
revoke all on table public.lhi_function_backup_20261206 from public, anon, authenticated;
