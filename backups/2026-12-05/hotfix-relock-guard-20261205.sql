-- Hotfix darurat 05-12-2026 13:25 WIB (diterapkan langsung via koneksi Supabase, tidak tercatat di riwayat migrasi).
-- Mencegah kelonggaran yang berhasil me-reset tanggal acuan hitung LHI (penyebab kunci ulang otomatis 9/14/19 Nov 2026).
-- Rollback: drop trigger trg_lhi_guard_discipline_reset_at on public.staff; drop function public.lhi_guard_discipline_reset_at();
create or replace function public.lhi_guard_discipline_reset_at()
returns trigger language plpgsql set search_path to 'public','pg_temp' as $$
begin
  if new.lhi_discipline_reset_at is distinct from old.lhi_discipline_reset_at
     and new.status is not distinct from old.status then
    new.lhi_discipline_reset_at := old.lhi_discipline_reset_at;
  end if;
  return new;
end; $$;
drop trigger if exists trg_lhi_guard_discipline_reset_at on public.staff;
create trigger trg_lhi_guard_discipline_reset_at before update of lhi_discipline_reset_at on public.staff
for each row execute function public.lhi_guard_discipline_reset_at();
