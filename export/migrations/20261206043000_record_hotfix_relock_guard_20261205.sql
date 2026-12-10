-- Mencatat hotfix darurat 05-12-2026 13.25 WIB ke riwayat migrasi.
-- Hotfix ini dulu diterapkan langsung di Supabase (tidak lewat GitHub). Isinya sama persis
-- dengan yang berjalan di produksi, sehingga penerapan ulang tidak mengubah perilaku.
-- Fungsi: kelonggaran yang berhasil tidak boleh me-reset tanggal acuan hitung LHI.
CREATE OR REPLACE FUNCTION public.lhi_guard_discipline_reset_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  -- Hotfix 2026-12-05: kelonggaran yang berhasil tidak boleh me-reset acuan hitung
  -- (penyebab blokir global terkunci ulang otomatis). Reset hanya saat aktivasi kembali.
  if new.lhi_discipline_reset_at is distinct from old.lhi_discipline_reset_at
     and new.status is not distinct from old.status then
    new.lhi_discipline_reset_at := old.lhi_discipline_reset_at;
  end if;
  return new;
end; $function$;

drop trigger if exists trg_lhi_guard_discipline_reset_at on public.staff;
create trigger trg_lhi_guard_discipline_reset_at before update of lhi_discipline_reset_at on public.staff
for each row execute function public.lhi_guard_discipline_reset_at();
