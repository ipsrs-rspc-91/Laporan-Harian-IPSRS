CREATE OR REPLACE FUNCTION public.enforce_final_report_kategori()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  allowed_categories text[] := ARRAY[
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
    IF NEW.kategori IS NULL OR NOT (NEW.kategori = ANY(allowed_categories)) THEN
      RAISE EXCEPTION 'Kategori laporan harus salah satu dari 12 kategori baku IPSRS.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_final_report_kategori ON public.reports;
CREATE TRIGGER trg_enforce_final_report_kategori
BEFORE INSERT OR UPDATE OF kategori ON public.reports
FOR EACH ROW
EXECUTE FUNCTION public.enforce_final_report_kategori();
