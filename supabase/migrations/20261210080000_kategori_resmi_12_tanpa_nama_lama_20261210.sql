-- Daftar resmi 12 kategori laporan (keputusan KA IPSRS 10-12-2026). Penerjemah nama kategori lama (daftar 8:
-- PEMELIHARAAN RUTIN SESUAI JADWAL, PERBAIKAN SAJA, PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT, dan lainnya) dihapus:
-- aplikasi kini mengirim langsung salah satu dari 12 kategori, dan pilihan "dengan penggantian spare part /
-- material / unit" dikirim sebagai tanda terpisah (DenganPenggantian), bukan sebagai nama kategori.
-- Laporan lama tidak berubah: semua 3.473 laporan aktif sudah memakai 12 kategori sejak 11-10-2026.
CREATE OR REPLACE FUNCTION public.enforce_final_report_kategori()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  kategori_masuk text := upper(regexp_replace(trim(coalesce(NEW.kategori, '')), '[[:space:]]+', ' ', 'g'));
  kategori_resmi text[] := ARRAY[
    'PEMELIHARAAN',
    'PERBAIKAN',
    'PEMERIKSAAN / INSPEKSI',
    'PERMINTAAN LAYANAN',
    'PERTEMUAN / KOORDINASI',
    'ADMINISTRASI / MANAJEMEN',
    'MONITORING',
    'KUNJUNGAN',
    'PENGUJIAN / ANALISA',
    'PELATIHAN',
    'PROYEK / RENOVASI',
    'LAINNYA'
  ];
BEGIN
  IF TG_OP = 'INSERT' OR NEW.kategori IS DISTINCT FROM OLD.kategori THEN
    IF NOT (kategori_masuk = ANY(kategori_resmi)) THEN
      RAISE EXCEPTION 'Kategori laporan harus salah satu dari 12 kategori baku IPSRS.';
    END IF;
    NEW.kategori := kategori_masuk;
  END IF;
  RETURN NEW;
END;
$function$;
