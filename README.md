# Laporan Harian IPSRS (LHI)

Aplikasi operasional IPSRS. Repository ini adalah **kode utama** aplikasi.

## Mulai dari sini

**Dokumen induk:** [MASTER_PROJECT.md](MASTER_PROJECT.md). Berisi arsitektur, aturan kerja, alur perubahan sampai produksi, peta file, modul, fungsi server, database, cadangan, riwayat, dan isu terbuka.

Dokumen pendamping:
- [README-FORM-BLOK-APLIKASI.md](README-FORM-BLOK-APLIKASI.md): spesifikasi fitur Form Blok Aplikasi LHI.
- [LOCK_REGISTER.yaml](LOCK_REGISTER.yaml), [BASELINE_REGISTER.yaml](BASELINE_REGISTER.yaml), [REGRESSION_MATRIX.yaml](REGRESSION_MATRIX.yaml): register status modul, checkpoint, dan daftar uji.

## Arsitektur singkat

- **GitHub:** kode utama dan riwayat perubahan; menjalankan audit, uji, dan pemasangan otomatis.
- **Cloudflare:** hosting tampilan aplikasi (Worker `laporan-harian-ipsrs`).
- **Supabase:** tempat data (PostgreSQL) dan tempat berjalannya fungsi server.

Semua perubahan ditulis di GitHub, lolos audit, lalu dipasang otomatis oleh GitHub ke Cloudflare dan Supabase.
