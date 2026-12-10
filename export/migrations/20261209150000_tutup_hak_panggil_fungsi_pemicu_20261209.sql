-- Temuan R135 (Audit Tahap 25, 09-12-2026): 12 fungsi biasa (11 fungsi pemicu dan lhi_numbered_names) masih
-- dapat dipanggil oleh peran anon dan authenticated, tidak sesuai aturan 24-09-2026 yang menutup semua jalur
-- dari luar. Fungsi pemicu tidak membutuhkan hak EXECUTE agar pemicunya berjalan, dan lhi_numbered_names hanya
-- dipakai penjadwal (berjalan sebagai pemilik fungsi). Tidak ada fungsi server yang memanggilnya lewat rpc.
-- Diuji di produksi 09-12-2026 dalam blok yang dibatalkan: sebagai service_role, simpan laporan, ubah laporan,
-- dan ubah master tetap berjalan; waktu simpan tetap diisi server; kategori asing tetap ditolak.
-- Rollback: grant execute on function <nama fungsi> to public;
revoke execute on function
  public.enforce_final_report_kategori(),
  public.guard_report_item_required(),
  public.lhi_append_only_guard(),
  public.lhi_guard_discipline_reset_at(),
  public.lhi_numbered_names(text[]),
  public.prevent_duplicate_master_item(),
  public.prevent_kategori_master_mutation(),
  public.set_master_data_updated_at(),
  public.set_report_created_at(),
  public.set_reports_updated_at(),
  public.set_staff_updated_at(),
  public.validate_master_data_parent()
from public, anon, authenticated;
