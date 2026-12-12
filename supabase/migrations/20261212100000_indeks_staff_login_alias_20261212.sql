-- Audit ulang menyeluruh 12-12-2026 (penasihat kinerja Supabase): kunci asing staff_login_alias.staff_id belum punya
-- indeks. Indeks ini mempercepat pencarian nama login per petugas dan pemeriksaan kunci asing saat data petugas diubah.
create index if not exists staff_login_alias_staff_id_idx on public.staff_login_alias (staff_id);
