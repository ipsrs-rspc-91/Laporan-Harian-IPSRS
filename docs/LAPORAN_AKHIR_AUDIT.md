# Laporan Akhir Audit Kode LHI

Aplikasi: Laporan Harian IPSRS (LHI), RS Puri Cinere
Pemilik: KA IPSRS, Herry Hidayat
Masa audit: 07-12-2026 sampai 10-12-2026
Rincian per butir: `docs/REGISTER_TEMUAN_AUDIT.md`. Riwayat dan keputusan: `MASTER_PROJECT.md` Bagian 18 dan 24.

## 1. Ringkasan

| Ukuran | Hasil |
|---|---|
| Tahap baca baris demi baris | 26 dari 26 selesai, ditambah cek ulang seluruh tahap |
| Butir temuan di register | 66 |
| Selesai | 65 |
| Ditunda karena berbayar | 1 (B3) |
| Masih terbuka | 0 |
| Laporan gagal (issue) GitHub yang terbuka | 0 |
| Tes browser otomatis | 59, semua lolos |
| Perbandingan tangkapan layar | 80 halaman; 79 sama, 1 beda karena efek buram yang sudah dikenal |
| Riwayat perubahan database | 95 di produksi, sama dengan GitHub |
| Fungsi server Supabase | 6, sama dengan GitHub |
| Tabel cadangan lama di database | 0 (37 tabel diarsipkan lalu dihapus) |

## 2. Hasil utama per kelompok

1. **Keamanan.** Kode Reset KA disimpan dengan PBKDF2-SHA256 600.000 putaran dan garam acak (R13, sudah diperkuat KA 10-12). Fungsi LHI hanya menerima permintaan dari alamat aplikasi resmi (R137). Password baru yang umum, berpola, atau memuat nama/ID ditolak (pengganti gratis B3). Skrip dari CDN dikunci sidik jarinya (SRI). Tombol izin Hak Akses tidak bisa disisipi teks berbahaya (X1). Cabang main GitHub tidak bisa dihapus atau ditimpa paksa (B10).
2. **Kebenaran data.** Edit laporan bersamaan tidak lagi saling menimpa (versi bentrok ditolak). Isian jumlah divalidasi server. Bulan bawaan mengikuti WIB. Riwayat laporan yang gagal tersimpan tercatat di jejak audit.
3. **Satu sumber data.** Satu fungsi pengaman teks (X1), satu cara menampilkan peran (R21), daftar Seksi/Tim dan nama login tidak lagi ditulis mati di tampilan, gaya tampilan modul berada di file CSS masing-masing (X4).
4. **Kode mati.** Aksi server, fungsi database, fungsi server, file penanda, dan tabel kosong yang tidak dipakai sudah dibuang.
5. **Tampilan dan pesan.** Label Bahasa Indonesia, gaya tempel Dashboard dan Laporan dipindah ke CSS, pesan kesalahan server tidak membocorkan detail teknis.
6. **Pemasangan dan pemantauan.** Hanya GitHub yang memasang aplikasi (pemasang otomatis Cloudflare dimatikan). Pemasangan berhenti bila audit gagal, bila database diubah di luar GitHub, atau bila versi file tidak dinaikkan. Pemantau produksi memeriksa login dan pembatas asal halaman.

## 3. Penutup audit (10-12-2026)

| Langkah | Hasil |
|---|---|
| Pembersihan server | 3 fungsi server lama dan tabel migration_errors dihapus |
| B8 tabel cadangan | 37 tabel, 4.952 baris diarsipkan ke bucket privat `arsip-cadangan-lhi/arsip-2026-12-10` (dicek ulang, 0 gagal), lalu dihapus lewat migrasi `20261210060000` |
| R13 kode Reset | Diperkuat KA pukul 11.12 WIB, jejak audit no. 8477 |
| B10 cabang main | Ruleset "Lindungi main" aktif, tanpa pengecualian akun; pengiriman perubahan biasa tetap lolos |
| X1 dan X4 | Selesai; terlewat dari cek ulang pagi dan diselesaikan siang harinya |

## 4. Ditunda

**B3 perlindungan password bocor Supabase.** Status: BERBAYAR, hanya ada di paket Pro Supabase (mulai 25 USD per bulan); proyek LHI memakai paket Free. Alasan ditunda: keputusan KA untuk melewati fitur berbayar. Pengganti gratis sudah aktif (lihat 2.1). Peringatan ini masih muncul di penasihat keamanan Supabase dan memang diharapkan.

## 5. Catatan dari penasihat Supabase (tingkat info, bukan kesalahan)

1. 12 tabel memakai RLS tanpa aturan baca. Ini disengaja: tabel itu hanya dibaca fungsi server, tidak oleh browser.
2. 10 indeks belum pernah dipakai. Data masih kecil sehingga database memilih membaca langsung; indeks dibiarkan karena akan berguna saat data bertambah.
3. Kaitan `staff_login_alias` ke `staff` tanpa indeks. Tabel hanya 41 baris; dampaknya tidak terukur.

## 6. Pekerjaan lanjutan yang disarankan (di luar audit kode)

Diambil dari `MASTER_PROJECT.md` Bagian 25:

1. Akun uji per peran agar login, RLS, dan fitur F-09 sampai F-11 bisa diuji otomatis dengan server asli.
2. Latihan pemulihan database dari cadangan, dan memastikan jadwal cadangan bawaan Supabase.
3. Kecepatan kunjungan pertama di jaringan 4G lemah (3,60 detik, target 3 detik).
4. Lingkungan staging.
5. Prosedur pemusnahan data yang melewati masa simpan (diperlukan mulai 2027).
6. Penyelarasan isi `MASTER_PROJECT.md` Bagian 6, 6.1, 14, 19, dan 25 dengan kondisi sesudah audit, termasuk keputusan jumlah kategori (8 atau 12) dan pemakaian variabel warna CSS.
