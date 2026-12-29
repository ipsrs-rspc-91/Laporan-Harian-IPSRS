# MASTER PROJECT: Laporan Harian IPSRS (LHI)

> **Dokumen induk tunggal proyek.** Disusun mengikuti kaidah dokumentasi perancangan aplikasi (spesifikasi kebutuhan, dokumen desain arsitektur, kamus data, rencana uji, dan tata kelola): tujuan dan kebutuhan, arsitektur dan alur kerja sistem, hak akses dan cakupan data, modul beserta kontraknya, server, database dan kamus data, keamanan, lingkungan, aturan dan standar kerja, alur rilis dan kriteria selesai, pengujian dan keterlacakan, operasional, cadangan, risiko, peta jalan, riwayat, dan tata kelola.
> Dokumen ini menggantikan dan menggabungkan `PROJECT_CONTROL.md`, `MASTER_PROJECT_LHI/00_MASTER_PROJECT.md`, `SOP-UPDATE-DAN-DEPLOY.md`, `AI_AUDIT_PROTOCOL.md`, dan folder `AUDIT/` (digabung 06-12-2026; versi lama tetap ada di riwayat GitHub).

| | |
|---|---|
| **Repository** | `ipsrs-rspc-91/Laporan-Harian-IPSRS`, branch `main` |
| **Pemilik / pemberi keputusan** | KA IPSRS |
| **Versi dokumen** | 6.1 (10-12-2026) |
| **Tahap proyek** | Pengembangan. Tidak ada modul yang dikunci sampai aplikasi stabil 6 bulan (paling cepat 06-06-2027). |

Dokumen pendamping yang tetap terpisah:
- `README.md`: pengantar singkat repository.
- `README-FORM-BLOK-APLIKASI.md`: spesifikasi resmi fitur Form Blok Aplikasi LHI.
- `LOCK_REGISTER.yaml`, `BASELINE_REGISTER.yaml`, `REGRESSION_MATRIX.yaml`: register data (status modul, checkpoint, daftar uji).

### Kesesuaian dengan kaidah dokumen profesional

Dokumen ini disusun agar memuat seluruh bagian yang lazim ada pada dokumentasi aplikasi profesional. Tabel berikut menunjukkan kaidah yang diacu dan bagian yang memenuhinya.

| Kaidah yang diacu | Isi yang diminta kaidah | Bagian di dokumen ini |
|---|---|---|
| Spesifikasi kebutuhan perangkat lunak (ISO/IEC/IEEE 29148) | Tujuan, ruang lingkup, batasan dan asumsi, pengguna, kebutuhan fungsional dan non-fungsional, skenario pengguna dan kriteria penerimaan | 1, 2, 3 |
| Dokumen desain arsitektur (arc42, ISO/IEC/IEEE 42010) | Konteks, strategi solusi, susunan modul, alur saat berjalan, pemasangan, konsep lintas modul, keputusan, risiko, istilah | 4, 6, 10, 12, 18, 22, 2 |
| Desain hak akses dan keamanan (OWASP ASVS) | Peran, cakupan data, autentikasi, pengelolaan rahasia, jejak audit, perlindungan data pribadi | 5, 9 |
| Desain data | Struktur database, kamus data, migrasi, masa simpan | 8, 9.1 |
| Spesifikasi antarmuka layanan (API) | Format permintaan dan jawaban, kode galat, daftar aksi, aturan perubahan | 7, 7.1 |
| Pedoman desain tampilan | Warna, huruf, jarak, ukuran sentuh, komponen, aturan ponsel | 11.1 |
| Standar kode dan konfigurasi | Konvensi, struktur repository, penanganan galat, kontrol versi | 13, 15 |
| Rencana uji (ISO/IEC/IEEE 29119) | Jenis uji, cakupan, keterlacakan kebutuhan ke uji | 19 |
| Manajemen rilis dan perubahan (ITIL) | Alur perubahan, kriteria selesai, penomoran rilis, rollback, log keputusan | 16, 18 |
| Operasional dan kelangsungan layanan (ISO 22301) | Pemantauan, tingkat gangguan, cadangan, RPO dan RTO | 20, 21 |
| Tata kelola proyek | Peta jalan, riwayat, isu terbuka, tanggung jawab, tata kelola dokumen | 23 sampai 26 |
| Dokumentasi pengguna | Panduan pemakaian per peran | Lampiran A |

---

## Daftar isi
1. Pendahuluan
2. Istilah
3. Kebutuhan aplikasi (3.1 Skenario pengguna dan kriteria penerimaan)
4. Arsitektur dan peran setiap layanan (4.1 Gambar arsitektur, 4.2 Alur kerja utama, 4.3 Strategi solusi)
5. Peran dan hak akses (5.1 Cakupan data per peran)
6. Modul aplikasi (6.1 Kontrak modul, 6.2 Batas antar modul, 6.3 Membuat modul baru, 6.4 Siklus hidup modul baru)
7. Fungsi server (7.1 Spesifikasi antarmuka ipsrs-api)
8. Database Supabase (8.1 Migrasi, 8.2 Kamus data, 8.3 Tabel cadangan lama)
9. Keamanan dan pengelolaan rahasia (9.1 Data pribadi dan masa simpan)
10. Cloudflare
11. Tampilan, cache, dan PWA (11.1 Pedoman desain tampilan)
12. Lingkungan (environment)
13. Peta repository
14. Aturan kerja (wajib untuk AI dan engineer)
15. Standar kode dan konvensi
16. Alur setiap perubahan sampai produksi (SOP) dan kriteria selesai
17. Kunci modul
18. Manajemen permintaan, rilis, dan keputusan
19. Pengujian (19.1 Keterlacakan kebutuhan ke uji)
20. Operasional dan penanganan gangguan
21. Cadangan dan pemulihan
22. Register risiko
23. Peta jalan
24. Riwayat penting
25. Isu terbuka
26. Tata kelola dokumen
Lampiran A. Panduan singkat pengguna

---

## 1. Pendahuluan

### Tujuan aplikasi
Aplikasi Laporan Harian IPSRS (LHI) dipakai Instalasi Pemeliharaan Sarana Rumah Sakit (IPSRS) RS Puri Cinere untuk:
1. mencatat setiap kegiatan pemeliharaan, perbaikan, penggantian, dan permintaan layanan secara harian;
2. memantau status pekerjaan (Selesai / Belum Selesai), pemakaian spare part / material / unit, dan kepatuhan petugas;
3. menyediakan rekap dan dashboard sebagai dasar evaluasi, pelaporan ke manajemen, dan pembinaan petugas;
4. menegakkan disiplin pengisian LHI secara bertahap (peringatan, blokir individual, Mode Blok Aplikasi).

### Ruang lingkup
- **Termasuk:** input dan pengelolaan laporan, master data area/item/kategori, dashboard, daftar dan rekap laporan, ekspor Excel, monitoring petugas, hak akses, jejak audit, disiplin LHI dan Form Blok Aplikasi, instalasi sebagai aplikasi (PWA).
- **Tidak termasuk (saat ini):** pengelolaan inventaris/stok gudang, penjadwalan preventive maintenance otomatis, integrasi dengan sistem rumah sakit lain, notifikasi di luar aplikasi (WhatsApp/email otomatis).

### Batasan dan asumsi
- **Batasan teknologi:** tampilan memakai HTML, CSS, dan JavaScript biasa tanpa kerangka kerja (framework) dan tanpa proses build; data dan fungsi server hanya di Supabase; hosting hanya di Cloudflare; kode hanya di GitHub.
- **Batasan biaya:** memakai paket layanan yang sudah berjalan; penambahan layanan berbayar memerlukan persetujuan KA IPSRS.
- **Batasan tim:** pengembangan dikerjakan oleh AI di bawah arahan KA IPSRS; KA IPSRS memberi keputusan dan memeriksa hasil di ponsel.
- **Asumsi:** setiap petugas memiliki ponsel Android dengan koneksi internet; satu akun untuk satu petugas; waktu kerja dan perhitungan memakai WIB.

### Pemangku kepentingan dan pengguna
| Pihak | Peran terhadap aplikasi |
|---|---|
| KA IPSRS | Pemilik aplikasi dan pemberi keputusan; admin tertinggi |
| Administrasi IPSRS | Pengelolaan data dan akses terbatas sesuai pengaturan KA IPSRS |
| Kasie (ME, Kesling, Elektromedis, Sipil, Workshop) | Pengisi laporan dan pemantau seksi |
| Staf dan Petugas Shift | Pengisi laporan harian |
| Manajemen RS | Penerima laporan/rekap (tidak memakai aplikasi langsung) |
| AI / engineer | Pelaksana pengembangan atas perintah KA IPSRS, mengikuti dokumen ini |

---

## 2. Istilah

| Istilah | Arti |
|---|---|
| Seksi/Tim | Kelompok kerja petugas (ME, Sipil, Workshop, Elektromedik, Kesling, Shift). Di tampilan disebut Seksi/Tim; di database dan kode tetap bernama `bidang` |
| LHI | Laporan Harian IPSRS; satu laporan kegiatan yang disimpan petugas |
| LHI sah | LHI yang tersimpan di sistem dan tidak dihapus/dibatalkan |
| Hari ke-N | Jumlah hari kalender WIB sejak input LHI sah terakhir (definisi resmi di README Form Blok) |
| Blokir individual | Hak akses satu petugas ditutup karena tidak input LHI (hari ke-8) |
| Mode Blok Aplikasi / blokir global | Aplikasi tertutup untuk semua pengguna (hari ke-11) sampai KA IPSRS menjalankan Reset |
| Kelonggaran 120 jam | Masa 5 hari setelah Reset untuk memenuhi kewajiban LHI |
| SPMU | Spare Part / Material / Unit: klasifikasi barang yang dipakai dalam pekerjaan |
| Master data | Daftar baku area kerja, item, dan kategori |
| Migrasi | File SQL yang mengubah struktur atau fungsi database secara tercatat |
| Fungsi server | Supabase Edge Function, kode yang berjalan di server Supabase |
| Deploy / pemasangan | Proses GitHub memasang kode ke Cloudflare dan Supabase |
| Commit | Satu catatan perubahan kode di GitHub |
| WIB | Zona waktu Asia/Jakarta (UTC+7), dasar semua perhitungan tanggal |

---

## 3. Kebutuhan aplikasi

### Kebutuhan fungsional utama
| Kode | Kebutuhan | Modul |
|---|---|---|
| F-01 | Petugas login dengan akun masing-masing; sesi berakhir saat logout | AUTH |
| F-02 | Petugas membuat, melihat, dan mengedit laporan sesuai hak akses; KA IPSRS dapat menghapus laporan | REPORT |
| F-03 | Laporan memuat tanggal, waktu, ruang, masalah/kegiatan, tindakan, kategori, area, item, status, keterangan, dan SPMU bila kategori memerlukan | REPORT, KAT, SPARE_MATERIAL_UNIT |
| F-04 | Isian form tersimpan otomatis sebagai draf di perangkat | REPORT |
| F-05 | Daftar laporan dengan filter periode, petugas, bidang, status, dan pencarian; ekspor Excel | LAPORAN |
| F-06 | Dashboard KPI, grafik, drill-down Belum Selesai, tabel SPMU | DASH |
| F-07 | Rekap bulanan per petugas | REKAP |
| F-08 | Monitoring petugas aktif, aktivitas, dan hari ke-N LHI | MONITORING |
| F-09 | KA IPSRS mengelola master data, pengaturan akses, izin edit, reset password, dan blokir LHI | MASTER, AUTH |
| F-10 | Setiap perubahan laporan dan tindakan penting tercatat di jejak audit | AUDIT_LOG |
| F-11 | Disiplin LHI: peringatan, blokir, Reset, kelonggaran, riwayat blokir sesuai README Form Blok | LHI_FORM_BLOK |
| F-12 | Pengingat laporan Belum Selesai berumur 25 hari atau lebih | REPORT |
| F-13 | KA IPSRS dapat mengunduh cadangan seluruh data dan diingatkan bila cadangan terakhir sudah 30 hari atau lebih | CADANGAN |

### Kebutuhan non-fungsional
| Kode | Kebutuhan | Target / ketentuan |
|---|---|---|
| NF-01 Perangkat | Utama ponsel Android (lebar 360 sampai 412 px) dan dapat dipasang sebagai aplikasi; tetap berjalan di desktop | Wajib |
| NF-02 Bahasa dan waktu | Bahasa Indonesia; semua tanggal dan perhitungan memakai WIB | Wajib |
| NF-03 Keamanan | Hak akses ditentukan server dan RLS database, bukan tampilan; rahasia tidak pernah ada di kode tampilan | Wajib |
| NF-04 Integritas data | Laporan tidak hilang: hapus memakai soft delete, setiap edit tercatat di riwayat | Wajib |
| NF-05 Ketersediaan | Mengikuti layanan Cloudflare dan Supabase; gangguan dilaporkan dan ditangani sesuai Bagian Operasional | Target |
| NF-06 Kinerja | Halaman utama tampil dalam 3 detik dan respons aksi dalam 2 detik pada jaringan seluler normal | Diukur mingguan oleh GitHub (Bagian 20). Hasil 06-12-2026 di 4G seluler normal: layar login siap 2,14 detik (pertama) dan 1,29 detik (ulang); tercapai. Di 4G lemah kunjungan pertama 3,60 detik, belum tercapai. Aksi yang memerlukan login belum diukur (perlu akun uji) |
| NF-07 Pemulihan | Data dapat dipulihkan dari cadangan; kehilangan data maksimal 24 jam (RPO) dan aplikasi pulih dalam 4 jam (RTO) | Target, belum diuji |
| NF-08 Keterlacakan | Setiap perubahan kode tercatat di GitHub dengan commit, hasil audit, dan hasil pemasangan | Wajib |

Target disetujui KA IPSRS pada 06-12-2026.

### 3.1 Skenario pengguna dan kriteria penerimaan

| Kode | Pengguna | Skenario | Kriteria penerimaan |
|---|---|---|---|
| UC-01 | Semua petugas | Login dan membuka menu | Login berhasil dengan akun sendiri; petugas yang diblokir mendapat pesan yang jelas; empat menu tampil dalam satu baris di ponsel |
| UC-02 | Semua petugas | Mengisi laporan harian | Kolom wajib ditandai; isian tidak hilang bila aplikasi tertutup (draf); setelah simpan muncul konfirmasi dan form kosong kembali |
| UC-03 | Semua petugas | Mengedit laporan sendiri | Perubahan tersimpan, versi naik, riwayat edit dapat dilihat |
| UC-04 | Semua petugas, sesuai cakupan Bagian 5.1 | Melihat dan mengunduh daftar laporan | Filter bekerja; Excel hanya berisi laporan yang tampil di daftar |
| UC-05 | KA IPSRS | Memantau kinerja tim di Dashboard, Monitoring, dan Rekap | Angka sesuai data bulan terpilih; tampilan ponsel tanpa geser samping |
| UC-06 | KA IPSRS | Mengatur hak akses, izin edit, dan reset password | Perubahan berlaku pada permintaan berikutnya dan tercatat di jejak audit |
| UC-07 | KA IPSRS | Memeriksa item baru dan mengelola master data | Item yang disetujui muncul di pilihan Form Input |
| UC-08 | Semua petugas | Menerima peringatan disiplin LHI | Peringatan tampil saat login, satu per tahap per hari, sesuai README Form Blok |
| UC-09 | KA IPSRS | Memulihkan aplikasi saat blokir global | KA IPSRS masuk ke sesi terbatas, memulai kelonggaran, dan semua petugas dapat mengisi LHI lagi |
| UC-10 | KA IPSRS | Mencadangkan data | Peringatan tampil setelah login bila cadangan sudah 30 hari atau belum pernah; satu tombol mengunduh satu file cadangan; waktu cadangan tercatat dan masuk jejak audit |

---

## 4. Arsitektur dan peran setiap layanan

| Layanan | Peran | Bukan perannya |
|---|---|---|
| **GitHub** | **Kode utama** dan riwayat perubahan; menjalankan audit, uji, dan pemasangan otomatis ke Cloudflare dan Supabase | Bukan database |
| **Cloudflare** (Worker `laporan-harian-ipsrs`) | **Hosting** tampilan aplikasi (isi folder `frontend/`) | Bukan database, bukan tempat kode utama |
| **Supabase** (project `tcrmlhfsroyhaxdfwyll`) | **Tempat data** (PostgreSQL) dan tempat berjalannya fungsi server (Edge Functions) serta penjadwal database | Bukan tempat kode utama |
| GitHub Pages | Halaman pengalih (redirect) ke Cloudflare | Bukan hosting utama |

Alur satu arah:

```text
Perubahan ditulis di GitHub
  lalu GitHub menjalankan audit dan uji otomatis
  lalu GitHub memasang:
       tampilan (frontend/)                ke Cloudflare
       migrasi database (supabase/migrations) ke Supabase
       fungsi server (supabase/functions)   ke Supabase
Pengguna membuka aplikasi di Cloudflare, aplikasi memanggil fungsi server di Supabase.
```

**Aturan arsitektur:**
1. Semua kode (tampilan, fungsi server, fungsi database, migrasi, jadwal otomatis) **ditulis dulu di GitHub**.
2. Supabase dan Cloudflare hanya menerima hasil pemasangan dari GitHub.
3. Perubahan langsung di Supabase atau Cloudflare **hanya untuk keadaan darurat dengan izin KA IPSRS**, dan wajib segera disalin ke GitHub sebagai migrasi atau kode.
4. Koreksi **data** (bukan struktur atau kode) boleh dilakukan langsung di Supabase atas permintaan KA IPSRS, dan dicatat di Bagian 24 (Riwayat).
5. Cloudflare D1 pernah disebut sebagai rencana. Database aktif adalah Supabase PostgreSQL; D1 belum dipakai.

### 4.1 Gambar arsitektur

Gambar berikut tampil sebagai diagram saat dibuka di GitHub.

```mermaid
flowchart LR
  subgraph GH[GitHub: kode utama]
    K[Kode tampilan, fungsi server, migrasi]
    A[Audit dan uji otomatis]
    P[Pemasangan otomatis]
    K --> A --> P
  end
  subgraph CF[Cloudflare: hosting]
    W[Worker laporan-harian-ipsrs]
  end
  subgraph SB[Supabase: tempat data]
    F[Fungsi server ipsrs-api dan lhi]
    D[(Database PostgreSQL)]
    J[Penjadwal LHI setiap 5 menit]
    F --> D
    J --> D
  end
  U[Petugas di ponsel atau komputer]
  P -- tampilan --> W
  P -- fungsi server dan migrasi --> F
  U -- membuka aplikasi --> W
  U -- data laporan --> F
```

Lapisan tampilan (`frontend/`) terdiri dari tiga bagian:
1. **Inti** (`frontend/core/`): pemuat, daftar resmi file, jalur resmi antar modul, sesi, pemanggil API, navigasi, periode, dan inisialisasi.
2. **Modul** (`frontend/modules/<modul>/`): satu folder untuk setiap fitur. Modul hanya mengubah alur inti melalui jalur resmi `core/hooks.js`.
3. **Halaman** (`frontend/pages/`): kerangka tampilan setiap menu, dimuat oleh pemuat.

### 4.2 Alur kerja utama

**Membuka aplikasi dan login**
1. Pengguna membuka alamat Cloudflare. `index.html` memuat `core/manifest.js`, lalu `core/loader.js` memuat semua file sesuai urutan di daftar resmi.
2. Sebelum layar login, aplikasi menanyakan `lhi-block-status`. Jika Mode Blok global aktif, layar Form Blok tampil.
3. Pengguna login lewat fungsi server `ipsrs-login` (nama login dicari di database, percobaan gagal dibatasi). `apiRecordLogin` mencatat login; server memeriksa status petugas dan blokir LHI individual.
4. `apiWhoAmI` mengembalikan sesi (peran, bidang, mode pemulihan). Peristiwa `login:success` dipancarkan; modul LHI menampilkan notifikasi disiplin dan modul Laporan menampilkan pengingat laporan lama.

**Membuat atau mengedit laporan**
1. Petugas mengisi Form Input. Isian tersimpan otomatis sebagai draf di perangkat.
2. Tombol Simpan memanggil `apiCreateReport` atau `apiUpdateReport`. Server memeriksa hak akses, kolom wajib, dan blokir LHI.
3. Database menyimpan laporan; setiap edit menaikkan versi dan menulis `report_history` serta `audit_log`.
4. Draf dihapus setelah konfirmasi berhasil.

**Disiplin LHI (Form Blok)**
1. Penjadwal database berjalan setiap 5 menit dan menghitung hari tanpa LHI untuk setiap petugas aktif.
2. Peringatan dibuat satu kali per tahap per hari, blokir individual pada hari ke-8, dan blokir global pada hari ke-11, kecuali selama masa kelonggaran.
3. Saat blokir global, hanya KA IPSRS yang dapat masuk ke sesi terbatas pemulihan untuk memulai kelonggaran.
4. Aturan lengkap ada di `README-FORM-BLOK-APLIKASI.md`.

**Perubahan kode sampai produksi**
Mengikuti Bagian 16.

### 4.3 Strategi solusi

| Keputusan teknis | Alasan |
|---|---|
| Tampilan tanpa framework dan tanpa proses build | Mudah dipelihara, cepat dimuat di ponsel, tidak bergantung pada alat build |
| Satu daftar resmi file (`core/manifest.js`) dan pemuat bertahap | Urutan muat pasti, versi file terkendali, cache lama tidak terpakai |
| Modul berhubungan hanya lewat jalur resmi `core/hooks.js` | Perubahan satu modul tidak merusak modul lain |
| Satu pintu API (`ipsrs-api`) dengan pemeriksaan hak akses di server | Aturan akses ada di satu tempat dan tidak bisa dilewati dari tampilan |
| RLS di database | Lapisan kedua pengaman data |
| Aturan disiplin LHI dijalankan penjadwal database | Tetap berjalan walaupun tidak ada pengguna yang membuka aplikasi |
| PWA tanpa menyimpan data API | Dapat dipasang seperti aplikasi tanpa risiko data lama |
| GitHub sebagai satu-satunya jalur perubahan | Setiap perubahan teraudit, teruji, dan dapat dikembalikan |

---

## 5. Peran dan hak akses

Hak akses akhir ditegakkan oleh fungsi server `ipsrs-api` dan RLS database. Tampilan hanya menyembunyikan tombol. Tabel berikut berdasarkan kode server per 10-12-2026.

| Aksi | KA IPSRS | Administrasi | Kasie / Staf / Petugas Shift |
|---|---|---|---|
| Membuat laporan | Ya | Ya | Ya |
| Mengedit laporan sendiri | Ya | Ya | Ya |
| Mengedit laporan petugas lain | Ya (semua) | Hanya jika diberi izin di `edit_permissions` (per petugas atau Semua tim; sejak 29-12-2026 saklar `ADMINISTRASI_EDIT` digabung ke sini); tidak untuk laporan KA IPSRS | Hanya jika diberi izin di `edit_permissions`; tidak untuk laporan KA IPSRS |
| Menghapus laporan (soft delete) | Ya | Tidak | Tidak |
| Melihat jejak audit | Ya (menu logo, Manajemen, Jejak Audit; unduh Excel) | Tidak | Tidak |
| Melihat dan mengubah pengaturan akses | Lihat dan ubah | Lihat saja | Tidak |
| Mengatur izin edit | Ya | Tidak | Tidak |
| Reset password petugas | Ya | Ya | Tidak |
| Mengelola master data, memeriksa item baru, menambah area | Ya | Tidak | Tidak |
| Menambah kategori | Tidak ada (kategori baku dikunci) | Tidak | Tidak |
| Membuka blokir LHI individual (24 jam) | Ya | Tidak | Tidak |
| Melihat riwayat petugas terblokir | Ya | Tidak | Tidak |
| Reset Mode Blok dan memulai kelonggaran | Ya (melalui Reset) | Tidak | Tidak |

### 5.1 Cakupan data per peran

Berdasarkan kode `ipsrs-api` per 10-12-2026 (fungsi `reportPolicyBatch`, `canViewReport`, `canEditReport`). Keempat menu (Monitoring, Input, Laporan, Dashboard) tampil untuk semua peran; isi datanya dibatasi server seperti berikut.

| Data | KA IPSRS | Peran lain |
|---|---|---|
| Daftar Laporan dan detail laporan | Semua laporan | Laporan sendiri. Laporan petugas lain (selain KA IPSRS) hanya terlihat jika pengaturan `LAPORAN_TIM` AKTIF (bila pengaturan belum ada, dianggap NONAKTIF) |
| Laporan milik KA IPSRS | Terlihat | Tidak terlihat dan tidak dapat diedit |
| Angka KPI dan grafik Dashboard | Seluruh laporan aktif bulan terpilih | Sama, karena berupa angka ringkasan tim |
| Daftar laporan terbaru di Dashboard | Semua | Mengikuti aturan Daftar Laporan |
| Monitoring petugas dan Rekap bulanan | Semua petugas aktif (jumlah hari isi, transaksi, dan laporan belum selesai) | Sama, berupa angka tanpa isi laporan |
| Kalender dan laporan harian satu petugas | Semua | Mengikuti aturan Daftar Laporan; laporan KA IPSRS tidak ditampilkan |
| Jejak audit | Semua catatan, dengan saringan tanggal, petugas, tindakan, dan teks | Tidak |
| Riwayat Petugas Terblokir | Ya | Tidak |

---

## 6. Modul aplikasi

| ID | Modul | File utama | Catatan penting |
|---|---|---|---|
| CORE | Inti aplikasi | `frontend/core/` (`app-core.js`, `navigation.js`, `periode.js`, `init.js`, `hooks.js`, `loader.js`, `manifest.js`, `config.js`, `pwa.js`), `css/style.css`, `css/shell.css`, `index.html` | Sesi, pemanggil API, navigasi, periode WIB, jalur resmi antar modul, pemuat. Fungsi bersama: `todayLocalISO()` (tanggal hari ini WIB), `formatWaktuWib(nilai, ringkas)`, `isKaIpsrs()`, `muatPustakaExcel()`, `panggilModul_(nama, ...)` |
| AUTH | Login, sesi | `pages/Page_Login.html`, `modules/auth/` (`auth.js`, `login-fast.js`, `auth.css`), fungsi server `ipsrs-login` | Hak akses akhir ditentukan server, bukan tampilan. Peran: KA_IPSRS, ADMINISTRASI, KASIE, STAF, PETUGAS_SHIFT |
| HAK_AKSES | Pengaturan hak akses, izin edit, panel petugas, riwayat blokir, kartu Kode Reset | `modules/hak-akses/` (`access-control.js`, `access-policy-ui.js`, `admin-petugas.js`, `hak-akses.css`) | Khusus KA IPSRS (Administrasi sebagian) |
| REPORT | Input dan siklus laporan | `pages/Page_Input.html`, `modules/laporan-input/` (`laporan-input.js` juga pemilik keadaan form CREATE/EDIT dan daftar kolom INPUT_EDITABLE_IDS; `keyboard-scroll.js`: gulir saat papan ketik muncul; `laporan-input.js`: simpan/edit/hapus dan pemilih tanggal; `form-input-ui.js`, `form-input-layout.js`: tampilan dan gulir; `riwayat-edit.js`; `required-fields-ui.js`; `lhi-draft-autosave.js`; `laporan-input.css`) | Wajib: Tanggal, Item, Masalah/Kegiatan. Draf otomatis tersimpan di perangkat |
| KAT | Kategori | `modules/kategori/kategori-modal.js`, `modules/laporan-input/area-kategori-picker.js`, `modules/laporan-input/kategori-spmu.js` | Daftar resmi 12 kategori (keputusan KA IPSRS 10-12-2026): PEMELIHARAAN, PERBAIKAN, PEMERIKSAAN / INSPEKSI, PERMINTAAN LAYANAN, PERTEMUAN / KOORDINASI, ADMINISTRASI / MANAJEMEN, MONITORING, KUNJUNGAN, PENGUJIAN / ANALISA, PELATIHAN, PROYEK / RENOVASI, LAINNYA. Dikunci di database (tidak bisa ditambah, diubah, dihapus) dan pemicu laporan hanya menerima 12 nama ini. PEMELIHARAAN dan PERBAIKAN punya pertanyaan lanjutan "saja" atau "dengan penggantian spare part / material / unit"; jawabannya disimpan di kolom tersembunyi `KategoriPenggantian` dan dikirim sebagai `DenganPenggantian`, yang mewajibkan data SPMU (tampilan dan server). Nama kategori lama (daftar 8) tidak dipakai lagi |
| MASTER | Area, item, kategori | `modules/master-data/` (data master hanya dari tabel `master_data`; isi data master di layar hanya diubah `area-kategori-picker.js`, modul lain memakai fungsinya `appendAreaKerjaOption` dan `tambahItemMaster_`; `master-data-management.js`, `master-item-review.js`, `master-data.css`) | Sumber utama tabel `master_data`; data statis hanya cadangan |
| KESLING | Area KESLING | tabel `master_data` (salinan static-data.js dihapus 09-12-2026) | Umum, Sistem IPAL, Sistem Air Bersih, Sistem Limbah B3 |
| SPARE_MATERIAL_UNIT | Spare part / material / unit | `modules/laporan-input/kategori-spmu.js`, `modules/laporan-input/form-input-ui.js`, `ipsrs-api` | Klasifikasi SPARE PART / MATERIAL atau UNIT, status BARU / KANIBAL / LAINNYA, nama, tipe, jumlah |
| LAPORAN | Daftar laporan, Laporan Saya, pengingat laporan lama | `pages/Page_Laporan.html`, `modules/laporan/` (`laporan-list.js`: satu-satunya pemuat data, filter, tabel; `laporan-loading-state.js`, `export-laporan-excel.js`, `old-report-reminder.js`) | Visibilitas ditentukan server |
| REKAP | Rekap bulanan | `modules/rekap/rekap.js`, `modules/rekap/rekap.css` (ditampilkan di `pages/Page_Laporan.html`) | Periode mengikuti WIB |
| DASH | Dashboard | `pages/Page_Dashboard.html`, `modules/dashboard/` (`dashboard.js`, `dashboard-loading-v2.js`, `dashboard.css`) | KPI, drill-down Belum Selesai, tabel spare part/unit, tampilan mobile tanpa geser samping |
| MONITORING | Monitoring Harian (sub-tab Laporan) dan Monitoring Petugas | Monitoring Harian: `modules/monitoring/monitoring.js`, `monitoring.css`. Monitoring Petugas: `pages/Page_Online.html`, `modules/monitoring-petugas/monitoring-petugas.js` (dipindah dari `core/navigation.js` 08-12-2026) | Hanya petugas aktif; menampilkan hari ke-N LHI |
| LHI_FORM_BLOK | Disiplin LHI dan Form Blok | `modules/lhi-disiplin/` (`form-blok.js`: layar Form Blok, Reset, Mode Pemulihan KA; `lhi-discipline-notifications.js`: notifikasi disiplin), penjadwal database, fungsi `lhi-*` | Aturan lengkap di `README-FORM-BLOK-APLIKASI.md` |
| AUDIT_LOG | Riwayat dan jejak | tabel `audit_log`, `report_history` | Jejak tidak dihapus saat laporan dihapus |
| SISTEM_INFO | Menu logo: informasi sistem dan manajemen data | `modules/sistem-info/system-info.js` | Khusus KA IPSRS |
| JEJAK_AUDIT | Layar jejak audit khusus KA IPSRS (keputusan KA 10-12-2026) | `modules/jejak-audit/` (`jejak-audit.js`, `jejak-audit.css`), `ipsrs-api` `actions/jejak-audit.ts`, tampilan database `audit_log_jenis` | Tombol Buka Jejak Audit di menu logo bagian Manajemen; saringan tanggal WIB, petugas, jenis tindakan, teks keterangan; 100 catatan per halaman; unduh Excel maksimal 20.000 baris dan unduhan dicatat (`JEJAK_AUDIT_DIUNDUH`). Hanya membaca |
| MODUL_UJI | Saklar modul uji coba (keputusan KA IPSRS 10-12-2026, Bagian 6.4) | `modules/modul-uji/` (`modul-uji.js`, `modul-uji.css`), `ipsrs-api` `actions/modul-uji.ts` dan `lib/modul-uji.ts`, tabel `modul_uji` dan `modul_uji_error` | Kartu Modul Uji Coba di panel Hak Akses (khusus KA IPSRS). Modul baru memeriksa `modulUjiAktif('kode')` di tampilan dan `jagaModulUji()` di server; error modul uji dikirim ke server untuk hitungan 30 hari lancar |
| CEK_LIST_UTILITAS | Pilihan OK Cek List / OK LHI di jendela Tanggal & Jam Form Input (modul uji coba pertama, tahap Uji KA sejak 11-12-2026, Bertahap untuk seluruh petugas shift sejak 12-12-2026; Grafik Cek List untuk semua petugas yang login sejak 19-12-2026) | `modules/cek-list-utilitas/` (`cek-list-utilitas.js`, `cek-list-grafik.js`, `cek-list-utilitas.css`), `ipsrs-api` `actions/cek-list-utilitas.ts`, baris `modul_uji` kode `cek-list-utilitas` | Form Input tetap tampil biasa. Di jendela Tanggal & Jam, setelah memilih tanggal lalu jam, tombol OK diganti kiri OK Cek List (Form Input berlatar biru; Kategori PEMERIKSAAN / INSPEKSI, Area Kerja Cek List Utilitas, Item Cek List LVMDP + Gardu PLN + Chiller dari data master terisi otomatis dan dikunci) dan kanan OK LHI (Form Input biasa). Kembali dari mode Cek List: tombol Kembali ke LHI di kanan judul Input Laporan (tanggal, jam, dan isian lain tetap), atau OK LHI di jendela jam. Laporan disimpan lewat `apiCreateReport` sehingga tetap terhitung LHI. Penjaga ronde (keputusan KA IPSRS 12-12-2026): lapis 1 Area Kerja Cek List Utilitas nonaktif di form LHI; lapis 2 item ronde (LVMDP, Gardu PLN, Panel LVMDP - Chiller, Ruang panel LVMDV, panel lvmdp gedung A) dengan kata ceklis / cek rutin / rutinitas memunculkan pilihan pindah ke form Cek List sebelum disimpan; lapis 3 minimal 1 cek list (item apa pun di area Cek List Utilitas) per shift lewat `apiCekListShift` (hitungan: pagi 07:00-13:30, siang 13:30-20:00, malam 20:00-07:00; jam koordinasi serah terima masuk shift yang masuk); selama shift berjalan belum ada cek list muncul jendela peringatan saat login (sekali per shift di perangkat) dan peringatan di atas Form Input; KA IPSRS melihat shift tanpa cek list 7 hari terakhir. Isian cek list (12-12-2026): di mode Cek List kolom Pelapor / No LK diganti kolom Cek List Utilitas; jendelanya berisi Cek List LVMDP (Suhu Trafo °C, Suhu Ruangan °C, Ampere Tertinggi A) dan Cek List Chiller (Suhu In °C, Suhu Out °C, Tekanan Pompa bar, Discharge psi, Suction psi) yang aktif, serta Gardu PLN, Meteran Air, Oksigen Central yang baru tampil namanya; angka pokok yang dicentang wajib diisi (koma untuk desimal, titik hanya pemisah ribuan); Ruang (LVMDP: Ruang Panel LVMDP, Chiller: Area Chiller), Masalah / Kegiatan, dan Tindakan terisi otomatis lalu dikunci, temuan tambahan di Keterangan; rincian lengkap tetap di logbook manual. Grafik Cek List (12-12-2026): sub-tab di Laporan berisi grafik garis per angka dengan garis batas maksimal (Suhu Trafo 80 °C, Suhu Ruangan 45 °C, Ampere Tertinggi 1.200 A, Suhu In dan Suhu Out Chiller 20 °C, Discharge 400 psi, Suction 120 psi; Tekanan Pompa belum ada batas), titik di atas batas merah, saringan periode dan shift, serta unduhan Excel satu kolom per angka dengan kolom Melewati batas; angka dibaca server dari Tindakan berformat baku (`apiCekListData`), sehingga laporan yang diedit atau dihapus otomatis ikut dan catatan lama bebas tidak ikut. Edit laporan cek list (12-12-2026): laporan berformat baku dibuka kembali sebagai form Cek List (judul Edit Cek List) dengan jendela berisi angka lama; angka yang belum lengkap wajib dilengkapi; Kembali ke LHI menjadikannya LHI biasa. Hanya tampil bila `modulUjiAktif('cek-list-utilitas')` |
| CADANGAN | Cadangan manual data | `modules/cadangan/` (`cadangan.js`, `cadangan.css`), `ipsrs-api` `actions/cadangan.ts` | Khusus KA IPSRS. Tombol Cadangkan Data di menu logo bagian Manajemen; peringatan setelah login bila cadangan terakhir 30 hari atau lebih (sekali sehari per perangkat) |
| PWA | Instalasi dan cache | `manifest.json`, `sw.js`, `core/pwa.js` | Service worker tidak menyimpan data API |
| CLOUDFLARE, CICD, SECURITY, PERFORMANCE | Platform | lihat Bagian 3, 4, 9, 16 | |

Kondisi kode (10-12-2026): 14 modul di `frontend/modules/<modul>/` dan inti di `frontend/core/` (`app.js` lama sudah dipecah 06-12-2026). Setiap script modul dibungkus sehingga fungsinya pribadi; hanya fungsi yang dipakai file lain, halaman HTML, atau uji yang dibuka lewat `window`. Modul tidak boleh menimpa fungsi modul lain; perubahan alur hanya lewat `core/hooks.js`. Audit otomatis menegakkan keduanya (Module isolation gate dan Module privacy gate). Fungsi server `ipsrs-api` juga sudah dipecah per modul (Bagian 7).

### 6.1 Kontrak modul

Kontrak menjelaskan apa yang dipakai setiap modul dan lewat jalur mana ia terhubung. Modul tidak boleh memakai jalur di luar kontraknya tanpa memperbarui tabel ini.

| Modul (folder) | Jalur resmi yang dipakai (`core/hooks.js`) | Aksi server yang dipanggil | Uji otomatis |
|---|---|---|---|
| `auth` | memperluas `performLogin` | `apiRecordLogin`, `apiWhoAmI`, `apiChangePassword`, `apiLogout` | startup, jalur resmi |
| `hak-akses` | memperluas `canEditReport`; mendengar `login:success` | `apiGetAccessControl`, `apiSetAccessSetting`, `apiListEditPermissions`, `apiSetEditPermission`, `apiListStaff`, `apiAdminResetPassword`, `apiGetLhiGraceStatus`, `apiStartLhiGrace`, `apiGetLhiBlockHistory`, `apiPerkuatKodeReset` | jalur resmi, kartu Kode Reset |
| `laporan-input` | tidak ada | `apiCreateReport`, `apiUpdateReport`, `apiDeleteReport`, `apiGetReportById`, `apiGetReportHistory`, `apiGetMasterData` | Form Input (8 uji), draf otomatis, tombol hapus |
| `laporan` | memperluas `loadReportsBySelectedMonth`, `loadStaffMonitoring`, `loadMonthlyRecap` (penanda muat), `performLogin` (menahan giliran pengingat Laporan Belum Selesai selama login, 16-12-2026); mendengar `login:success`, `masterdata:berubah` (mengisi saringan sendiri) | `apiGetReports` | ekspor Excel (3 uji) |
| `rekap` | tidak ada | `apiGetMonthlyRecap` | Rekap bulanan (1 uji) |
| `monitoring` | mendengar `masterdata:berubah` (mengisi saringan Seksi/Tim sendiri) | `apiGetStaffMonitoring`, `apiGetStaffDailyStatus` | Monitoring Harian (2 uji) |
| `monitoring-petugas` | memperluas `goPage` (muat halaman Monitoring Petugas dan segarkan tiap 30 detik) | `apiGetOnlineUsers`, `apiGetStaffMonitoring`, `apiAdminUnblockLhi` | jalur resmi |
| `dashboard` | memperluas `goPage` | `apiDashboardStats` (KPI hari ini ikut di dalamnya) | Dashboard (4 uji) |
| `master-data` | tidak ada | `apiManageMasterData`, `apiListMasterItemReviews`, `apiReviewMasterItem`, `apiTambahAreaKerja`, `apiTambahItem` | picker area dan item baru |
| `kategori` | tidak ada | tidak ada (kategori baku) | picker area |
| `lhi-disiplin` | mendengar `login:success` | `apiGetLhiNotifications`, `apiMarkLhiNotificationRead`; fungsi `lhi-block-status`, `lhi-reset-verify` | pemberitahuan server |
| `sistem-info` | tidak ada | `apiGetSystemInfo` | startup |
| `jejak-audit` | tidak ada | `apiListStaff`, `apiGetJejakAuditJenis`, `apiGetJejakAudit`, `apiUnduhJejakAudit` | Jejak Audit (buka, saring, halaman, unduh) |
| `cadangan` | mendengar `login:success` | `apiGetBackupStatus`, `apiExportBackupTable`, `apiRecordBackupDone` | peringatan dan unduh cadangan |
| `modul-uji` | mendengar `login:success`, `hakakses:dirender` (menumpang kartu di panel Hak Akses); juga mengumumkan peristiwa daftar modul uji berubah | `apiModulUjiSaya`, `apiCatatErrorModul`, `apiGetModulUji`, `apiSetModulUji`, `apiListStaff` | Modul Uji Coba (2 uji) |
| `cek-list-utilitas` | mendengar `modulUji:berubah`, `forminput:direset`, `forminput:terisi`, `masterdata:berubah` | `apiCekListShift`, `apiCekListData` (laporan tetap disimpan lewat Form Input) | Cek List Utilitas (4 uji) |

Fungsi inti yang boleh dipakai semua modul: pemanggil API dan sesi (`core/app-core.js`), navigasi dan `goPage` (`core/navigation.js`), periode WIB (`core/periode.js`).

Penataan kode per modul (08-12-2026). Kode milik satu modul tidak boleh berada di file inti:
- `core/app-core.js` hanya berisi sesi, pemanggil API, pengaman teks, dan data bersama. Ingat Saya dan nama login pindah ke `modules/auth/auth.js`; jendela "Laporan berhasil disimpan" ke `modules/laporan-input/laporan-input.js`; `resetLaporanUnfinishedState` ke `modules/laporan/laporan-subtab.js`.
- `core/navigation.js` hanya berisi identitas, menu, heartbeat, dan `goPage`. Monitoring Petugas pindah ke modul `monitoring-petugas`; drill-down Belum Selesai ke `modules/dashboard/dashboard.js`.
- `core/periode.js` hanya berisi tanggal dan pilihan bulan umum. Kartu bulan Laporan pindah ke `modules/laporan/laporan-list.js`.
- `css/style.css` hanya berisi gaya dasar bersama (warna, huruf, tombol, kartu angka, jendela, kerangka). Gaya per halaman ada di `modules/auth/auth.css`, `modules/dashboard/dashboard.css`, `modules/monitoring/monitoring.css`, `modules/laporan-input/laporan-input.css`, `modules/laporan/laporan.css`. `auth.css` dimuat di bagian atas halaman agar gaya layar login tetap sama.
- Info Sistem dimuat lewat `core/manifest.js`, tidak lagi langsung dari `index.html`.
- Kategori baku: satu sumber, data master database (`MASTER_KATEGORI`, urutan `sort_order`). Jendela Kategori (`modules/kategori/kategori-modal.js`, gaya `modules/kategori/kategori.css`) dan pilihan Kategori Form Input membaca daftar itu; tidak ada daftar kategori tertulis di kode tampilan.
- Login petugas: tampilan (`modules/auth/auth.js`) mengirim nama dan password ke fungsi server `ipsrs-login`. Nama login dicari di database: tabel `staff_login_alias` (nama panggilan atau nama lengkap), lalu kode petugas, lalu bagian depan email akun lama (`resolve_login_email`). Petugas baru cukup login dengan kode petugasnya; nama panggilan ditambah lewat file migrasi. Tidak ada daftar nama login di kode tampilan.
- Kartu laporan (satu markup untuk Daftar Laporan, Laporan Saya, Laporan Terbaru Dashboard) ada di `modules/laporan/kartu-laporan.js`. Gaya panel Hak Akses ada di `modules/hak-akses/hak-akses.css`. Tab awal Laporan hanya diatur `laporan-subtab.js`; penyaringan petugas aktif Monitoring hanya di server.
- Halaman HTML hanya berisi susunan halaman, tanpa blok gaya (diperiksa 08-12: 0 blok di kelima halaman). Gaya layar login ada di `modules/auth/auth.css`, gaya Monitoring Petugas di `modules/monitoring-petugas/monitoring-petugas.css`, tombol CARI Daftar Laporan di `modules/laporan/laporan.css`. Jendela milik Form Input (berhasil disimpan, Area, Kategori) ada di `pages/Page_Input.html`, bukan di halaman Laporan.
- Gaya Form Input (7 blok, dulu di `pages/Page_Input.html`) ada di `modules/laporan-input/laporan-input.css`; kontrak tampilan SPMU di audit GitHub memeriksa file itu.
- Server: `lib/laporan-akses.ts` hanya hak lihat dan edit; isi laporan di `lib/laporan-data.ts`; aturan kategori di `lib/kategori.ts`; jejak audit di `lib/audit.ts`.
- Bukti tidak ada perubahan tampilan: potret layar (sekarang 80 keadaan, ukuran HP dan komputer) identik piksel demi piksel sebelum dan sesudah penataan.

### 6.2 Batas antar modul (dijaga otomatis)

Visi KA IPSRS (10-12-2026): LHI tersusun rapi, tidak tumpang tindih, profesional, dan dapat ditambah modul baru tanpa memengaruhi modul lain. Batas berikut dijaga audit GitHub; pelanggaran menghentikan pemasangan.

| Batas | Cara kerja | Penjaga |
|---|---|---|
| Modul rusak tidak menjatuhkan aplikasi | `core/loader.js`: file modul yang gagal diunduh atau error saat dijalankan dilewati dan dicatat di `IPSRS.modulGagal`; hanya file inti yang wajib termuat | Uji "Module failure guard" |
| Error perluasan tidak menghentikan alur inti | `core/hooks.js`: bila perluasan sebuah modul error, error dicatat di `IPSRS.perluasanGagal` atas nama modulnya lalu alur inti tetap dijalankan; error dari alur inti sendiri tetap diteruskan | Uji "Hook guard" |
| Tidak menimpa fungsi modul lain | Perubahan alur hanya lewat `IPSRS.hooks.extend` dan `IPSRS.hooks.on` | Module isolation gate |
| Fungsi modul pribadi | Script modul dibungkus; yang dipakai bersama dibuka lewat `window.nama = nama` | Module privacy gate |
| Data bersama satu pemilik | Setiap nama global (`window.X`) dan variabel bersama di inti hanya diubah satu modul, termasuk menambah atau menghapus isinya (`push`, `splice`, isi indeks). Modul lain membaca, atau memanggil fungsi pemiliknya (contoh: `window.bukaLaporan(opsi)` milik modul Laporan, `window.kosongkanPilihanPetugas()` milik panel petugas). Bila data master berubah, pemiliknya mengumumkan peristiwa `masterdata:berubah` dan setiap modul mengisi pilihan di halamannya sendiri | Shared data single owner gate |
| Inti tidak bergantung pada modul | Inti memanggil fungsi milik modul hanya lewat `panggilModul_('nama', ...)` atau dengan pemeriksaan `typeof`; bila modulnya gagal dimuat, langkah itu dilewati dan dicatat | Core-to-module call gate |
| Setiap file punya modul pemilik | Setiap file aplikasi, fungsi server, skrip, alur GitHub, dan uji terdaftar di `LOCK_REGISTER.yaml` (23 modul); grup `REGRESSION_MATRIX.yaml` sama dengan id modul | Module ownership gate |
| Gaya satu pemilik | Setiap aturan gaya ditulis di satu file saja | CSS single owner gate |
| Gaya modul tidak mengubah tampilan bersama | Aturan gaya modul diawali id atau class milik modul, bukan class bersama (`.btn`, `.modal`, `.topbar`) atau elemen umum | Module CSS boundary gate |
| Kontrak modul sesuai kode | Aksi server dan jalur resmi setiap modul di Bagian 6.1, serta daftar aksi Bagian 7, dicocokkan dengan kode | Module contract gate |
| Aksi server satu pemilik | Setiap aksi `ipsrs-api` ditangani satu file di `actions/`; baris pertama setiap modul aksi melewatkan aksi milik modul lain | Server action single owner gate |

### 6.3 Membuat modul baru

Kerangka resmi ada di `docs/contoh-modul/` (script, gaya, dan aksi server) dan ikut diperiksa audit (New module template gate, cek tipe Deno). Langkah:
1. Salin kerangka menjadi `frontend/modules/<nama-modul>/` (dan `supabase/functions/ipsrs-api/actions/<nama-modul>.ts` bila butuh aksi server); ganti kata `contoh` dengan nama modul.
2. Daftarkan script di `core/manifest.js` dengan `module: '<nama-modul>'` dan penanda versi. Modul yang tidak wajib untuk membuka aplikasi didaftarkan di bagian `optional`.
3. Daftarkan CSS modul di `index.html` dengan penanda versi. Semua aturan gaya diawali id atau class `<nama-modul>-`.
4. Aksi server baru: tambahkan `handle<NamaModul>` ke `ACTION_MODULES` di `ipsrs-api/index.ts`, hak akses diperiksa di server, tindakan penting dicatat lewat `audit()`. Tampilan memanggilnya dengan `authRun('apiNamaAksi', { ... })` (data satu objek), sehingga `core/app-core.js` tidak perlu diubah.
5. Tabel baru: migrasi dengan RLS aktif; data tidak dibaca langsung dari tampilan.
6. Perbarui Bagian 6, 6.1, dan 7, tambahkan uji di `tests/e2e/app-smoke.spec.mjs` dan `REGRESSION_MATRIX.yaml`.
7. Jalankan audit lokal (`node scripts/audit-total.mjs`) dan uji; semua gerbang wajib lolos sebelum dikirim ke GitHub.
8. Modul baru wajib melalui siklus hidup Bagian 6.4 (mulai dari status Uji KA) sebelum menjadi bagian tetap aplikasi.

### 6.4 Siklus hidup modul baru (keputusan KA IPSRS 10-12-2026)

Tujuan: uji coba dan perbaikan modul baru hanya terjadi di akun KA IPSRS, tidak mengganggu petugas yang sedang menginput LHI. Setiap modul baru diberi saklar modul yang disimpan di database dan diatur KA IPSRS dari menu Hak Akses, bagian **Modul Uji Coba**. Saklar dijaga di tampilan dan di server: aksi server modul menolak akun yang belum berhak walaupun dipanggil langsung.

| Tahap | Siapa yang memakai | Terlihat di Hak Akses, Modul Uji Coba | Pindah ke tahap berikut bila |
|---|---|---|---|
| 1. Uji KA (sementara) | Hanya akun KA IPSRS. Petugas lain tidak melihat menu dan tombolnya | Ya, bertanda "Sementara" | KA IPSRS menilai modul sudah berjalan benar. Data uji dihapus dulu (dengan konfirmasi KA karena tidak bisa dibatalkan) |
| 2. Bertahap | KA IPSRS dan petugas yang dipilih KA | Ya, beserta daftar petugas terpilih | KA IPSRS menilai tidak ada masalah pada petugas terpilih |
| 3. Semua, masa pemantauan 1 bulan | Semua petugas | Ya, dengan hitungan hari pemantauan (hari ke-N dari 30) | 30 hari berturut-turut tanpa error modul tercatat dan tanpa keluhan, lalu KA IPSRS menyetujui |
| 4. Tetap (masuk aplikasi utama) | Semua petugas | Tidak lagi | Tahap akhir |

Ketentuan:
1. Selama tahap 1 sampai 3, KA IPSRS dapat mengembalikan modul ke tahap 1 seketika tanpa pemasangan ulang aplikasi. Pengembalian ke tahap 1 atau perbaikan besar mengulang hitungan pemantauan dari hari ke-1; perbaikan kecil tidak.
2. "Lancar" diukur, bukan dirasakan: error modul di perangkat (`IPSRS.modulGagal`, `IPSRS.perluasanGagal`) dan error aksi server modul dikirim ke server dan dihitung per hari. Aplikasi menampilkan pengingat kepada KA IPSRS saat modul sudah 30 hari lancar dan siap dipindah ke aplikasi utama.
3. Pemindahan ke tahap 4 dilakukan atas persetujuan KA IPSRS: pemeriksaan saklar dibuang dari kode, modul dicatat sebagai modul resmi di Bagian 6, 6.1, dan `LOCK_REGISTER.yaml`, lalu modul hilang dari daftar Modul Uji Coba. Setelah itu KA IPSRS dapat menguji modul berikutnya; beberapa modul boleh berada di tahap uji pada waktu yang sama.
4. Selama tahap 1, data modul disimpan di tabel modul sendiri dan tidak masuk hitungan Laporan, Dashboard, Rekap, maupun kepatuhan petugas lain.
5. Modul uji tidak boleh mengubah file bersama (inti aplikasi dan modul lain); hanya boleh menambah file dan tabel baru. Aturan ini dijaga gerbang audit GitHub.
6. Status: aturan disetujui 10-12-2026; saklar modul dan kartu Modul Uji Coba sudah dibangun 10-12-2026 (modul `modul-uji`, Bagian 6). Modul pertama yang memakainya: Cek List Utilitas (tahap Uji KA sejak 11-12-2026, migrasi `20261211010000`).
7. Cara memasang saklar pada modul baru: (a) migrasi modul menambah satu baris `insert into public.modul_uji(kode, nama, keterangan) values ('<nama-modul>', '<Nama Modul>', '<keterangan>')`, sehingga modul mulai di tahap Uji KA; (b) tampilan modul hanya menggambar menu dan tombolnya bila `modulUjiAktif('<nama-modul>')` bernilai benar, dan menggambar ulang saat peristiwa `modulUji:berubah`; (c) setiap aksi server modul memanggil `jagaModulUji(db, '<nama-modul>', s)` lalu menolak bila hasilnya bukan null, dan memanggil `catatErrorServerModul()` saat terjadi error; (d) tabel modul ikut didaftarkan di cadangan data (`actions/cadangan.ts`).

---

## 7. Fungsi server (Supabase Edge Functions)

Semua kode ada di `supabase/functions/`, pengaturan `verify_jwt` di `supabase/config.toml` sama dengan produksi.

Susunan `ipsrs-api` (dipecah per modul 06-12-2026, perilaku tidak berubah):
- `index.ts`: pintu utama. Memeriksa sesi dan mode pemulihan, lalu meneruskan aksi ke modulnya.
- `actions/<modul>.ts`: aksi per modul, yaitu `sesi`, `sistem-info`, `lhi-disiplin`, `laporan`, `monitoring`, `rekap`, `dashboard`, `master-data`, `hak-akses`, `cadangan`. Aksi baru ditulis di file modulnya.
- `lib/`: fungsi bantu bersama, yaitu `http` (jawaban dan CORS), `util` (periode, label peran, baca semua halaman data), `cache`, `kategori`, `laporan-akses` (aturan lihat dan edit laporan), `laporan-data` (bentuk dan pemeriksaan isi laporan), `audit` (jejak audit), `libur` (jatah libur 2 hari per minggu), `sesi` (pengenalan petugas dan jejak audit), `dispatch`, `kata-sandi` (penolakan password baru yang lemah), `kode-reset` (penyimpanan kode Reset PBKDF2), `build-info` (identitas pemasangan, ditulis GitHub saat deploy).
- Setelah dipasang, GitHub memeriksa bahwa `ipsrs-api` benar-benar berjalan di produksi.

| Fungsi | Tugas | verify_jwt |
|---|---|---|
| `ipsrs-api` | API utama aplikasi (laporan, dashboard, master data, monitoring, hak akses, LHI) | false (autentikasi di dalam fungsi) |
| `ipsrs-login` | Login petugas: nama login dicari di database, pesan dan waktu jawab gagal seragam, percobaan dibatasi | false |
| `lhi-block-status` | Status blokir global untuk layar awal | false |
| `lhi-reset-verify` | Verifikasi angka Reset (hash, pembatasan percobaan) | false |

Aksi utama `ipsrs-api`: laporan (`apiGetReports`, `apiGetReportById`, `apiCreateReport`, `apiUpdateReport`, `apiDeleteReport`, `apiGetReportHistory`), dashboard dan rekap (`apiDashboardStats`, `apiGetMonthlyRecap`, `apiGetOverdueReports`), monitoring (`apiGetStaffMonitoring`, `apiGetStaffDailyStatus`, `apiGetOnlineUsers`), master data (`apiGetMasterData`, `apiManageMasterData`, `apiListMasterItemReviews`, `apiReviewMasterItem`, `apiTambahAreaKerja`, `apiTambahItem`; kategori baku hanya bisa dilihat), akses (`apiGetAccessControl`, `apiSetAccessSetting`, `apiListEditPermissions`, `apiSetEditPermission`, `apiListStaff`, `apiAdminResetPassword`, `apiChangePassword`), sesi (`apiWhoAmI`, `apiRecordLogin`, `apiHeartbeat`, `apiLogout`, `apiGetSystemInfo`), cadangan (`apiGetBackupStatus`, `apiExportBackupTable`, `apiRecordBackupDone`), jejak audit khusus KA (`apiGetJejakAudit`, `apiGetJejakAuditJenis`, `apiUnduhJejakAudit`), dan LHI (`apiAdminUnblockLhi`, `apiGetLhiNotifications`, `apiMarkLhiNotificationRead`, `apiGetLhiGraceStatus`, `apiStartLhiGrace`, `apiGetLhiBlockHistory`, `apiPerkuatKodeReset`), saklar modul uji (`apiModulUjiSaya`, `apiCatatErrorModul`, `apiGetModulUji`, `apiSetModulUji`), dan modul uji Cek List Utilitas (`apiCekListShift` cek list per shift, `apiCekListData` data angka untuk grafik dan unduhan).

Saat Mode Blok global aktif, sesi KA IPSRS menjadi **sesi terbatas pemulihan**: hanya aksi sesi, notifikasi, dan menu Hak Akses yang diizinkan; aksi lain ditolak dengan kode `LHI_RECOVERY_ONLY`.

Penegakan blokir LHI (individual dan global) dilakukan di setiap permintaan ke `ipsrs-api`.

### 7.1 Spesifikasi antarmuka `ipsrs-api`

- **Alamat:** `<SUPABASE_URL>/functions/v1/ipsrs-api`, metode `POST`.
- **Autentikasi:** header `Authorization` berisi token login Supabase milik petugas. Tanpa token yang sah, permintaan ditolak.
- **Isi permintaan:** objek JSON dengan `action` (nama aksi, contoh `apiGetReports`) dan `data` (parameter aksi).
- **Jawaban berhasil:** objek JSON dengan `ok` bernilai benar, ditambah data aksi.
- **Jawaban gagal:** objek JSON dengan `ok` bernilai salah, `msg` (pesan dalam Bahasa Indonesia untuk pengguna), dan `code` bila perlu ditangani khusus oleh tampilan.
- **Kode khusus yang ditangani tampilan:** `LHI_RECOVERY_ONLY` (sesi terbatas pemulihan, tampilan membuka Mode Pemulihan) dan `VERSI_BENTROK` (laporan sudah diubah orang lain sejak dibuka; simpanan ditolak agar tidak saling menimpa). Pesan "sesi tidak valid" membuat tampilan keluar dan meminta login ulang.
- **Pemanggilan dari tampilan:** hanya melalui `authRun(namaAksi, ...parameter)` di `core/app-core.js`; modul tidak memanggil `fetch` ke API secara langsung.
- **Aturan perubahan:** aksi baru ditambahkan di `ipsrs-api` lewat GitHub, dicatat di daftar aksi Bagian 7 dan kontrak modul Bagian 6.1. Mengubah bentuk jawaban aksi yang sudah dipakai harus tetap cocok dengan tampilan lama sampai tampilan diperbarui dalam rilis yang sama.

---

## 8. Database Supabase

- **Project:** `tcrmlhfsroyhaxdfwyll`.
- **Tabel utama:** `reports`, `staff`, `master_data`, `report_history`, `audit_log`, `access_settings`, `edit_permissions`, serta tabel LHI (`lhi_discipline_incidents`, `lhi_discipline_obligations`, `lhi_obligation_events`, `lhi_discipline_notifications`, `lhi_block_history`, dan tabel pemulihan). Daftar kolom lengkap di `supabase/schema/tables.sql`.
- **Penjadwal:** pg_cron `lhi-discipline-scheduler-every-5-minutes` menjalankan `run_lhi_discipline_scheduler()` setiap 5 menit.
- **Aturan data:** ID laporan unik; versi naik setiap edit; riwayat menyimpan sebelum dan sesudah; hapus laporan memakai `deleted_at` (soft delete); snapshot nama, bidang, dan peran petugas disimpan di laporan.
- **Keamanan:** RLS aktif; hak edit laporan staf lain (termasuk Administrasi) hanya dari `edit_permissions`, per petugas atau target `SEMUA_TIM`; laporan KA IPSRS dilindungi dari edit pihak lain.

### 8.1 Migrasi database
1. Migrasi baru dibuat sebagai file `supabase/migrations/<versi 14 digit>_<nama>.sql` di GitHub.
2. Setelah audit lolos, GitHub memasangnya ke Supabase lewat `scripts/apply-db-migrations.mjs`: hanya file dengan versi di atas batas `20261206000000` yang belum tercatat di produksi, satu file satu transaksi, lalu versinya dicatat. Jika gagal, tidak ada perubahan sebagian dan pemasangan berhenti. Pemasangan juga berhenti bila produksi memuat migrasi yang tidak ada di GitHub (database diubah di luar GitHub, R130).
3. File migrasi tidak boleh memuat `BEGIN`/`COMMIT` sendiri.
4. Migrasi yang sudah terpasang **tidak boleh diubah isinya**; koreksi dibuat sebagai migrasi baru.
5. Pencocokan GitHub dengan produksi: jalankan workflow **Sync Production Schema** (hanya membaca produksi). Hasilnya dikirim ke branch `sync/production-schema` untuk dibandingkan dengan `supabase/migrations` dan `supabase/schema`.

Setiap migrasi baru diikuti pembaruan `supabase/schema` dari produksi, sehingga riwayat migrasi dan potret struktur di GitHub selalu sama dengan produksi.

### 8.2 Kamus data tabel utama

Daftar kolom lengkap ada di `supabase/schema/tables.sql`. Tabel berikut menjelaskan arti dan aturan setiap tabel.

| Tabel | Isi | Kunci dan kolom penting | Aturan |
|---|---|---|---|
| `staff` | Data petugas | `staff_id` (kunci), `nama`, `role`, `bidang`, `status`, `auth_user_id`, `last_login_at`, `last_seen_at` | Hanya status `Aktif` yang dapat bekerja; `role` salah satu dari KA_IPSRS, ADMINISTRASI, KASIE, STAF, PETUGAS_SHIFT |
| `reports` | Laporan harian | `report_id` (kunci), `staff_id`, `tanggal`, `pukul`, `ruang`, `masalah_kegiatan`, `tindakan`, `status`, `kategori`, `area_kerja`, `item`, kolom spare part dan unit, `version`, `deleted_at` | Snapshot nama, bidang, dan peran disimpan saat dibuat; edit menaikkan `version`; hapus mengisi `deleted_at` (data tetap ada) |
| `report_history` | Riwayat edit laporan | `history_id`, `report_id`, `edited_at`, `data_before_json`, `data_after_json` | Tidak dihapus |
| `audit_log` | Jejak tindakan penting | `audit_id`, `timestamp`, `staff_id`, `action`, `report_id`, nilai lama dan baru | Tidak dihapus |
| `master_data` | Area, item, kategori | `id`, `data_type`, `parent_id`, `name`, `sort_order`, `is_active` | Sumber utama pilihan Form Input |
| `master_item_review_queue` | Item baru yang menunggu diperiksa KA IPSRS | | Diperiksa lewat menu master data |
| `access_settings` | Pengaturan akses | `key` (contoh `LAPORAN_TIM`; baris `ADMINISTRASI_EDIT` tinggal catatan sejarah sejak 29-12-2026), `value` | Diubah hanya oleh KA IPSRS |
| `edit_permissions` | Izin edit antar petugas | `granted_to_staff_id`, `target_staff_id`, `is_active` | Diatur hanya oleh KA IPSRS |
| `lhi_discipline_obligations`, `lhi_obligation_events` | Kewajiban dan peristiwa LHI harian | | Diisi penjadwal |
| `lhi_discipline_incidents`, `lhi_discipline_notifications` | Kejadian dan peringatan disiplin | | Satu peringatan per tahap per hari |
| `lhi_block_history` | Riwayat blokir dan pembukaan | | Sumber menu Riwayat Petugas Terblokir |
| `lhi_recovery_challenges`, `lhi_recovery_sessions`, `lhi_reset_attempts` | Reset dan sesi pemulihan | | Angka Reset disimpan sebagai hash; percobaan dibatasi |
| `staff_dropdown` | Daftar petugas untuk pilihan | | |
| `staff_login_alias` | Nama panggilan login petugas | `alias`, `staff_id` | Diubah lewat migrasi; dibaca fungsi `ipsrs-login` |
| `lvmdp_pengukuran` | Angka LVMDP dari laporan Cek List Utilitas lama tanpa angka baku | `report_id` (kunci, ke `reports`), `tanggal`, `pukul`, `suhu_trafo_c`, `ampere_tertinggi_a`, `klasifikasi_arus` (arus_tertinggi, beban_tercatat) | Hanya dibaca server untuk Grafik Cek List (dipakai bila laporannya masih aktif dan tidak punya angka baku); ikut cadangan; dicatat migrasi 20261216010000 |
| `modul_uji` | Saklar modul uji coba (Bagian 6.4) | `kode` (kunci, sama dengan nama folder modul), `tahap` (UJI_KA, BERTAHAP, SEMUA, TETAP), `petugas_terpilih`, `mulai_pantau_at`, `tetap_at` | Diubah hanya oleh KA IPSRS lewat `apiSetModulUji`; perubahan dicatat di jejak audit (`MODUL_UJI_DIUBAH`) |
| `modul_uji_error` | Error modul uji dari perangkat dan server | `kode`, `sumber`, `staff_id`, `pesan`, `terjadi_at` | Paling banyak 50 catatan per petugas per modul per hari; dasar hitungan 30 hari lancar |
| `lhi_login_attempts` | Pembatas percobaan login gagal | `key_hash`, `failure_count`, `window_started_at` | Kunci disimpan sebagai sidik jari, bukan nama atau alamat asli |

### 8.3 Tabel cadangan lama

Seluruh tabel cadangan lama sudah dihapus 10-12-2026 atas persetujuan KA IPSRS (dimajukan dari jadwal 13-12): 2 schema cadangan (`rollback_20260926_1816`, `lhi_stage1_checkpoint_20261102`) dan 19 tabel `*_backup_*` / `*_snapshot_*`, total 37 tabel dan 4.952 baris, lewat migrasi `20261210060000`. Sebelumnya seluruh isi diarsipkan dan dicek ulang (sidik jari SHA-256 dan jumlah baris) ke bucket privat Supabase Storage `arsip-cadangan-lhi/arsip-2026-12-10` (37 berkas dan manifest.json), dengan tombol GitHub "Arsip tabel cadangan" yang hanya membaca database. Arsip tidak disimpan di GitHub karena memuat hash Reset lama. Cadangan sebelum perubahan besar berikutnya dibuat dengan tombol yang sama, bukan tabel baru di database.

---

## 9. Keamanan dan pengelolaan rahasia

### Prinsip
1. Autentikasi memakai Supabase Auth; setiap permintaan ke `ipsrs-api` diverifikasi di server dan dicocokkan dengan data `staff` (status, peran, blokir LHI).
2. RLS aktif pada tabel aplikasi; akses langsung dari tampilan ke tabel dibatasi.
3. Rahasia hanya disimpan di tempat penyimpanan rahasia platform, tidak di kode, commit, log, atau dokumen.
4. Angka Reset Form Blok disimpan sebagai sidik jari PBKDF2-SHA256 600.000 putaran dengan garam acak di `access_settings` (`LHI_RESET_CODE_HASH`, R13), percobaan dibatasi per alamat. Password baru petugas yang umum, berpola, atau memuat nama/ID ditolak server (pengganti gratis B3).
5. Fungsi LHI hanya menerima permintaan dari asal (origin) aplikasi resmi `https://laporan-harian-ipsrs.rspc.workers.dev` (bawaan di kode, R137). Secret `LHI_ALLOWED_ORIGINS` bila diisi menggantikan daftar itu. Pemantau produksi menguji penolakan asal asing setiap kali berjalan.
6. Setiap tindakan penting tercatat di `audit_log`.

### Daftar rahasia (nama saja, nilainya tidak boleh ditulis)
| Nama | Disimpan di | Dipakai untuk |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | GitHub (secrets repository) | Pemasangan migrasi dan fungsi server ke Supabase, ekspor struktur |
| `CLOUDFLARE_API_TOKEN` | GitHub | Pemasangan tampilan ke Cloudflare |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub | Identitas akun Cloudflare saat pemasangan |
| `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS` | Supabase (otomatis untuk fungsi server) | Akses database dari fungsi server |
| `LHI_ALLOWED_ORIGINS` | Supabase (secret fungsi) | Daftar asal yang diizinkan memanggil fungsi LHI |

### Ketentuan
- Token dibuat dan dimasukkan sendiri oleh KA IPSRS; AI tidak pernah meminta atau menampilkan nilai token.
- Jika token diduga bocor: cabut di platform asalnya, buat baru, ganti di GitHub, lalu catat di Riwayat.
- Peninjauan token: setiap 6 bulan, periksa token yang masih dipakai dan hapus yang tidak dipakai.

### 9.1 Data pribadi dan masa simpan
- **Data pribadi yang disimpan:** nama, jabatan, bidang, peran, waktu login terakhir, dan perangkat login petugas. Tidak ada data pasien.
- **Akses:** hanya petugas yang login, sesuai cakupan Bagian 5.1. Data tidak dibagikan ke pihak lain.
- **Masa simpan resmi (keputusan KA IPSRS 06-12-2026):**

| Data | Masa simpan |
|---|---|
| Laporan, riwayat edit, jejak audit, riwayat blokir | 10 tahun |
| Notifikasi dan peringatan LHI | 1 tahun |
| Waktu dan perangkat login petugas | 1 tahun |
| Data petugas yang sudah berhenti | Mengikuti masa simpan laporannya |

  Setelah masa simpan habis, data diarsipkan lalu dihapus dengan persetujuan KA IPSRS; tidak ada penghapusan otomatis. Laporan yang dihapus pengguna tetap tersimpan sebagai soft delete sampai masa simpannya habis.
- **Ekspor Excel** yang diunduh menjadi tanggung jawab pengunduh dan tidak boleh disebarkan di luar keperluan RS.
- Acuan: UU 8/1997 tentang Dokumen Perusahaan (10 tahun untuk catatan dan data pendukung administrasi keuangan) dan UU 27/2022 tentang Pelindungan Data Pribadi (data dihapus setelah masa retensi berakhir).

---

## 10. Cloudflare

- Worker `laporan-harian-ipsrs`, URL `https://laporan-harian-ipsrs.rspc.workers.dev/`.
- Pengaturan dari `wrangler.jsonc` (tanpa binding, `compatibility_date` 2026-09-23, assets dari `./frontend`).
- Dipasang hanya oleh GitHub (wrangler) setelah audit lolos. Pemasang otomatis Cloudflare (Workers Builds) dimatikan 09-12-2026 (R121): pemicunya diarahkan ke cabang `pemasangan-hanya-lewat-github-audit`.
- Ruang lingkup: hanya Worker `laporan-harian-ipsrs`. Worker lain di akun Cloudflare bukan bagian proyek ini.

---

## 11. Tampilan, cache, dan PWA

- Semua halaman dan script didaftarkan di `frontend/core/manifest.js` beserta penanda versi `?v=`, lalu dimuat oleh `core/loader.js`. Setiap perubahan isi file wajib menaikkan penanda versinya di manifest, dan setiap perubahan `core/manifest.js` sendiri wajib menaikkan versinya di `index.html` (keduanya diperiksa audit otomatis).
- `index.html` hanya berisi kerangka halaman; tidak boleh ada script atau gaya tampilan sebaris (inline) baru.
- Karena script dimuat dinamis, event `DOMContentLoaded` sudah lewat saat script berjalan; script tidak boleh bergantung pada event itu.
- `sw.js` hanya untuk instalasi PWA dan tidak menyimpan data API.
- Prinsip tampilan yang sudah disetujui: kartu laporan ramah ponsel; tanggal dd/mm/yyyy; status "Selesai" di kanan atas; tombol tutup modal cukup X; pilihan kategori tidak boleh melompat sampai teks terpilih hilang; field wajib bergaris merah yang jelas; tabel tidak boleh menyebabkan geser samping di ponsel.
- Perubahan tampilan diuji di lebar ponsel (360 sampai 412 px) dan desktop.

### 11.1 Pedoman desain tampilan

Nilai resmi ada sebagai variabel di `frontend/css/style.css` (`:root`). Gaya baru wajib memakai variabel ini, bukan angka atau warna baru.

| Unsur | Ketentuan |
|---|---|
| Warna utama | Biru tua `--primary` #0e5f78 (gelap #093f50, muda #e5f2f5); aksen hijau toska `--accent` #16b3a3 |
| Warna status | Berhasil hijau `--success` #1a9e57; bahaya atau tutup merah `--danger` #d9483c; peringatan kuning `--warning` #c98a12; masing-masing punya warna latar muda |
| Latar dan teks | Latar `--bg` #f3f6f8, kartu putih, teks `--text` #1e2a32, teks pelengkap `--muted` #6b7c86, garis `--border` #e3e9ec |
| Huruf | Plus Jakarta Sans; skala ukuran `--fs-xs` 11 px, `--fs-sm` 12,5 px, `--fs-base` 13,5 px, `--fs-md` 15 px, `--fs-lg` 19 px, `--fs-xl` 24 px |
| Jarak | Kelipatan 4 dan 8 px: `--sp-1` 4 px sampai `--sp-7` 48 px |
| Sudut dan bayangan | Sudut kartu `--radius` 14 px, kecil 10 px; bayangan `--shadow` dan `--shadow-lg` |
| Ukuran sentuh | Tombol di ponsel minimal 40 px |
| Tombol | Tombol utama biru; tombol keluar dan tutup merah; tombol WA tetap hijau sesuai bawaan |
| Ponsel | Bilah atas satu baris; tidak ada geser samping; tombol yang berdampingan dibagi rata; kartu laporan menggantikan tabel lebar |
| Bahasa tampilan | Bahasa Indonesia baku, kalimat pendek, tanpa simbol yang membingungkan |

Gaya khusus modul ditulis di folder modulnya (contoh `modules/laporan/laporan.css`), sedangkan gaya bersama di `css/style.css` dan kerangka di `css/shell.css`.

---

## 12. Lingkungan (environment)

| Lingkungan | Keberadaan | Keterangan |
|---|---|---|
| Produksi | Ada | Cloudflare `laporan-harian-ipsrs` dan Supabase `tcrmlhfsroyhaxdfwyll`; dipakai petugas |
| Uji otomatis | Ada | Browser uji Playwright di GitHub, memakai tampilan dari repo tanpa data produksi |
| Staging (salinan produksi untuk uji manual) | **Belum ada** | Target: project Supabase dan Worker terpisah agar perubahan besar diuji tanpa menyentuh data produksi |

Selama staging belum ada: uji database dilakukan dalam transaksi yang dibatalkan, perubahan besar dibuat bertahap, dan cadangan dibuat sebelum perubahan database.

---

## 13. Peta repository

| Path | Isi |
|---|---|
| `frontend/` | Seluruh tampilan aplikasi (dipasang ke Cloudflare) |
| `frontend/pages/` | Halaman Login, Input, Laporan, Dashboard, Online (dimuat dinamis oleh `index.html`) |
| `frontend/index.html` | Kerangka halaman saja (markup); memuat `core/manifest.js` dan `core/loader.js` |
| `frontend/core/` | Inti aplikasi: `manifest.js` (daftar resmi halaman dan modul beserta versi), `loader.js` (pemuat), `hooks.js` (jalur resmi antar modul dan peristiwa `login:success`, `masterdata:berubah`, `hakakses:dirender`, `modulUji:berubah`, `forminput:direset`, `forminput:terisi`), `config.js` (konfigurasi publik), `pwa.js` |
| `frontend/modules/<modul>/` | Satu folder per modul: script dan gaya tampilan khusus modul (auth, cadangan, dashboard, hak-akses, kategori, laporan, laporan-input, lhi-disiplin, master-data, monitoring, monitoring-petugas, rekap, sistem-info) |
| `frontend/core/app-core.js`, `navigation.js`, `periode.js`, `init.js` | Inti aplikasi (dulu bagian `app.js`): sesi, pemanggil API, navigasi, periode, inisialisasi. `init.js` wajib dimuat paling akhir |
| `frontend/css/` | `style.css` (gaya bersama) dan `shell.css` (kerangka aplikasi) |
| `supabase/functions/` | 6 fungsi server (Bagian 7); `ipsrs-api` terdiri dari `index.ts`, `actions/`, dan `lib/` |
| `supabase/migrations/` | Riwayat migrasi database, **persis sama dengan produksi** |
| `supabase/schema/` | Potret struktur produksi (fungsi, trigger, policy, tabel, cron) untuk pencocokan |
| `supabase/config.toml` | Pengaturan fungsi server (`verify_jwt`) |
| `scripts/audit-total.mjs` | Audit statis |
| `scripts/apply-db-migrations.mjs` | Pemasang migrasi baru ke Supabase |
| `scripts/export-production-schema.mjs` | Ekspor struktur produksi (hanya membaca) |
| `scripts/monitor-production.mjs` | Pemeriksaan produksi untuk Pantau Produksi (hanya membaca) |
| `scripts/measure-performance.mjs` | Pengukur kecepatan untuk Ukur Kecepatan (hanya membaca) |
| `scripts/arsip-cadangan.mjs` | Arsip tabel cadangan ke bucket privat Supabase Storage (hanya membaca database) |
| `tests/e2e/app-smoke.spec.mjs` | Uji browser Playwright |
| `.github/workflows/` | `ipsrs-audit-gate.yml`, `deploy-production.yml`, `sync-production-schema.yml`, `pantau-produksi.yml`, `ukur-kecepatan.yml`, `arsip-cadangan.yml` |
| `docs/` | `REGISTER_TEMUAN_AUDIT.md` (register temuan), `LAPORAN_AKHIR_AUDIT.md`, `contoh-modul/` (kerangka resmi modul baru, Bagian 6.3) |
| `github-pages-redirect/` | Halaman pengalih GitHub Pages |
| `backups/2026-12-05/` | Titik pemulihan Form Blok 05-12-2026 (dirujuk `BASELINE_REGISTER.yaml`) |
| `wrangler.jsonc` | Pengaturan Cloudflare Worker (assets dari `./frontend`) |

---

## 14. Aturan kerja (wajib untuk AI dan engineer)

1. **Ikuti keputusan KA IPSRS.** Jangan menambah fitur, kategori, istilah, atau perubahan di luar yang diminta.
2. **Ubah seminimal mungkin.** Satu file bisa dipakai banyak modul; mengubah file bersama tidak berarti boleh mengubah perilaku lain di dalamnya.
3. **File berisiko tinggi** (dampaknya lintas modul): `frontend/core/*` (terutama `app-core.js`, `navigation.js`, `manifest.js`, `loader.js`, `hooks.js`), `frontend/index.html`, `frontend/css/style.css`, `frontend/css/shell.css`, `frontend/modules/kategori/kategori-modal.js`, `supabase/functions/ipsrs-api/index.ts` dan `lib/`, dan semua migrasi. Petakan dampaknya sebelum mengubah.
4. **Versi file tampilan wajib dinaikkan** setiap kali isi JS/CSS berubah, agar pengguna tidak memakai file lama: versi file modul di `core/manifest.js`, versi `manifest.js` dan file CSS inti di `index.html`. Audit otomatis menolak perubahan tanpa kenaikan versi.
5. **Bukti, bukan dugaan.** Setiap klaim "sudah diperbaiki", "sudah dicek", "sudah live" wajib punya bukti: commit, hasil uji, hasil deploy, hasil query, atau log produksi. Jika belum ada bukti, tulis "belum bisa memastikan".
6. **Jangan menyebut audit "total"** jika ada bagian yang belum diperiksa.
7. **Data produksi** tidak boleh diubah untuk keperluan uji. Uji yang menyentuh database dilakukan dalam transaksi yang dibatalkan, lalu dicek bahwa data tetap bersih.
8. **Rahasia** (service role key, token, kata sandi) tidak boleh masuk kode tampilan, commit, log, atau dokumen.
9. **Tindakan yang tidak bisa dibatalkan** (hapus data, hapus branch, hapus tabel) wajib mendapat persetujuan KA IPSRS lebih dulu.
10. **Pertahankan perbaikan yang sudah terbukti**, kecuali KA IPSRS meminta rollback.
11. **Akar masalah dulu.** Untuk perbaikan, telusuri seluruh jalurnya (data, logika, JavaScript, tampilan, cache, deploy) sebelum mengubah kode, lalu uji ulang setelah perbaikan.
12. **Bahasa komunikasi** dengan KA IPSRS: Indonesia, kalimat biasa, tanpa simbol panah atau tanda sama dengan.

---

## 15. Standar kode dan konvensi

1. **Catatan commit** memakai format `jenis(ruang lingkup): ringkasan` dalam Bahasa Indonesia. Jenis: `feat` (fitur), `fix` (perbaikan), `style` (tampilan), `docs` (dokumen), `test` (uji), `chore` (pemeliharaan), `refactor` (penataan tanpa ubah perilaku).
2. **Penanda versi file tampilan** di `core/manifest.js` (atau `index.html` untuk file inti) memakai format `?v=YYYYMMDD-NAMA-PERUBAHANn`.
3. **Nama file migrasi**: `YYYYMMDDHHMMSS_nama_singkat.sql`, huruf kecil dan garis bawah.
4. **Kode baru** ditulis di folder modul yang sesuai, bukan di `core/` kecuali memang fungsi inti. Fungsi bersama tidak digandakan.
5. **Teks yang dilihat pengguna** dalam Bahasa Indonesia baku, singkat, tanpa singkatan yang tidak umum.
6. **Komentar kode** menjelaskan alasan, bukan mengulang isi kode; aturan bisnis merujuk ke dokumen sumbernya.
7. **Tidak ada kode mati**: fitur yang dihentikan dihapus dari kode (riwayatnya tetap di GitHub), bukan dinonaktifkan dan dibiarkan.
8. **Modul baru** dibuat sebagai folder `frontend/modules/<nama-modul>/` berisi script dan gayanya sendiri, dan didaftarkan di `core/manifest.js`.
9. **Hubungan antar modul hanya lewat jalur resmi** `frontend/core/hooks.js`: `IPSRS.hooks.extend(titik, fungsi, modul)` untuk mengubah alur fungsi inti (titik yang sah: `performLogin`, `goPage`, `authRun`, `canEditReport`, `applyFilters`, `renderReportTable`, `loadReportsBySelectedMonth`, `loadStaffMonitoring`, `loadMonthlyRecap`) dan `IPSRS.hooks.on(peristiwa, fungsi, modul)` untuk bereaksi (peristiwa: `login:success`; `masterdata:berubah` saat data master selesai dimuat, dikosongkan, atau ditambah; `hakakses:dirender` saat panel Hak Akses selesai digambar; `modulUji:berubah` saat daftar modul uji akun ini dimuat; `forminput:direset` saat Form Input dikosongkan untuk laporan baru atau mulai dipakai mengedit; `forminput:terisi` saat isian laporan yang diedit selesai dipasang). Menimpa fungsi global milik modul lain dilarang dan **digagalkan otomatis oleh audit** (Module isolation gate). Titik atau peristiwa baru ditambahkan di `hooks.js` dan dicatat di sini. Script modul wajib dibungkus agar fungsinya pribadi; fungsi yang perlu dipakai bersama dibuka secara tertulis lewat `window.nama = nama` (digagalkan otomatis oleh Module privacy gate bila tidak dibungkus).
12. **Data bersama satu pemilik:** nama global dan variabel bersama hanya diubah modul pemiliknya; modul lain memanggil fungsi pemilik (Bagian 6.2). Gaya modul diawali id atau class milik modul. Keduanya digagalkan otomatis oleh audit bila dilanggar.
10. **Penanganan galat:** setiap pemanggilan server memeriksa `ok`; pesan galat untuk pengguna memakai `msg` dari server atau kalimat Bahasa Indonesia yang jelas, tidak menampilkan pesan teknis. Galat tidak boleh didiamkan tanpa jejak.
11. **Pencatatan:** galat server dicatat dengan `console.error` beserta label yang mudah dicari (contoh `[AUDIT_LOG_FAILED]`) dan dibaca di log fungsi Supabase. Data rahasia dan isi laporan tidak dicatat di log.

---

## 16. Alur setiap perubahan sampai produksi (SOP) dan kriteria selesai

Setiap perubahan **tidak dianggap selesai saat commit dibuat**. Urutannya:

1. **Persiapan:** baca dokumen ini dan dokumen fitur terkait; tentukan modul dan file yang terdampak.
2. **Titik pemulihan:** catat commit sebelum perubahan. Untuk perubahan database, buat cadangan atau catat cara rollback.
3. **Ubah kode di GitHub** (branch `main`, kecuali diminta lain), sesuai ruang lingkup yang diminta.
4. **Audit otomatis GitHub** (`IPSRS Automated Audit Gate`): sintaks, rujukan file, versi cache, kebocoran rahasia, konsistensi migrasi, register kunci, dan uji browser (Playwright).
5. **Jika audit gagal:** perbaiki penyebabnya, jangan pasang. Jika uji gagal karena waktu uji yang meleset (tanpa perubahan terkait), uji boleh dijalankan ulang satu kali dan hasilnya dilaporkan.
6. **Pemasangan otomatis GitHub** (`Deploy IPSRS Production`) setelah audit lolos dan SHA yang diaudit masih `main` terbaru:
   - tampilan ke Cloudflare dan GitHub Pages;
   - migrasi database baru ke Supabase (`scripts/apply-db-migrations.mjs`, satu file satu transaksi);
   - `ipsrs-api` dan fungsi server lain yang berubah ke Supabase.
7. **Verifikasi:** cek hasil setiap job pemasangan dan, bila memungkinkan, log atau data produksi.
8. **Laporan ke KA IPSRS:** apa yang berubah, commit, hasil audit, hasil pemasangan, dan bukti verifikasi. Audit lolos tidak sama dengan pemasangan berhasil, dan pemasangan berhasil tidak sama dengan aplikasi terbukti berjalan.

KA IPSRS cukup meminta "perbaiki"; pemasangan ke produksi adalah bagian wajib dari pekerjaan dan tidak perlu diminta terpisah.

### Kriteria selesai

Sebuah pekerjaan baru boleh disebut selesai jika semua butir berikut terpenuhi:
1. Kode ada di GitHub branch `main`, dengan catatan commit sesuai standar.
2. Audit otomatis dan uji browser lolos.
3. Pemasangan ke Cloudflare dan Supabase berhasil.
4. Perilaku baru dibuktikan: uji otomatis baru atau yang diperbarui, tangkapan layar, atau data produksi.
5. Dokumen ini dan dokumen fitur terkait diperbarui dalam commit yang sama (Bagian 26).
6. Untuk migrasi database: `supabase/schema` diperbarui dari produksi.
7. Hasilnya dilaporkan ke KA IPSRS dalam kalimat biasa.

---

## 17. Kunci modul

- `LOCK_REGISTER.yaml` berisi daftar modul dan statusnya. Audit otomatis menggagalkan perubahan pada file modul berstatus `LOCKED` kecuali catatan commit memuat `[UNLOCK <ID_MODUL>]` atas izin KA IPSRS.
- **Keputusan KA IPSRS 06-12-2026:** selama tahap pengembangan **tidak ada modul yang dikunci** (semua `STABLE_CANDIDATE`). Penguncian per modul dipertimbangkan setelah aplikasi stabil 6 bulan, paling cepat 06-06-2027, agar pengembangan satu modul tidak memengaruhi modul lain.
- Saat penguncian diberlakukan kembali, cakupan kunci dibuat sempit (hanya file khusus modul tersebut, tidak termasuk file bersama seperti `style.css`).
- Perlindungan selama pengembangan: audit otomatis dan uji regresi.

---

## 18. Manajemen permintaan, rilis, dan keputusan

### Permintaan perubahan
1. Permintaan datang dari KA IPSRS (atau disetujui KA IPSRS).
2. Untuk perubahan aturan bisnis, keputusan KA IPSRS dicatat dulu di dokumen fitur (contoh: README Form Blok) sebelum kode diubah.
3. Perubahan yang ambigu ditanyakan dulu; perubahan yang tidak bisa dibatalkan wajib mendapat persetujuan eksplisit.

### Rilis
- Setiap commit yang lolos audit langsung dipasang ke produksi (rilis berkelanjutan).
- **Penomoran rilis:** setiap rilis dikenali dari kode commit GitHub (7 karakter) dan penanda versi file `YYYYMMDD-NAMA` di daftar resmi file. Perubahan besar yang mengubah aturan bisnis diberi tanda versi `vTAHUN.BULAN.URUTAN` (contoh `v2026.12.1`) di GitHub dan dicatat di Riwayat.
- Rilis yang mengubah aturan bisnis dicatat di Bagian Riwayat dan dokumen fitur terkait.
- Rollback: pasang ulang commit sebelumnya dari GitHub; untuk database, gunakan migrasi pembalik yang disiapkan.

### Log keputusan KA IPSRS
| Tanggal | Keputusan |
|---|---|
| 2026-12-05 | Aturan Form Blok revisi: peringatan hari ke-4 sampai ke-7 ke seluruh petugas, blokir individual hari ke-8 (buka hanya oleh KA IPSRS, batas 24 jam), pengingat hari ke-9, peringatan keras hari ke-10, blokir global hari ke-11 |
| 2026-12-06 | Notifikasi disiplin tampil setiap login, nama bernomor merah, hidup, tanpa tanggal, kartu bisa dikirim ke WA |
| 2026-12-06 | KA IPSRS dikecualikan dari blokir individual (hak prerogatif, tidak diumumkan), tetap kena peringatan dan tetap memicu blokir global |
| 2026-12-06 | GitHub kode utama, Cloudflare hosting, Supabase tempat data; perubahan hanya lewat GitHub |
| 2026-12-06 | Tidak ada modul yang dikunci selama tahap pengembangan; penguncian per modul setelah stabil 6 bulan |
| 2026-12-06 | Dokumen kontrol digabung menjadi satu dokumen induk `MASTER_PROJECT.md` |
| 2026-12-06 | Selama masa kelonggaran 5 hari, semua petugas dapat membuka aplikasi untuk mengisi LHI: tidak ada blokir individual, dan blokir global tidak terpicu sampai kelonggaran berakhir |
| 2026-12-06 | Target disetujui: halaman tampil maksimal 3 detik dan aksi 2 detik; kehilangan data maksimal 24 jam (RPO) dan pulih maksimal 4 jam (RTO); penanganan gangguan kritis maksimal 4 jam, tinggi hari yang sama, sedang 1 sampai 3 hari; jadwal peta jalan Desember 2026 sampai Juni 2027 |
| 2026-12-06 | Masa simpan resmi: laporan, riwayat, jejak audit, dan riwayat blokir 10 tahun; notifikasi LHI dan data login 1 tahun. Cadangan manual minimal sebulan sekali ke hardisk eksternal atau Google Drive, dengan peringatan di aplikasi |
| 2026-12-06 | 18 tabel cadangan lama dibiarkan dulu; ditinjau 13-12-2026 dan dihapus setelah diarsipkan bila pembaruan aplikasi selama seminggu aman |
| 2026-12-08 | Setiap petugas berhak libur 2 hari per minggu (Senin sampai Minggu); hari libur tidak wajib isi LHI dan tidak menurunkan kepatuhan (B2) |
| 2026-12-08 | Kategori baku dikunci: tombol dan jendela Tambah Kategori dihapus; kategori tidak bisa ditambah dari aplikasi maupun server |
| 2026-12-08 | Perbesaran layar dua jari diaktifkan lagi (R28) |
| 2026-12-09 | Login lewat fungsi server `ipsrs-login` dengan nama login di database (R43); daftar nama login di kode tampilan dihapus (keputusan 1B dibatalkan) |
| 2026-12-09 | Pemasang otomatis Cloudflare (Workers Builds) dimatikan; pemasangan hanya oleh GitHub setelah audit lolos (R121) |
| 2026-12-10 | Kode Reset tetap 6 digit dan angka lama; penyimpanannya diperkuat (R13) |
| 2026-12-10 | Fitur berbayar dilewati dulu dengan data, alasan, dan status berbayarnya dicatat, lalu dikerjakan pengganti gratis; perlindungan password bocor Supabase (B3, paket Pro) ditunda |
| 2026-12-10 | Penghapusan tabel cadangan dimajukan ke 10-12 setelah arsip lengkap; arsip disimpan di bucket privat Supabase Storage, bukan GitHub |
| 2026-12-10 | Cabang main dilindungi aturan GitHub "Lindungi main": tidak bisa dihapus dan tidak bisa ditimpa paksa; tanpa pengecualian akun |
| 2026-12-10 | Jejak audit dibuatkan layar khusus KA IPSRS (pilihan 1); Administrasi tidak melihat jejak audit |
| 2026-12-10 | Daftar resmi kategori laporan: 12 kategori di database; daftar lama 8 kategori dihapus |
| 2026-12-10 | Visi pengembangan: LHI tersusun rapi, tidak tumpang tindih, profesional, dan dapat ditambah modul baru tanpa memengaruhi modul lain; dijaga batas antar modul Bagian 6.2 |

---

## 19. Pengujian

- **Audit statis** (`scripts/audit-total.mjs`): sintaks, rujukan asset, versi cache, rahasia, migrasi, fungsi ganda, register kunci dan uji, isolasi modul, fungsi pribadi modul, batas antar modul (Bagian 6.2: data bersama, gaya, kontrak modul, aksi server, kerangka modul baru), keaslian pustaka CDN, pembatas asal fungsi LHI, dan pemotongan data (pengambilan tabel besar wajib dibaca bertahap karena batas server 1.000 baris). Cek tipe semua fungsi server dengan Deno.
- **Uji browser** (Playwright, 65 uji di `tests/e2e/app-smoke.spec.mjs`): startup dan asset penting; jalur resmi antar modul; pagar kegagalan modul dan perluasan; peringatan dan unduh cadangan; Rekap bulanan; Monitoring harian; pengingat laporan lama; ekspor Excel; tombol hapus laporan; Dashboard (muat, drill-down Belum Selesai, tabel spare part, mobile); Form Input (gulir keyboard, picker area dan item baru, pilihan spare part/unit, konfirmasi simpan, draf otomatis); tampilan pemberitahuan server; saringan Laporan saat data master berubah dan kartu Dashboard Spare Part / Unit Baru; menu logo (Info Sistem, Cadangan, Jejak Audit). Daftar dan status di `REGRESSION_MATRIX.yaml`.
- Uji login per peran dan RLS dengan akun asli belum tersedia; memerlukan akun uji khusus non-produksi.
- Kegagalan uji memblokir pemasangan.

### 19.1 Keterlacakan kebutuhan ke uji

| Kebutuhan | Modul | Uji otomatis saat ini | Celah |
|---|---|---|---|
| F-01 Login | AUTH | startup, jalur resmi `performLogin` | Belum ada uji login nyata per peran (perlu akun uji) |
| F-02 Buat, edit, hapus laporan | REPORT | konfirmasi simpan, tombol hapus | Uji edit dan hapus dengan server |
| F-03 Isi laporan dan SPMU | REPORT, KAT, SPARE_MATERIAL_UNIT | picker area, item baru, pilihan SPMU | |
| F-04 Draf otomatis | REPORT | draf otomatis per petugas | |
| F-05 Daftar laporan dan Excel | LAPORAN | ekspor Excel (3 uji) | Uji filter |
| F-06 Dashboard | DASH | 4 uji Dashboard | |
| F-07 Rekap bulanan | REKAP | rekap per petugas dan penanda muat | Uji dengan data server asli (perlu akun uji) |
| F-08 Monitoring | MONITORING | hitungan sudah/belum isi dan penanda muat | Uji dengan data server asli (perlu akun uji) |
| F-09 Pengelolaan oleh KA IPSRS | MASTER, AUTH | belum ada | Perlu akun uji |
| F-10 Jejak audit | AUDIT_LOG | belum ada | Uji database dalam transaksi yang dibatalkan |
| F-11 Disiplin LHI | LHI_FORM_BLOK | pemberitahuan server | Uji penjadwal dalam transaksi yang dibatalkan |
| F-12 Pengingat laporan lama | REPORT | hanya laporan Belum Selesai berumur 25 hari atau lebih yang tampil | |
| F-13 Cadangan manual | CADANGAN | peringatan dan unduh cadangan | Uji server dengan akun uji |

Celah pada tabel ini masuk Isu terbuka dan ditutup bertahap sesuai Peta jalan.

---

## 20. Operasional dan penanganan gangguan

### Pemantauan yang tersedia
| Yang dipantau | Tempat melihat |
|---|---|
| Hasil audit dan pemasangan | GitHub, menu Actions |
| Log fungsi server dan database | Supabase, menu Logs |
| Riwayat pemasangan tampilan | Cloudflare, Worker `laporan-harian-ipsrs` |
| Penjadwal LHI | Supabase, tabel `cron.job_run_details` |
| Kesehatan produksi setiap 30 menit | GitHub, workflow **Pantau Produksi LHI** |
| Kecepatan aplikasi setiap Senin 03.13 WIB | GitHub, workflow **Ukur Kecepatan LHI** (ringkasan di halaman hasil) |

### Peringatan otomatis
- **Pantau Produksi LHI** memeriksa setiap 30 menit: tampilan Cloudflare dapat dibuka, `lhi-block-status` menjawab, `ipsrs-api` berjalan, penjadwal LHI berhasil dalam 20 menit terakhir, tidak ada fungsi database SECURITY DEFINER yang dapat dipanggil tanpa melalui server, `ipsrs-login` menjawab dari alamat aplikasi resmi, dan menolak alamat asing. Bila ada gangguan, GitHub membuat pemberitahuan (issue berlabel `gangguan-produksi`) yang menyebut akun KA IPSRS sehingga terkirim ke email KA IPSRS. Pemberitahuan ditutup otomatis saat produksi pulih.
- **Pemasangan gagal** (audit tidak lolos atau pemasangan ke Cloudflare, GitHub Pages, atau Supabase gagal) juga membuat pemberitahuan yang sama.

### Tingkat gangguan (disetujui KA IPSRS 06-12-2026)
| Tingkat | Contoh | Target penanganan |
|---|---|---|
| Kritis | Semua petugas tidak bisa login, data laporan hilang atau salah, blokir salah sasaran | Ditangani segera, maksimal 4 jam |
| Tinggi | Satu fitur utama tidak berjalan (simpan laporan, dashboard) | Hari yang sama |
| Sedang | Tampilan salah, fitur pendukung terganggu | 1 sampai 3 hari |
| Rendah | Kosmetik, penyempurnaan | Sesuai jadwal pengembangan |

### Langkah penanganan
1. Catat gejala, waktu, dan siapa yang terdampak.
2. Hentikan dampak lebih luas (contoh: kembalikan ke commit sebelumnya, atau buka blokir yang salah atas izin KA IPSRS).
3. Cari akar masalah dari log dan riwayat perubahan.
4. Perbaiki lewat GitHub sesuai alur perubahan; koreksi data hanya atas izin KA IPSRS dan dicatat.
5. Laporkan ke KA IPSRS: penyebab, perbaikan, data yang terdampak, dan pencegahan.

### Cadangan berkala
- Cadangan database bawaan Supabase mengikuti paket langganan project; jadwal dan masa simpannya **perlu dipastikan** di dasbor Supabase.
- Target tambahan: ekspor data penting (laporan, staff, master data) berkala ke penyimpanan terpisah, dan latihan pemulihan minimal setiap 6 bulan.

---

## 21. Cadangan dan pemulihan

1. **Kode:** setiap commit di GitHub adalah titik pemulihan. Checkpoint penting dicatat di `BASELINE_REGISTER.yaml`.
2. **Database:** riwayat migrasi di `supabase/migrations`. Sebelum perubahan besar, jalankan tombol GitHub "Arsip tabel cadangan" atau buat catatan rollback (contoh: `backups/2026-12-05/ROLLBACK-CHECKPOINT.md`); tabel cadangan di database tidak lagi dipakai sejak 10-12-2026.
3. **Fungsi server:** kode di `supabase/functions`; versi lama bisa dipasang ulang dari commit sebelumnya.
4. **Cloudflare:** riwayat deployment Worker; pemasangan ulang dari commit sebelumnya.
5. Rollback kode, database, dan platform adalah tiga prosedur berbeda. Rollback database hanya atas perintah KA IPSRS.
6. **Cadangan manual data (keputusan KA IPSRS 06-12-2026):** KA IPSRS mengunduh cadangan seluruh data minimal sebulan sekali lewat menu logo, Manajemen, Cadangan Data. Hasilnya satu file `cadangan-lhi-YYYY-MM-DD.json` yang disimpan di hardisk eksternal atau Google Drive. Aplikasi menampilkan peringatan setelah login bila cadangan terakhir sudah 30 hari atau lebih. Tabel rahasia (angka Reset dan sesi pemulihan) tidak ikut dicadangkan. Setiap cadangan tercatat di `access_settings` (`CADANGAN_MANUAL_TERAKHIR`) dan jejak audit (`BACKUP_MANUAL`).

---

## 22. Register risiko

| Risiko | Dampak | Kemungkinan | Pengendalian saat ini | Tindak lanjut |
|---|---|---|---|---|
| Perubahan satu fitur merusak fitur lain | Tinggi | Sedang | Audit otomatis, gerbang batas antar modul, pagar kegagalan modul, dan 65 uji browser | Tambah uji per modul |
| Bagian modul masih berbagi lingkup global | Rendah | Rendah | Struktur per modul, jalur resmi `core/hooks.js`, Module isolation gate, Module privacy gate, Shared data single owner gate | Data bersama yang masih dibaca langsung disediakan lewat fungsi inti (Isu terbuka 5) |
| Perubahan langsung di Supabase tanpa lewat GitHub | Tinggi | Rendah | Aturan arsitektur dan workflow Sync Production Schema | Cocokkan berkala |
| Kehilangan data | Kritis | Rendah | Soft delete, riwayat edit, cadangan Supabase | Pastikan jadwal cadangan dan latih pemulihan |
| Token bocor | Tinggi | Rendah | Token di penyimpanan rahasia | Tinjau token setiap 6 bulan |
| Blokir LHI salah sasaran | Tinggi | Rendah | Uji transaksi, riwayat blokir, KA dapat membuka blokir | Uji skenario README Form Blok |
| Tidak ada staging | Sedang | Sedang | Uji transaksi dibatalkan, cadangan sebelum ubah database | Siapkan staging |
| Ketergantungan pada satu orang pengambil keputusan | Sedang | Sedang | Dokumen induk dan log keputusan | Tunjuk pengganti untuk keadaan darurat |

---

## 23. Peta jalan

Urutan dan jadwal disetujui KA IPSRS pada 06-12-2026.

| Tahap | Target | Isi |
|---|---|---|
| 1 | Desember 2026 | Selesaikan sisa Form Blok (sesi pemulihan terbatas KA, tampilan riwayat blokir, nama pemicu di Form Blok); bersihkan salinan dan kode lama |
| 2 | Januari sampai Februari 2027 | Uji login per peran dengan akun uji; tutup sisa celah uji Bagian 19.1 (dokumentasi cakupan data per peran, uji Rekap, Monitoring, pengingat, dan pengukuran kecepatan sudah selesai 06-12-2026) |
| 3 | Maret sampai April 2027 | Staging; latihan pemulihan dari file cadangan (cadangan manual dan peringatan otomatis gangguan sudah ada 06-12-2026) |
| 4 | Desember 2026 | Modularisasi tanpa mengubah perilaku, **selesai 06-12-2026**: struktur `core`/`modules`, jalur resmi antar modul, `app.js` dipecah 18 file, fungsi pribadi tiap modul, dan `ipsrs-api` dipecah per modul |
| 5 | Juni 2027 | Evaluasi stabilitas 6 bulan; penguncian per modul yang sudah stabil |

---

## 24. Riwayat penting

| Tanggal | Perubahan |
|---|---|
| 2026-10-03 s.d. 10-06 | Buku induk kontrol, register kunci/baseline/regresi, audit gate otomatis, sinkronisasi kode 4 fungsi server dengan produksi |
| 2026-10-11 | Koreksi data: area `master_data` ID 905 berganti nama menjadi `K3RS` (langsung di Supabase, data saja) |
| 2026-11-01 s.d. 11-04 | Fitur Form Blok Aplikasi LHI tahap awal dan pemulihan global |
| 2026-11-06 | Peta master project dan checkpoint `checkpoint/2026-11-06-pre-modularization` |
| 2026-12-05 | Aturan Form Blok revisi (hari ke-N, blokir individual hari ke-8, global hari ke-11); perbaikan darurat kunci ulang |
| 2026-12-06 | Notifikasi disiplin LHI (nama bernomor, live, kartu WA); KA IPSRS dikecualikan dari blokir individual; perbaikan kedip Form Input |
| 2026-12-06 | Tidak ada blokir individual selama masa kelonggaran (migrasi `20261206062000`) |
| 2026-12-06 | Perbaikan peringatan tampil ganda: satu peringatan per tahap per hari (migrasi `20261206082000`) |
| 2026-12-06 | Tahap modular 0 dan 1: pembersihan salinan lama dan kode mati; struktur `frontend/core` dan `frontend/modules/<modul>`; `index.html` menjadi kerangka saja |
| 2026-12-06 | Tahap modular 2: semua penimpaan fungsi antar file diganti jalur resmi `core/hooks.js`; audit menggagalkan penimpaan baru; kode mati pembungkus Excel dihapus |
| 2026-12-06 | Tahap modular 3: layar Form Blok ke `modules/lhi-disiplin/form-blok.js`; `app.js` dipecah menjadi 18 file per modul (isi dan urutan sama persis, diverifikasi) |
| 2026-12-06 | Form Blok lengkap: nama pemicu di layar Form Blok, pesan login diperjelas, sesi terbatas pemulihan KA IPSRS, menu Riwayat Petugas Terblokir (migrasi `20261206073000`) |
| 2026-12-06 | Judul peringatan disederhanakan: "Peringatan ke-2 (hari ke-5)" tanpa kata LHI (migrasi `20261206054000`, dipasang oleh GitHub) |
| 2026-12-06 | GitHub ditegakkan kembali sebagai kode utama: kode 3 fungsi LHI disalin ke repo, riwayat migrasi disamakan persis dengan produksi, pemasangan database otomatis dari GitHub, potret struktur produksi |
| 2026-12-06 | Semua kunci modul dicabut selama tahap pengembangan; dokumen kontrol digabung menjadi dokumen ini |
| 2026-12-06 | Monitoring Petugas: "LHI hari ini" menjadi "Isi LHI hari ini" dan "Hari sudah isi bulan ini" menjadi "Isi LHI bulan ini", keduanya hanya menampilkan "Total N LHI" dengan judul 11 px (permintaan KA IPSRS) |
| 2026-12-06 | Monitoring Petugas: label LOGIN AKTIF menjadi AKUN AKTIF (LOGIN DIBLOKIR menjadi AKUN DIBLOKIR); "Tanpa input LHI" menjadi "Hari tanpa input LHI" beserta waktu input terakhir; kartu petugas terblokir di ponsel tidak lagi mendesak nama |
| 2026-12-06 | Pengaman tambahan: uji Rekap, Monitoring, dan pengingat laporan lama; uji keyboard Form Input distabilkan; Ukur Kecepatan LHI mingguan; Pantau Produksi LHI setiap 30 menit dan pemberitahuan pemasangan gagal |
| 2026-12-06 | Masa simpan data ditetapkan KA IPSRS (laporan 10 tahun) dan fitur Cadangan Data: tombol unduh cadangan dan peringatan bulanan agar cadangan disimpan di hardisk eksternal atau Google Drive |
| 2026-12-06 | Tahap modular 4: 110 fungsi dan variabel modul menjadi pribadi; penanda muat Laporan pindah ke jalur resmi; audit menambah Module privacy gate (commit `d3c8fe3`) |
| 2026-12-06 | `ipsrs-api` dipecah per modul (`actions/`, `lib/`), pemeriksaan tipe sama dengan sebelumnya, pemasangan dicek berjalan di produksi (commit `cbd39a8`); diperiksa KA IPSRS di ponsel pukul 19.00 WIB: login, laporan, monitoring, rekap, dashboard, hak akses, dan penanda muat normal |
| 2026-12-06 | Master Projek versi 5.0: tabel kesesuaian kaidah, panduan singkat pengguna, batasan dan asumsi, skenario pengguna dan kriteria penerimaan, strategi solusi, spesifikasi API, data pribadi dan masa simpan, pedoman desain tampilan, penanganan galat, penomoran rilis, pembagian tanggung jawab |
| 2026-12-06 | Master Projek versi 4.0: gambar arsitektur, alur kerja utama, cakupan data per peran, kontrak modul, kamus data, kriteria selesai, dan keterlacakan kebutuhan ke uji; koreksi aturan versi file dan daftar aksi server |
| 2026-12-06 | Tampilan ponsel: tombol Refresh dan Download di Laporan tidak lagi bertumpuk; bilah atas (logo, menu, akun, keluar) menjadi satu baris (`css/shell.css`, `modules/laporan/laporan.css`) |
| 2026-12-07 | Monitoring Petugas: "Hari belum isi bulan ini" menjadi "Hari sudah / belum isi LHI bulan ini" berisi "Sudah N hari | Belum N hari" dalam satu baris selebar kartu, judul 11 px (permintaan KA IPSRS) |
| 2026-12-07 | Monitoring Petugas: "Hari tanpa input LHI" menjadi "Input LHI Terakhir" berisi tanggal dan pukul input terakhir (dd/mm/yyyy, Pukul jj:mm) lalu "Hari ke-N/7 (7 hari blokir)" (permintaan KA IPSRS) |
| 2026-12-07 | Form Input di komputer: setelah Item dipilih atau Status diklik, halaman bergeser sekali sampai tombol Simpan Laporan terlihat, kolom Item tetap di layar; tampilan HP tidak berubah (permintaan KA IPSRS) |
| 2026-12-07 | Istilah "Bidang" di tampilan diganti "Seksi/Tim" (filter Monitoring Harian dan Daftar Laporan, tabel Rekap Bulanan, kolom Daftar Laporan, Excel, Riwayat Petugas Terblokir); nama data di database tetap `bidang` (permintaan KA IPSRS) |
| 2026-12-07 | Istilah "Transaksi" diganti "Total LHI" di Monitoring Harian dan Rekap Bulanan; tanda pemisah "&middot;" yang tampil sebagai teks diperbaiki (permintaan KA IPSRS) |
| 2026-12-07 | Monitoring Petugas: Login terakhir ditulis dd/mm/yyyy, Pukul jj:mm (WIB, tanpa detik) (permintaan KA IPSRS) |
| 2026-12-07 | Pengingat Laporan IPSRS: judul, petunjuk, dan judul kolom tetap; hanya baris laporan yang bergulir (permintaan KA IPSRS) |
| 2026-12-07 | Pemotongan data 1.000 baris diperbaiki di Monitoring Petugas/Harian (angka Oktober dan November sebelumnya kurang), master data, jejak audit, riwayat blokir, dan Rekap; audit menambah Data truncation gate. Tabel titik pemulihan `lhi_function_backup_20261206` dikunci (RLS, tanpa hak anon/authenticated). Potret skema kini memuat `privileges.sql` |
| 2026-12-07 | Keamanan: hak publik atas enam fungsi database LHI berhak penuh (antara lain `lhi_admin_unblock`, yang dapat membuka blokir tanpa login) dicabut; Pantau Produksi kini juga memeriksa agar tidak ada fungsi seperti itu yang terbuka lagi |
| 2026-12-07 | Perbaikan Pengingat Laporan IPSRS: server hanya membaca 1.000 laporan terbaru sehingga laporan belum selesai sebelum 19-10-2026 tidak tampil (9 dari 22). Kini server mengambil hanya laporan yang belum Selesai dan membaca semua halaman |
| 2026-12-07 | Monitoring Petugas: kotak "Hari sudah / belum isi LHI bulan ini" diganti "Belum selesai" (jumlah laporan berstatus belum selesai dari semua bulan dan umur yang paling lama), karena hari libur mingguan membuat angka "belum isi" tampak seperti lalai (keputusan KA IPSRS) |
| 2026-12-07 | Download Excel di Laporan memunculkan pilihan: Sesuai Form Input (17 kolom, urutan Form Input) atau Sesuai Database (25 kolom, ditambah Pelapor dan Waktu Diubah); modul `laporan/export-laporan-excel.js`; uji otomatis memeriksa kedua pilihan dan tombol Batal |
| 2026-12-07 | File Excel unduhan langsung rapi: lebar kolom menyesuaikan isi, garis di semua sel, judul kolom tebal berwarna, baris belang, teks panjang dilipat, filter di judul; library diganti `xlsx-js-style` 1.2.0 (dasar SheetJS 0.18.5 yang sama) dengan pengecekan integritas file |
| 2026-12-07 | Excel unduhan: kolom Tanggal ditulis dd/mm/yyyy; Waktu Input dan Waktu Diubah ditulis dd/mm/yyyy, Pukul HH:MM (WIB) |
| 2026-12-08 | Form Input berkedip saat mengetik di Ruang (dan field teks lain): kotak status draft mengganti tulisan dua kali tiap ketukan sehingga tingginya berubah dan form bergeser 9 sampai 27 px di HP. Tulisan kini hanya berubah sesudah draft tersimpan, dan baris waktu simpan punya tinggi tetap di layar HP; modul `laporan-input/lhi-draft-autosave.js`; uji baru memastikan posisi Ruang tidak bergeser saat mengetik |
| 2026-12-08 | Kotak status draft di Form Input terlalu tinggi di HP (centang, tulisan, dan baris jam kosong masing-masing satu baris). Kini centang sejajar tulisan, jam simpan di bawah tulisan hanya bila ada; modul `laporan-input/lhi-draft-autosave.js` |
| 2026-12-08 | Kedip setelah Simpan lalu OK: goPage menggulir ke atas (0, 80, 250 ms) sementara closeSaveSuccessModal menggulir ke kartu form (180 ms), dan form direset empat kali. Kini satu geser ke atas dan reset berlebih dihapus; modul `core/app-core.js`; uji baru HP dan PC memastikan gulir tidak bolak-balik |
| 2026-12-08 | Kedip saat membuka jendela Unit/Spare Part di HP: geser papan ketik ikut bekerja untuk kolom di dalam jendela dan meloncatkan halaman ke atas. Kolom di dalam jendela kini dikecualikan; modul `laporan-input/form-input-ui.js`; uji baru |
| 2026-12-08 | Pemeriksaan kedip menyeluruh (rekam posisi tiap gambar layar setelah 30 aksi utama di HP dan PC: menu, sub-tab Laporan, semua kolom Form Input, tanggal, Pelapor/LK, Kategori, Area Kerja, Unit, status, Simpan, OK, pilihan Excel). Sisa temuan setelah perbaikan: tidak ada. Belum teruji: memilih Item (mesin uji belum punya daftar item) |
| 2026-12-08 | Kartu Monitoring Petugas: keterangan di bawah nama cukup peran ditambah Seksi/Tim bila memberi info baru (contoh Petugas Shift, Staf ME, Kasie Kesling, KA IPSRS); ID login tidak ditampilkan; modul `core/navigation.js` |
| 2026-12-08 | Audit Tahap 1 temuan K1 (kritis): fungsi `ipsrs-auth-bridge` dinonaktifkan. Fungsi migrasi lama ini terbuka tanpa login dan mengganti password petugas setelah memeriksa ke alamat skrip yang dikirim pemanggil, sehingga akun mana pun termasuk KA IPSRS bisa diambil alih. Kini wajib token dan selalu menjawab 410 |
| 2026-12-08 | Audit Tahap 1 temuan S1: penautan otomatis akun login ke data petugas (`ipsrs-api/lib/sesi.ts`) hanya untuk email resmi @auth.ipsrs.local dan hanya bila petugas belum tertaut; tautan lama tidak lagi ditimpa |
| 2026-12-08 | Audit Tahap 2 temuan S5: `escapeHtml` (core/app-core.js) kini mengamankan tanda kutip; sebelumnya teks laporan berisi tanda kutip dapat menyisipkan kode lewat atribut title grafik Dashboard; uji baru |
| 2026-12-08 | Audit Tahap 2 temuan S6: fungsi `ipsrs-link-account` dinonaktifkan (selalu 410). ID petugas yang ditautkan tidak dicocokkan dengan nama login pemanggil; tidak dipakai aplikasi dan semua 40 petugas sudah tertaut |
| 2026-12-08 | Data petugas: Mardiyono (STAF-PENDAMPING-01) menjadi Petugas Shift, Seksi/Tim Shift; Yosep Kurniawan Galang Narpathie (STAF-PENDAMPING-02) menjadi Staf Workshop. Tidak ada lagi petugas aktif di Seksi/Tim Helper. Migrasi `20261208040000_ubah_seksi_helper_20261208.sql`, diuji dulu dengan blok uji yang dibatalkan |
| 2026-12-08 | Register temuan audit gabungan dibuat di `docs/REGISTER_TEMUAN_AUDIT.md` (laporan 7-12 dan audit per baris jadi satu daftar, satu nomor per temuan) |
| 2026-12-08 | Kelompok 1 temuan B1: jalur tulis langsung ke database ditutup. 8 aturan tulis dihapus (reports, access_settings, edit_permissions) dan hak tambah, ubah, hapus, kosongkan (TRUNCATE) dicabut dari pengguna login di 7 tabel. Hak baca tetap. Migrasi `20261208050000_tutup_jalur_tulis_langsung_20261208.sql`, diuji dulu dengan blok uji yang dibatalkan |
| 2026-12-08 | Kelompok 1 temuan R3: jejak audit untuk ubah pengaturan akses, ubah izin edit, tambah area kerja dari Form Input, ganti password sendiri (`ipsrs-api` actions hak-akses, master-data, sesi) |
| 2026-12-08 | Temuan B2, keputusan KA IPSRS: setiap petugas berhak libur 2 hari per minggu (Senin sampai Minggu). Hari wajib dikurangi jatah libur per minggu; belum isi hari ini yang masih dalam jatah libur berstatus BELUM_ISI_JATAH_LIBUR dan tidak menurunkan kepatuhan. Satu aturan `ipsrs-api/lib/libur.ts` dipakai Monitoring Harian, Rekap Bulanan, Dashboard, dan kartu Monitoring Petugas. Data 1 sampai 8 Desember (21 petugas): kepatuhan 63,1 persen cara lama, 84,5 persen cara baru; uji baru |
| 2026-12-08 | Penataan kode per modul pada baris 1 sampai 4.063 (permintaan KA IPSRS): kode milik modul dipindah keluar dari file inti (app-core 572 menjadi 364 baris, navigation 434 menjadi 295, periode 154 menjadi 99, style.css 961 menjadi 214), modul baru `monitoring-petugas`, 5 file gaya modul, server dipisah ke `laporan-data.ts` dan `audit.ts`, kategori tidak lagi saling memanggil dengan hak akses, kode mati mode perawatan dan 11 class tak terpakai dihapus. 64 potret layar identik sebelum dan sesudah; uji jalur resmi diperbarui |
| 2026-12-08 | Temuan R28, keputusan KA IPSRS: perbesaran layar dua jari diaktifkan lagi (batas maximum-scale dicabut dari index.html). Huruf kolom isian 16 piksel khusus iPhone/iPad agar layar tidak membesar sendiri saat mengetik; Android dan komputer tidak berubah (64 potret identik) |
| 2026-12-08 | Perapian GitHub atas persetujuan KA IPSRS: 146 cabang lama dihapus setelah diarsipkan (arsip-cabang-lama-LHI-20261208.bundle, 148 cabang, disimpan KA IPSRS); cabang yang dipertahankan hanya main dan sync/production-schema (dipakai workflow ekspor skema). 26 usulan perubahan (PR) draf lama ditutup. Info Sistem tidak lagi menunjuk titik rollback Oktober yang usang; cara rollback sekarang: revert commit di main lewat GitHub, riwayat versi juga ada di Cloudflare. |
| 2026-12-08 | Audit Tahap 8 (baris 5.076 sampai 6.075): Filter Petugas Daftar Laporan tidak lagi memuat Dashboard di belakang layar (S10); access-visibility-fix.js dihapus karena menggandakan laporan-subtab.js dan penyaring server (R54); kartu laporan pindah ke modules/laporan/kartu-laporan.js (R52); panel Hak Akses: label izin edit diperbaiki, KA tidak muncul di pilihan, tombol mengikuti akun yang login, gaya pindah ke modules/hak-akses/hak-akses.css (R56 sampai R61); daftar nama login di auth.js diberi catatan (R43, keputusan KA 1B). Potret layar 63 identik, 1 beda efek buram (maksimal 2 tingkat warna). |
| 2026-12-08 | Audit Tahap 7 (baris 4.059 sampai 5.058): grafik status Dashboard kini muncul lagi setelah periode kosong (S9); pengingat cadangan dicek ulang sebelum tampil dan penanda lama dibuang (R46, R47); variabel dan gaya mati dibuang (R48, R51); keterangan grafik satu fungsi (R50); format Unit Baru lewat parameter (R49); catatan Ingat Saya dan pemilik login diperbaiki (R44, R45). Potret layar 64 identik. |
| 2026-12-08 | Perapian lanjutan Tahap 6: tombol dan jendela Tambah Kategori dihapus dari tampilan (keputusan KA IPSRS, kategori baku dikunci); laporan-input.css 968 menjadi 911 baris (39 deklarasi kalah, 20 aturan class tak terpakai, !important 170 menjadi 136); Pelapor/No LK memakai class umum form-lipat; daftar SUMBER Unit/Spare Part satu tempat; 13 gaya langsung Page_Input pindah ke CSS; tulisan hak lihat Daftar Laporan diperbaiki. Potret layar: 48 identik, 16 halaman Laporan beda hanya pada tulisan itu. |
| 2026-12-08 | Audit Tahap 6 dan penataan: blok gaya Page_Login (sekitar 240 baris), Page_Online (66 baris) dan Page_Laporan (7 baris) dipindah ke CSS modul masing-masing; tiga jendela Form Input dipindah dari Page_Laporan ke Page_Input (S7); password dikosongkan saat keluar tanpa Ingat Saya (S8); filter Status Monitoring Harian diberi pilihan Jatah libur (R39); gaya pemeliharaan yang tidak dipakai dihapus (R37). Potret layar 48 dari 64 identik; 16 sisanya karena jendela berhasil disimpan kini terpasang sejak awal (dijelaskan di register). |
| 2026-12-08 | Audit Tahap 5 dan penataan: 7 blok gaya di `pages/Page_Input.html` (sekitar 880 baris) dipindah ke `modules/laporan-input/laporan-input.css` dengan urutan tetap; Page_Input dari 1.159 menjadi 278 baris. Kontrak SPMU di `scripts/audit-total.mjs` kini membaca halaman dan file gaya (diuji: menolak saat aturan dirusak). 64 potret identik |
| 2026-12-09 | Audit Tahap 9 (baris 5.787 sampai 6.786), commit 576a40c: kategori baku satu sumber dari data master (R66); gaya jendela Kategori ke modules/kategori/kategori.css dan gaya pemilih Area ke laporan-input.css (R63, R67); kode mati jendela Kategori dan pemilih kategori lama dibuang (R68, R71, R72); kartu Belum Selesai tidak lagi membuka Laporan dua kali (S12); pesan kepatuhan petugas tidak aktif (R64). Harness potret ditambah 4 keadaan (3 jendela Kategori, pemilih Area): 80 potret identik. |
| 2026-12-09 | Audit Tahap 10 (baris 6.525 sampai 7.524): gulir papan ketik disatukan di modules/laporan-input/keyboard-scroll.js dan form-input-layout.js dihapus (R73); login ulang di tab yang sama tidak lagi menggandakan pilihan Bidang dan Area (S13); pemuat data kustom yang tidak pernah dipanggil dan CUSTOM_ITEMS_BY_AREA dibuang (R74); tanda Ruangan yang tidak pernah terlihat dibuang (R75); pengisi Kategori satu fungsi (R76); catatan usang (R77). 80 potret identik (1 beda derau blur pada potret 13). |
| 2026-12-09 | Audit Tahap 11 (baris 7.808 sampai 8.807): kotak SPMU kini bertanda wajib untuk kategori PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT dan penyimpan draf memakai kode tampilan SPMU utama (S14); daftar kategori penggantian satu sumber di kategori-spmu.js (R79); keadaan SPMU satu nama (R84); kode dan gaya mati dibuang, laporan-input.css 955 menjadi 872 baris (R80 sampai R82); pemeriksaan audit 38 px memeriksa aturan sebenarnya (R83). 80 potret identik dan gaya SPMU terlihat sama di 5 keadaan. |
| 2026-12-09 | Audit Tahap 12 (baris 8.799 sampai 9.798): kotak putih di belakang tombol Status pada form Edit dihapus (R85); aturan gaya kembar dibuang, laporan-input.css 872 menjadi 818 baris (R86); kode mati dan berulang di laporan-input.js dibuang, 1.014 menjadi 908 baris (R87); catatan usang (R88). Peta sisa audit sampai Tahap 26 dan penutupnya dicatat di register. 80 potret identik. |
| 2026-12-09 | Audit Tahap 13 (baris 9.721 sampai 10.720): draf laporan baru tidak lagi terhapus setelah menyimpan Edit (S15); unduh Excel tidak lagi menampilkan 517 laporan UNIT sebagai Spare Part dan memuat dua sisi SPMU (S16); draf memakai fungsi tampilan Form Input (R89); satu daftar kolom dan keadaan form di laporan-input.js (R90); gaya kotak draf dan riwayat ke CSS (R91); kode mati (R92). |
| 2026-12-09 | Audit Tahap 14 (baris 10.721 sampai 11.736): satu pemuat data Laporan di laporan-list.js, laporan-fast-v2.js dihapus (R93); penanda muat memakai keadaan navigasi yang sama (R94); gaya penanda muat, Excel, dan kolom Keterangan ke laporan.css (R95); kode mati tombol Excel per laporan dan simpanan laporan (R96). 80 potret identik, 160 pasangan gaya sama. |
| 2026-12-09 | Audit Tahap 15 (baris 11.382 sampai 12.348): baris dan kartu laporan tidak lagi tampak bisa diklik (R97); siklus data Laporan satu fungsi milik laporan-subtab.js (R98); warna kartu Selesai/Belum satu aturan di style.css, gaya pengingat ke laporan.css (R99); pengingat tidak lagi menumpuk teks gaya tiap login (R100); kode mati (R101). 80 potret identik, 220 pasangan gaya sama kecuali kursor R97. |
| 2026-12-09 | Audit Tahap 16 (baris 12.307 sampai 13.306): layar blokir di komputer kembali benar, tombol Reset dan jendela kode reset (S17); Kategori di Manajemen Master Data hanya bisa dilihat (R102); gaya Info Sistem ke sistem-info.css (R103); gaya disiplin dan data master ke CSS (R104); lencana Croscek 0 tersembunyi (R105); static-data.js 806 baris dihapus (R106); R107. 80 potret identik. |
| 2026-12-09 | Audit Tahap 17 (baris 12.767 sampai 13.740): inisial avatar Monitoring Petugas 2 huruf (R108); perubahan status akun langsung tampil saat penyegaran (R109); gaya kartu, lencana, panel saran item ke CSS (R110); kode mati dan ganda (R111). 80 potret: 75 sama, 4 berubah karena R108, 1 derau blur. |
| 2026-12-09 | Audit Tahap 18 (baris 13.837 sampai 14.748, skrip GitHub): gerbang versi memeriksa script, CSS, dan halaman serta semua commit dalam satu kiriman (S18); semua halaman diberi penanda versi; pemantau produksi memeriksa fungsi login (R112); 2 peringatan palsu audit dibuang (R113). |
| 2026-12-09 | Audit Tahap 19 (baris 14.777 sampai 15.776, alur kerja GitHub dan tes bagian awal): pemasangan Supabase membandingkan dengan commit yang terpasang di produksi (S19); potret skema diperbarui dari produksi (R114); alur kerja lama tanpa file dinonaktifkan; tes Excel diperbaiki (R117 sampai R119). |
| 2026-12-09 | Pemasang otomatis Cloudflare (Workers Builds) dimatikan atas persetujuan KA (R121): kode kini hanya dipasang oleh GitHub setelah audit lolos. Pemicu tidak dihapus; cabangnya diganti ke pemasangan-hanya-lewat-github-audit dan bisa dikembalikan ke main. |
| 2026-12-09 | Audit Tahap 20 (file tes baris 344 sampai 1.343): tes dirapikan, 1 pemeriksaan kosong dibuang, 1 jeda tetap diganti penantian hasil nyata (R122 sampai R125). |
| 2026-12-09 | Audit Tahap 21 (sisa tes, register, pengaturan uji): REGRESSION_MATRIX disusun ulang (54 uji terdaftar), LOCK_REGISTER dibetulkan (3 file terhapus, 45 rujukan uji kosong), BASELINE dirapikan, dan gerbang audit kini memeriksa kecocokan register dengan file uji (R126 sampai R129). |
| 2026-12-09 | Audit Tahap 22 (12 migrasi pertama): riwayat migrasi produksi sama persis dengan GitHub (90 dari 90); pemasangan berhenti bila database diubah di luar GitHub (R130); tabel migration_errors kosong masuk daftar pembersihan penutup (R131). |
| 2026-12-09 | Audit Tahap 23 (39 migrasi 23-09 sampai 16-10): pengaman fungsi antrean item disamakan dengan fungsi lain (R132, migrasi 20261209130000); objek yang dibuat di luar migrasi dicatat (R133). |
| 2026-12-09 | Audit Tahap 24 (27 migrasi 31-10 sampai 04-11): seluruh 33 fungsi produksi dicek pemanggilnya; 2 fungsi sisa aturan blokir lama dibuang (R134, migrasi 20261209140000); fungsi pemulihan KA dan pembatas percobaan diperiksa, bersih. |
| 2026-12-09 | Audit Tahap 25 (16 migrasi Form Blok 05-12 sampai 08-12): aturan sesuai keputusan KA; hak panggil 12 fungsi pemicu dan format ditutup dari luar (R135, migrasi 20261209150000). |
| 2026-12-09 | Audit Tahap 26 (login lewat server dan ipsrs-login): bersih; pemeriksaan login di pemantau produksi diperbaiki karena memicu laporan gangguan palsu, dan kini juga membuktikan pembatas asal halaman aktif (R136). |
| 2026-12-09 | Pembatas asal halaman kelima fungsi LHI ternyata tidak pernah aktif karena secret kosong; kini bawaannya alamat aplikasi resmi di kode dan dijaga gerbang audit (R137). |
| 2026-12-09 | Login lewat server (R43): tahap 1 commit c81aca4 memasang tabel staff_login_alias (41 nama panggilan), pembatas percobaan lhi_login_attempts, fungsi resolve_login_email, dan fungsi server ipsrs-login; tahap 2 memindah tampilan ke ipsrs-login dan menghapus daftar nama dari auth.js. Sekaligus memperbaiki S11: login tidak lagi gagal bila halaman yang dimuat belakangan belum siap. 64 nama lama menunjuk akun yang sama; potret layar 64 identik. |
| 2026-12-09 | Penghapusan 146 cabang lama dijalankan KA IPSRS lewat tombol sekali pakai di GitHub (hasil: dihapus 146, dilewati 0, gagal 0). Cabang tersisa: main dan sync/production-schema. Tombol dan daftarnya dihapus lagi dari repository. |
| 2026-12-10 | Audit yang dibatalkan tidak lagi dilaporkan sebagai pemasangan gagal (R138). Laporan gagal no. 93 dan 94 ditutup atas persetujuan KA. |
| 2026-12-10 | Tes otomatis tidak lagi memanggil server produksi (R139); semua 55 tes memakai jawaban tiruan status blokir sebagai bawaan. |
| 2026-12-10 | Penutup audit langkah 1: 4 aksi server lama dibuang, kategori dikunci di server, pemeriksa kategori penggantian server sama dengan tampilan, cek tipe semua fungsi server masuk gerbang audit (P1 sampai P4). |
| 2026-12-10 | Penutup audit P5 atas persetujuan KA: fungsi server lama ipsrs-bulk-provision-once, ipsrs-auth-bridge, dan ipsrs-link-account (nonaktif sejak 08-12) dihapus dari GitHub dan Supabase; tabel kosong migration_errors dihapus (migrasi 20261210050000). Isi fungsi tetap ada di riwayat GitHub. |
| 2026-12-10 | Cek ulang Tahap 1 sampai 26 atas permintaan KA: 32 butir lama yang masih terbuka ditinjau dan diselesaikan (kecuali R13 menunggu KA), 4 temuan baru C1 sampai C4. Antara lain: keluar sebelum modul Laporan dimuat, edit bersamaan saling menimpa, bulan bawaan jam London, jumlah bukan angka hilang diam-diam, pesan galat database mentah, Info Sistem ditulis mati, pustaka CDN tanpa SRI, gaya tempel Dashboard. |
| 2026-12-10 | R13 atas keputusan KA: kode Reset tetap 6 digit dan angka lama; penyimpanannya diperkuat (PBKDF2-SHA256 600.000 putaran, garam acak). Kartu Kode Reset di Hak Akses untuk memperkuat sekali; bentuk lama otomatis diperkuat saat dipakai. |
| 2026-12-10 | Penutup audit: B8 arsip 37 tabel cadangan (4.952 baris, 0 gagal) ke bucket privat lalu dihapus lewat migrasi 20261210060000; R13 kode Reset sudah diperkuat KA (audit no. 8477); B10 ruleset Lindungi main dipasang KA (id 29167899); X1 satu fungsi pengaman teks dan tombol izin Hak Akses memakai data-atribut; X4 gaya 3 modul terakhir pindah ke CSS. Uji 59 dari 59 lolos; 79 dari 80 tangkapan layar sama. |
| 2026-12-10 | Batas antar modul (visi KA IPSRS): modul yang gagal dimuat atau error dilewati tanpa menjatuhkan aplikasi (`core/loader.js`, `core/hooks.js`, 2 uji baru); data bersama satu pemilik (`bukaLaporan`, `kosongkanPilihanPetugas`); aturan bilah atas, splash login, dan urutan sub-tab dipindah ke satu file pemilik; 6 gerbang audit baru (Bagian 6.2); kerangka modul baru `docs/contoh-modul`. Commit 84eda99, c47d529, 085589a, cb3d2f4. Uji 61 dari 61 lolos; 80 dari 80 tangkapan layar sama. Gerbang kontrak langsung menemukan 8 isi Bagian 6.1 dan 7 yang usang, kini diperbaiki. |
| 2026-12-10 | MASTER_PROJECT versi 6.0: isi disamakan dengan kondisi sesudah audit (fungsi server, aksi, kamus data, peta repository, aturan kerja, pengujian, operasional, log keputusan); riwayat diurutkan menurut tanggal. |
| 2026-12-10 | B3 ditunda karena berbayar (paket Pro Supabase; proyek LHI paket Free). Pengganti gratis: server menolak password baru yang umum, berpola, atau memuat nama/ID login (lib/kata-sandi.ts). |
| 2026-12-10 | Modul baru Jejak Audit khusus KA IPSRS (keputusan KA): layar di menu logo, Manajemen; aksi server `actions/jejak-audit.ts`; tampilan database `audit_log_jenis` (migrasi `20261210070000`, hanya dibaca server). Modul dibuat dari kerangka resmi tanpa mengubah modul lain. Sekalian: aksi baru cukup dipanggil dengan data satu objek sehingga modul baru tidak perlu mengubah `core/app-core.js`; pemuat pustaka Excel menjadi fungsi inti bersama `muatPustakaExcel` (dipakai Laporan dan Jejak Audit). |
| 2026-12-10 | Kategori resmi 12 (keputusan KA IPSRS): nama kategori lama daftar 8 dihapus dari tampilan (`kategori-modal.js`, `kategori-spmu.js`, `laporan-list.js`, gaya judul jadwal di `kategori.css`), server (`lib/kategori.ts`, `lib/laporan-data.ts`, `actions/dashboard.ts`), dan pemicu database (migrasi `20261210080000`, kini hanya menerima 12 nama). Pertanyaan lanjutan "dengan penggantian" untuk PEMELIHARAAN dan PERBAIKAN dipertahankan sebagai tanda `DenganPenggantian`, sehingga aturan wajib isi SPMU tetap berjalan. Jendela PEMELIHARAAN kini satu kotak (dua kotak sesuai jadwal dan di luar jadwal tersimpan sama sebagai PEMELIHARAAN). 0 laporan aktif di luar 12 kategori. Uji 62 dari 62 lolos; 76 dari 80 tangkapan layar sama, 4 berbeda hanya jendela PEMELIHARAAN. |

| 2026-12-10 | Cek ulang menyeluruh (permintaan KA IPSRS): 47 gaya tertulis di HTML/script dipindah ke file CSS pemiliknya (932 elemen, 0 beda gaya); 3 aturan CSS dan 2 fungsi global tak terpakai dibuang; tanggal hari ini, format waktu WIB, dan pemeriksaan KA disatukan di inti (12 salinan); LOCK_REGISTER disusun ulang 23 modul (27 file tanpa pemilik, 6 modul hilang). Posisi modul: saringan Laporan dan Monitoring, pilihan petugas Dashboard, dan penanda kartu Dashboard pindah ke modul pemiliknya; 2 bug ikut terbetulkan ("Semua area" hilang dan pilihan kartu Dashboard terhapus setelah data master dimuat); 21 panggilan inti ke modul memakai pemanggil aman. Pagar baru: Module ownership, Core-to-module call; pagar data bersama diperketat. 65 uji lolos, 80 potret layar identik. Server kini benar-benar menolak sumber/status SPMU di luar 4 nilai resmi (pemeriksanya dulu tidak pernah dipanggil). Rincian di register C1 sampai C10. Commit `4056fe1`, `c0d2aaf` |
| 2026-12-10 | Keterangan "Masih dalam jatah libur" di kartu Monitoring Petugas dihapus atas permintaan KA IPSRS (membingungkan); kartu tetap menampilkan Total 0 LHI tanpa warna peringatan. Atas permintaan yang sama, semua teks jatah libur dihapus dari tampilan: kalimat di Monitoring Harian dan Dashboard, label status kartu Monitoring Harian (kini Belum Isi abu-abu), pilihan saringan "Jatah libur" (saringan Belum isi kini mencakupnya), catatan Rekap, dan keterangan kalender detail petugas. Hitungan tetap 2 hari libur per minggu (Senin sampai Minggu) di server |
| 2026-12-10 | Siklus hidup modul baru ditetapkan KA IPSRS (Bagian 6.4): Uji KA (sementara, terlihat di Hak Akses), Bertahap, Semua dengan pemantauan 1 bulan, lalu Tetap (masuk aplikasi utama dan hilang dari daftar uji). Modul pertama yang direncanakan: Cek List Utilitas |
| 2026-12-10 | Saklar modul uji coba dibangun (pilihan A KA IPSRS): modul `modul-uji`, tabel `modul_uji` dan `modul_uji_error` (migrasi `20261210090000`), 4 aksi server, kartu Modul Uji Coba di panel Hak Akses, peristiwa `hakakses:dirender` dan `modulUji:berubah`, penjaga server `jagaModulUji()`; kedua tabel ikut cadangan data |
| 2026-12-11 | Modul uji coba pertama Cek List Utilitas (permintaan KA IPSRS): setelah tanggal dan jam ada pilihan kiri OK Cek List (Form Input biru; Kategori PEMERIKSAAN / INSPEKSI, Area Kerja LVMDP, Item LVMDP otomatis dan dikunci) dan kanan OK LHI (form biasa). Tahap Uji KA, hanya akun KA IPSRS. Peristiwa baru `forminput:direset` dari Form Input |
| 2026-12-11 | Cek List Utilitas diubah sesuai penjelasan KA IPSRS: Form Input tetap tampil biasa; dua tombol pilihan (kiri OK Cek List, kanan OK LHI) dipindah ke jendela Tanggal & Jam menggantikan tombol OK pada langkah jam |
| 2026-12-11 | Isian otomatis mode Cek List diganti ke Area Kerja dan Item yang sudah ada di data master (Cek List Utilitas; Cek List LVMDP + Gardu PLN + Chiller), keputusan KA IPSRS, menggantikan area baru LVMDP |
| 2026-12-11 | Tombol jendela jam mode Cek List diganti label dan warnanya (permintaan KA IPSRS): OK [Cek List] teks dan garis biru, OK [LHI] teks dan garis hijau, Batal garis kuning; tanpa warna latar tombol |
| 2026-12-11 | Tombol Kembali ke LHI ditambahkan di kanan judul Input Laporan selama mode Cek List (permintaan KA IPSRS) |
| 2026-12-11 | Kotak keterangan Mode Cek List Utilitas dihapus (permintaan KA IPSRS); penanda mode cukup latar biru dan tombol Kembali ke LHI |
| 2026-12-11 | Jendela jam mode Cek List di layar lebar: tombol satu baris (Batal, OK [Cek List], OK [LHI]) dan jendela dibatasi setinggi layar dengan daftar jam/menit dapat digulir, sehingga Batal langsung terlihat (permintaan KA IPSRS) |
| 2026-12-11 | Tombol tutup (×) jendela Pilih Tanggal / Pilih Pukul dan jendela Spare Part / Material / Unit dibuat merah, seragam dengan 4 tombol tutup lain (permintaan KA IPSRS) |
| 2026-12-12 | Penjaga ronde Cek List lapis 1 sampai 3 (keputusan KA IPSRS): area ronde hanya lewat form Cek List, saran pindah sebelum ronde disimpan lewat form LHI, minimal 1 cek list per shift (pagi 07:00-14:00, siang 13:30-20:30, malam 20:00-07:30; jam koordinasi masuk shift yang masuk) dengan peringatan 60 menit sebelum batas shift. Aksi server baru `apiCekListShift` |
| 2026-12-12 | Peringatan cek list per shift diubah (keputusan KA IPSRS): muncul saat login bila shift berjalan belum ada cek list apa pun di area Cek List Utilitas, dan tetap tampil di Form Input sepanjang shift (bukan lagi hanya 60 menit sebelum batas shift) |
| 2026-12-12 | Judul halaman berganti menjadi "Input Cek List" selama mode Cek List, kembali "Input Laporan" saat kembali ke LHI (permintaan KA IPSRS) |
| 2026-12-12 | Isian cek list di mode Cek List (permintaan KA IPSRS): kolom Pelapor / No LK diganti kolom Cek List Utilitas berisi jendela daftar cek list; LVMDP dan Chiller aktif dengan angka pokok wajib, Gardu PLN, Meteran Air, Oksigen Central belum aktif; ringkasan mengisi Tindakan |
| 2026-12-12 | Ruang, Masalah / Kegiatan, dan Tindakan di form Cek List terisi otomatis sesuai cek list yang dicentang lalu dikunci (permintaan KA IPSRS); Ruang: LVMDP Ruang Panel LVMDP, Chiller Area Chiller |
| 2026-12-12 | Satuan Tekanan Pompa Chiller diganti bar (keputusan KA IPSRS); Discharge dan Suction tetap psi |
| 2026-12-12 | Grafik Cek List dan unduhan Excel cek list (keputusan KA IPSRS, poin 1 sampai 5): sub-tab Grafik Cek List di Laporan, batas maksimal dari KA IPSRS, aksi server `apiCekListData` membaca angka dari Tindakan berformat baku |
| 2026-12-12 | Cek ulang modul Cek List (permintaan KA IPSRS): ditemukan dan dibetulkan salah baca angka bertitik (1.100 terbaca 1,1); kini koma untuk desimal, titik hanya pemisah ribuan, titik desimal ditolak. Uji alur nyata simpan cek list dengan fungsi simpan asli ditambahkan |
| 2026-12-12 | Edit laporan cek list dibuka sebagai form Cek List dengan angka lama dan tombol Kembali ke LHI (persetujuan KA IPSRS); peristiwa baru `forminput:terisi` dari Form Input |
| 2026-12-12 | Perbaikan temuan KA IPSRS (Grafik Cek List tidak tampil): aturan `#subtab-daftar{display:block !important}` (sejak 09-12-2026) membuat panel Daftar Laporan selalu tampil walau sub-tab lain dibuka, sehingga isi Grafik Cek List, Monitoring Harian dan Rekap Bulanan tertimpa daftar laporan di bawahnya; kini `#subtab-daftar.hidden` disembunyikan. Sub-tab Grafik Cek List dipindah ke paling kanan (order 5). Uji Grafik Cek List ditambah pengecekan panel lain tersembunyi dan urutan tab |
| 2026-12-12 | Audit komprehensif kode modul uji dan Cek List (21 file, 1.397 baris, permintaan KA IPSRS sebelum dibuka untuk petugas shift). Dibetulkan: (1) sesudah keluar, saklar modul uji tidak lagi berlaku tanpa sesi (dulu pengatur waktu 5 menit memanggil server tanpa sesi dan menimpa layar login); (2) `apiCekListData` kini mengikuti hak lihat laporan: nama petugas, status, dan keterangan laporan yang tidak boleh dilihat ditampilkan "Petugas lain" dan kosong; (3) daftar shift terlewat dari `apiCekListShift` hanya dikirim ke KA IPSRS; (4) jendela peringatan login dikunci per petugas sehingga perangkat bergantian tetap memunculkan peringatan; (5) keadaan form Cek List dibuang saat akun berganti; (6) Unduh Excel memuat ulang bila tanggal saringan diubah; (7) tanggal tidak nyata ditolak tanpa error server; (8) tombol Esc menutup jendela modul. Uji ditambah |
| 2026-12-12 | Modul uji Cek List Utilitas dibuka untuk seluruh petugas shift aktif (permintaan KA IPSRS): tahap Uji KA ke Bertahap, petugas terpilih semua akun PETUGAS_SHIFT aktif (8 akun), migrasi `20261212090000`; petugas shift baru ditambahkan lewat tombol Ubah petugas di kartu Modul Uji Coba |
| 2026-12-12 | Pengingat sesudah login tampil bergantian, tidak bertumpuk (permintaan KA IPSRS, dulu tampil bersamaan dan berkedip): jalur resmi baru `IPSRS.hooks.antreJendela(id, urutan, tampilkan, modul)` di `core/hooks.js`; urutan Disiplin LHI (10), Cek List per shift (20), Laporan lama (30), Cadangan data (40); jendela berikutnya tampil 0,35 detik sesudah jendela sebelumnya ditutup, jendela pertama menunggu 0,8 detik agar pengingat yang menyusul ikut diurutkan. Uji baru antrean jendela |
| 2026-12-12 | Angka Belum isi LHI hari ini disamakan di 3 tempat (temuan KA IPSRS: tampil 3 padahal 21 petugas dan 4 sudah isi): kartu Monitoring Petugas, Dashboard, dan Monitoring Harian kini menghitung semua petugas aktif yang belum ada LHI hari ini (termasuk yang jatah libur mingguannya belum habis). Aturan B2 tetap: persen kepatuhan dan hitungan blokir tidak diturunkan oleh hari dalam jatah libur 2 hari per minggu. Uji baru Monitoring Petugas |
| 2026-12-12 | Audit ulang menyeluruh Tahap 1 sampai 3 (inti, login dan Form Blok, Form Input; permintaan KA IPSRS). Bug nyata dibetulkan: (1) tombol Simpan ditekan dua kali saat sinyal lambat membuat 2 laporan kembar, kini simpan ganda ditahan; (2) "Periksa Kembali" di layar blokir sesudah blokir dibuka menampilkan layar kosong, kini form login dipulihkan; (3) draf Cek List yang dipulihkan kembali sebagai form LHI putih yang bisa diubah, kini kembali menjadi form Cek List; (4) Tanggal Form Input terisi diam-diam saat membuka Laporan; (5) pilihan bulan dan kalender memakai jam perangkat, kini WIB. Dirapikan: salinan pengosongan form di navigation.js, pemeriksaan isian ganda saat login, fungsi dan variabel tidak terpakai (getApiUrl, PAGE_TITLES, handleSparePartUnitKindChange), rujukan ke elemen yang tidak ada (saveSuccessModalSub, masterDataManagementBg), pengurut master data yang ditulis dua kali, komentar usang. 4 uji baru |
| 2026-12-12 | Audit ulang menyeluruh Tahap 4 sampai 7 (Laporan, Dashboard dan Monitoring Petugas, Hak Akses, Kategori, Master Data, Sistem Info, Cadangan, Jejak Audit, pengingat, gaya). Dibetulkan: (1) jendela Kategori yang dibuka berkali-kali menggandakan pemasang klik sehingga satu pilihan dijalankan berkali-kali (uji: 12 kali untuk 3 klik), kini sekali; (2) kartu bulan Laporan hanya tahun berjalan sehingga mulai Januari 2027 bulan tahun lalu tidak bisa dipilih; (3) form tambah/ubah Manajemen Master Data hilang ditimpa daftar saat kembali ke aplikasi; (4) perubahan Manajemen Master Data baru terlihat di Form Input sesudah dimuat ulang; (5) Grafik Cek List memunculkan sekejap penanda "Memuat Laporan Saya"; (6) tanggal pengingat laporan lama, nama file Excel, dan tenggat kelonggaran memakai jam perangkat, kini WIB. Dirapikan: panggilan pembersih simpanan yang tidak membersihkan apa pun (dashboard.js), fungsi tidak terpakai syncAdminStaffFromReports_, pembungkus API kembar di Hak Akses, perhitungan WIB ganda di unduhan Excel, aturan gaya #msgEdit tanpa elemen; 8 nama tindakan Jejak Audit ditambahkan. 1 uji baru |
| 2026-12-12 | Audit ulang menyeluruh Tahap 8 (server 35 file 2.109 baris, database, penasihat Supabase). Dibetulkan: (1) server kini memeriksa kolom wajib yang sama dengan Form Input (Jam, Ruangan, Tindakan, Status, Kategori, Area Kerja), tanggal harus nyata dan tidak melewati hari ini WIB, jam harus sah; kalender Form Input menonaktifkan tanggal setelah hari ini; (2) penahan laporan kembar di server (kiriman sama persis dari petugas yang sama dalam 30 detik tidak dibuat dua kali); (3) tambah item di Sub Area selalu ditolak karena server hanya mencari Area; (4) pencocokan nama master data tidak lagi menganggap % dan _ sebagai pola; (5) tabel nama login staff_login_alias (41 baris) dulu tidak ikut cadangan, kini ikut; (6) indeks kunci asing staff_login_alias.staff_id (migrasi 20261212100000). Dirapikan: kode mati (error=null, editPermissionCache, pembaruan aktivitas pada aksi tidak dikenal, penanda build usang). Temuan data untuk keputusan KA IPSRS: 1 laporan bertanggal masa depan (13-12-2026, isi "libur") dan 6 laporan lama September 2026 tanpa jam atau tindakan |
| 2026-12-12 | Audit ulang menyeluruh Tahap 9 sampai 11 (seluruh 18 file gaya tampilan, 2.809 baris). Dibetulkan: (1) 8 aturan di Form Input memakai warna --text-muted yang tidak pernah didefinisikan, sehingga tulisan abu-abu (Pilih tanggal, Belum diisi, ikon tambah, judul minggu dan label Jam kalender) tampil hitam; kini memakai --muted; (2) aturan ganda dijadikan satu: .topbar-user dan blok layar 700px di shell.css, ukuran judul halaman di style.css, pilihan kedua jendela Kategori, .sub-tabs dan grid-column tak terpakai di laporan.css, tombol Kembali ke LHI dan tombol Batal jendela jam di cek-list-utilitas.css; (3) catatan Belum selesai di Monitoring Petugas kini berawalan #page-online seperti aturan lain. Pemeriksaan warna: tidak ada lagi variabel warna tanpa definisi. Perbandingan 80 tangkapan layar: beda hanya pada warna abu-abu Form Input yang memang dibetulkan. Uji lokal 79 dari 79 lulus. |
| 2026-12-12 | Audit ulang menyeluruh Tahap 12 (halaman tampilan: index.html dan 5 file pages, 867 baris). Dibetulkan: (1) tanda wajib isi (*) pada judul Tanggal & Jam tidak pernah tampil karena kode mencari judul untuk kolom tersembunyi Tanggal; kini dipasang pada #TanggalWaktuLabel; (2) Ganti Password ditekan dua kali dulu mengirim dua permintaan, yang kedua gagal "Password lama salah" walau penggantian berhasil; kini tombol dikunci selama menyimpan; (3) Tambah Area Kerja dan Tambah Item diberi penahan klik ganda yang sama; (4) halaman diberi bahasa Indonesia (lang=id), kolom password jendela Ganti Password diberi autocomplete agar pengelola password peramban mengenalinya; (5) 13 judul saringan Dashboard dan Laporan diberi tautan for ke kolomnya (klik judul memfokuskan kolom); (6) komentar usang (Shift, existing tidak diubah, GAS) dibetulkan dan komentar jendela berhasil disimpan dipindah ke tempatnya. Uji baru gagal di kode lama dan lulus di kode baru. Uji lokal 80 dari 80 lulus. |
| 2026-12-12 | Audit ulang menyeluruh Tahap 13 dan 14 (4 fungsi server tambahan 547 baris; 6 skrip GitHub 1.315 baris). Tahap 13 tanpa perubahan kode; dicatat bahwa lhi-recovery-exchange dan lhi-recovery-action tidak pernah dipakai (11 challenge diterbitkan, 0 sesi pemulihan), menunggu keputusan KA untuk dihapus. Tahap 14 dibetulkan: (1) pemeriksa rahasia di gerbang audit kini juga memeriksa file .ts, .mjs, .toml, dan .sh (dulu tidak, sehingga kunci rahasia di fungsi server atau skrip tidak terdeteksi); (2) izin [UNLOCK ...] dibaca dari semua commit dalam satu kiriman, bukan hanya commit terakhir; (3) gerbang baru: aturan gaya dengan selektor yang persis sama tidak boleh ditulis dua kali dalam satu file; 3 sisa kembaran yang belum tergabung di Tahap 9 sampai 11 (#loginScreen di auth.css, .orr-box dan .orr-table-wrap pengingat laporan lama) digabung tanpa mengubah tampilan (gaya terhitung sama persis); (4) komentar usang di skrip migrasi dan ekspor skema dibetulkan. Kedua gerbang baru dibuktikan menangkap contoh pelanggaran. Uji lokal 80 dari 80 lulus. |
| 2026-12-12 | Audit ulang menyeluruh Tahap 15 (6 alur kerja GitHub, 751 baris). Dibetulkan: (1) pemeriksaan header CORS setelah pemasangan masih memakai alamat lama laporan-harian-ipsrs.pages.dev, kini alamat aplikasi resmi; (2) ekspor skema produksi dikirim ke branch di repo publik, kini dihentikan sebelum dikirim bila hasilnya memuat pola kunci rahasia (jadwal pg_cron saat ini aman: satu jadwal tanpa kunci). Dicatat tanpa diubah: ipsrs-api menerima semua asal karena dilindungi token login; grup antrean pemasangan per commit dipertahankan karena antrean tunggal bisa membuat commit terbaru tidak terpasang. |
| 2026-12-12 | Audit ulang menyeluruh Tahap 16 sampai 18 (file uji browser 2.440 baris, 80 uji, dan playwright.config.mjs). Dibetulkan: (1) uji Logout tanpa Ingat Saya memakai id kotak centang rememberMe yang tidak ada, sehingga kotak Ingat Saya tidak pernah benar-benar dimatikan dalam uji; kini memakai id asli loginRemember; (2) 51 pemanggilan ulang tiruan status blokir di dalam uji dihapus karena sudah dipasang sekali untuk semua uji (test.beforeEach). Dicatat tanpa diubah: 17 jeda tetap (waitForTimeout) seluruhnya dipakai untuk membuktikan sesuatu tidak terjadi dalam rentang waktu (tidak bergeser, tidak muncul dua kali) atau menunggu animasi gulir, bukan pengganti menunggu hasil. Uji lokal 80 dari 80 lulus. |
| 2026-12-12 | Audit ulang menyeluruh Tahap 19 (LOCK_REGISTER.yaml 594 baris, REGRESSION_MATRIX.yaml 337 baris). Dibetulkan: (1) 17 uji di REGRESSION_MATRIX tidak dirujuk modul mana pun di LOCK_REGISTER (antara lain antrean pengingat, Belum isi LHI hari ini, semua uji Cek List Utilitas dan Modul Uji); kini dirujuk modul pemiliknya; (2) uji jejak-audit-screen salah tercatat di modul CEK_LIST_UTILITAS, kini di JEJAK_AUDIT; (3) 5 uji yang saya tambahkan hari ini salah kelompok (semua di MONITORING), kini di kelompok pemiliknya: REPORT, AUTH, KAT, LHI_FORM_BLOK, CEK_LIST_UTILITAS; (4) status CEK_LIST_UTILITAS diperbarui dari TRIAL_UJI_KA menjadi TRIAL_BERTAHAP sesuai keadaan sejak 12-12-2026; (5) gerbang audit baru: setiap uji wajib dirujuk modul LOCK_REGISTER yang sama dengan kelompoknya (dibuktikan menangkap uji tanpa rujukan). |
| 2026-12-12 | Audit ulang menyeluruh Tahap 20 (103 file migrasi, 4.769 baris, dibandingkan dengan database produksi; hanya membaca). Hasil: (1) isi ke-103 file sama dengan yang tercatat di produksi (sidik md5 per file); (2) tidak ada kode, sandi, kunci, atau data kontak pribadi di file migrasi; (3) tidak ada fungsi berhak penuh tanpa search_path, tidak ada tabel public tanpa RLS, tidak ada tabel atau skema cadangan tersisa; sidik kode Reset tetap tidak terbaca oleh siapa pun lewat aturan akses. Dibetulkan: fungsi pemicu private.protect_report_identity masih dapat dipanggil peran anon dan authenticated (migrasi 20261209150000 hanya menutup skema public), ditutup dengan migrasi 20261212110000 yang diuji dulu dalam blok yang dibatalkan; pemantau produksi diberi pemeriksaan baru: tidak ada fungsi skema public dan private yang dapat dipanggil tanpa login. |
| 2026-12-13 | Keputusan KA IPSRS atas dua temuan audit ulang. (1) Reset password petugas di server kini khusus KA IPSRS (dulu ADMINISTRASI juga diizinkan server walau tampilan khusus KA); sasaran disamakan dengan tampilan: bukan akun sendiri dan bukan akun KA IPSRS. Dibuktikan dengan uji server tiruan: Administrasi ditolak, KA ke petugas berhasil, KA ke akun sendiri ditolak, petugas tidak dikenal ditolak; hanya 1 password berubah. HAK_AKSES naik ke 2026.12.13.01. (2) Laporan RPT1796959532541-84D684 (Sulaiman, bertanggal 13-12-2026, diinput 11-12-2026) diarsipkan seperti tombol Hapus aplikasi lewat migrasi 20261213010000, tercatat DELETE_REPORT atas nama KA IPSRS; diuji dulu dalam blok yang dibatalkan, hitungan hari tanpa LHI Sulaiman tetap hari ke-2. |
| 2026-12-13 | Permintaan KA IPSRS: pengingat pertama sesudah login adalah Laporan Belum Selesai 25 hari. Urutan antrean jendela kini 10 Laporan lama, 20 Disiplin LHI, 30 Cek List per shift, 40 Cadangan data. Karena Laporan lama baru diketahui sesudah memeriksa ke server (mulai 0,9 detik sesudah login), dibuat jalur resmi baru IPSRS.hooks.tahanJendela dan lepasJendela di core/hooks.js: giliran Laporan lama ditahan sejak login sampai pemeriksaan selesai (paling lama 8 detik), sehingga pengingat lain tidak mendahului; bila tidak ada laporan lama atau pemeriksaan gagal, tahanan dilepas dan pengingat lain langsung tampil. 2 uji: antrean dengan tahanan, dan modul asli dengan jawaban server terlambat 2,5 detik (Laporan lama tetap pertama, Disiplin LHI sesudahnya). Versi CORE, LAPORAN, LHI_FORM_BLOK, CEK_LIST_UTILITAS naik ke 2026.12.13.01. Uji lokal 81 dari 81 lulus. |
| 2026-12-14 | Perubahan KA IPSRS langsung di GitHub (70 commit, 6 file): Monitoring LVMDP di Grafik Cek List menjadi satu kartu (angka maksimum hari ini, grafik suhu dan ampere tertinggi agregasi mingguan), rentang awal 90 hari, server membaca tabel baru lvmdp_pengukuran (15 catatan dari laporan lama, dibuat langsung di database 14-12-2026). |
| 2026-12-16 | Pemeriksaan dan perbaikan atas perubahan 14-12-2026 (persetujuan KA IPSRS): (1) satu pengukuran (laporan 12-12-2026, 750 A) terhitung dua kali karena ada di tabel lvmdp_pengukuran dan di laporan berangka baku; server kini memakai catatan tabel hanya untuk laporan aktif tanpa angka baku, sehingga juga laporan terhapus tidak ikut, catatan tabel diberi shift agar saringan Shift berlaku, dan hitungan laporan lama tanpa angka tidak lagi menyertakan yang sudah terbaca dari tabel; (2) ringkasan Arus Terendah dulu memakai nilai mingguan (650 A), kini angka pengukuran asli beserta tanggalnya (580 A, 14-12-2026); (3) label puncak arus dulu keluar dari gambar bila puncak di minggu terakhir (ujung 734 dari lebar 680), kini rata kiri/kanan sesuai letak; (4) tulisan grafik di HP dulu mengecil sekitar 0,4 kali (14 px tampil sekitar 6 px), kini lebar gambar mengikuti lebar layar sehingga ukuran tulisan sama dengan di layar, juga untuk grafik Chiller, dan digambar ulang saat ukuran layar berubah; (5) garis batas 1.200 A kembali tampil di grafik arus beserta hitungan melewati batas; (6) tanggal bawah grafik suhu memakai tanggal pengukuran asli; angka sumbu dibulatkan; (7) keterangan ganda di info, kartu angka tanpa pengukuran hari ini, dan warna keterangan agregasi dirapikan. Tabel lvmdp_pengukuran dicatat lewat migrasi 20261216010000 (tidak mengubah apa pun di produksi, diuji dalam blok yang dibatalkan) dan ditambahkan ke cadangan. Celah pengingat login 13-12-2026 ditutup: giliran Laporan Belum Selesai kini ditahan sejak tombol Masuk ditekan (perluasan resmi performLogin), sehingga pengingat yang masuk antrean selama login tidak mendahului. 2 uji baru gagal di kode lama dan lulus di kode baru. Versi CORE, LAPORAN, CEK_LIST_UTILITAS, CADANGAN naik ke 2026.12.16.01. Uji lokal 83 dari 83 lulus. |
| 2026-12-16 | Keputusan KA IPSRS: tampilan Card Daftar Laporan (dipakai di HP) diberi tombol Edit seperti tampilan Tabel, hanya pada laporan yang boleh diedit (CanEdit dari server: pemilik, KA IPSRS, atau izin edit); tombol membuka form edit yang sama (laporan cek list berformat baku terbuka sebagai form Edit Cek List biru). Kartu di Dashboard tidak berubah. Uji baru gagal di kode lama dan lulus di kode baru. LAPORAN naik ke 2026.12.16.02. Uji lokal 84 dari 84 lulus. |
| 2026-12-16 | Permintaan KA IPSRS: form edit diberi tombol Batal (putih bergaris abu-abu, di antara Simpan Perubahan dan Hapus Laporan), tampil sejak form edit dibuka. Batal keluar dari edit tanpa mengirim apa pun ke server, mengosongkan form (form Edit Cek List biru ikut lepas), lalu kembali ke Daftar Laporan seperti sesudah Simpan Perubahan; tidak dijalankan saat penyimpanan sedang berjalan. Laporan yang hanya boleh dilihat memakai tulisan Kembali. Uji baru gagal di kode lama dan lulus di kode baru. Uji lokal 85 dari 85 lulus. |
| 2026-12-16 | Keputusan KA IPSRS: (1) fungsi server lhi-recovery-exchange dan lhi-recovery-action dihapus karena tidak pernah dipakai (0 sesi pemulihan; jalur v2-nya selalu menolak). Folder, pengaturan config.toml, dan daftar file kunci dibuang; pemasangan di GitHub kini juga menghapus dari server fungsi yang foldernya dihapus dari repo (hanya bila pembanding diketahui; ipsrs-api dan ipsrs-login tidak boleh terhapus). Fungsi database pasangannya (consume_lhi_recovery_challenge, validate_lhi_recovery_session, open_lhi_global_grace_v2, tabel lhi_recovery_sessions) dibiarkan dulu. (2) Migrasi 20261216020000: KA IPSRS tidak memicu Mode Blok global hari ke-11, tidak tercantum di Peringatan keras hari ke-10 (masuk Peringatan LHI biasa setiap hari mulai hari ke-8), tidak masuk daftar kewajiban kelonggaran dan tidak dihitung pada evaluasi akhirnya, dan tidak tampil sebagai pemicu di Form Blok. Diuji di blok yang dibatalkan dengan KA dibuat hari ke-30: kode lama memicu blokir global (pemicu 1, AKTIF), kode baru tidak (pemicu 0, NONAKTIF, KA tercantum di Peringatan LHI); produksi tidak berubah sesudah uji. |
| 2026-12-16 | Laporan KA IPSRS: kolom Area Kerja di Form Input sudah hijau saat pertama dibuka padahal bertulisan "Pilih area kerja…". Penyebab: saat data master dimuat, pilihan kosong "Pilih area kerja…" ikut terhapus dari daftar Area Kerja; begitu pilihan lain ditambahkan (Tambah Area Kerja Baru milik KA, atau Cek List Utilitas dari modul uji untuk petugas shift) browser diam-diam memilih area pertama (M.E. ( Kelistrikan )). Akibatnya kolom hijau, daftar Item ikut tersaring ke area itu, dan laporan bisa tersimpan dengan area yang tidak pernah dipilih. Perbaikan di area-kategori-picker.js: pilihan kosong selalu dipasang paling atas saat data master dimuat. Bukan dipulihkan dari arsip rollback, karena celah ini sudah ada sejak pemecahan modul 06-12-2026 dan arsip akan membatalkan semua perbaikan sesudahnya. Uji baru gagal di kode lama (area terisi M.E. ( Kelistrikan )) dan lulus di kode baru. Uji lokal 86 dari 86 lulus. |
| 2026-12-19 | Keputusan KA IPSRS: Grafik Cek List (sub-tab di Laporan, termasuk Monitoring LVMDP dan unduhan Excel) dibuka untuk semua petugas yang login agar bisa memantau bersama dan memberi saran. Server: apiCekListData tidak lagi dijaga saklar modul uji; apiCekListShift (pengingat per shift) tetap dijaga. Frontend: cek-list-grafik.js menampilkan sub-tab bila ada sesi, dan menyembunyikannya sesudah keluar. Form Input Cek List tetap mengikuti saklar modul uji (8 petugas shift dan KA). Nama petugas, status, dan keterangan di grafik tetap mengikuti hak lihat laporan (petugas tanpa hak lihat melihat "Petugas lain"). Uji baru gagal di kode lama dan lulus di kode baru; uji server: staf di luar modul uji mendapat data grafik, pengingat shift tetap ditolak. |
| 2026-12-29 | Keputusan KA IPSRS: Pantiarso (KASIE-ME) boleh mengedit laporan semua tim kecuali laporan KA IPSRS. Izin Edit Khusus kini punya target "Semua tim (kecuali KA IPSRS)" (target_staff_id SEMUA_TIM) yang ikut mencakup petugas baru; laporan KA IPSRS tetap hanya dapat diedit KA IPSRS (canEditReport dan reportPolicyBatch di laporan-akses.ts). Server menolak memberi izin kepada akun KA IPSRS. Migrasi 20261229010000 memberi izin itu kepada Pantiarso atas nama KA IPSRS dan mencatat jejak audit SET_EDIT_PERMISSION; dapat dicabut dari panel Hak Akses. Temuan saat memeriksa: kolom is_active bertipe boolean, tetapi panel Hak Akses membandingkannya dengan teks AKTIF, sehingga izin aktif tampil NONAKTIF dengan tombol Aktifkan dan tidak dapat dicabut dari panel. Sudah diperbaiki. Uji baru gagal di kode lama dan lulus di kode baru; uji server: sebelum izin tidak bisa mengedit, sesudah izin bisa mengedit laporan petugas lain dan petugas baru tetapi tidak laporan KA IPSRS, sesudah dicabut kembali tidak bisa. |
| 2026-12-29 | Keputusan KA IPSRS: saklar "Administrasi — Izin Edit" (`ADMINISTRASI_EDIT`) digabung ke Izin Edit Khusus. Kartu saklarnya dihapus dari panel Hak Akses; server tidak lagi membaca `ADMINISTRASI_EDIT` dan menolak mengubahnya; Administrasi kini sama dengan petugas lain, hanya mengedit laporan orang lain bila diberi izin di `edit_permissions`. Agar tidak ada hak yang hilang, migrasi 20261229020000 memberi Izin Edit Khusus Semua tim kepada petugas ADMINISTRASI aktif (Riko Ferdyan) karena saklar lama sedang AKTIF, dicatat di jejak audit atas nama KA IPSRS. private.can_edit_report disamakan (cabang Administrasi dibuang, SEMUA_TIM dikenali; fungsi ini tidak dipakai kebijakan RLS mana pun). Catatan dokumen yang masih menyebut Administrasi dapat mereset password ikut dibetulkan (sejak 13-12-2026 hanya KA IPSRS). |
| 2026-12-29 | Permintaan KA IPSRS (tim dengan 4 anak buah): pilihan "Boleh mengedit laporan milik" di Izin Edit Khusus menjadi daftar centang, sehingga satu petugas dapat diberi izin untuk beberapa petugas sekaligus. Petugas yang diberi izin tidak tampil di daftarnya sendiri; mencentang Semua tim menonaktifkan pilihan per petugas; jumlah pilihan tampil di judul. Simpan Izin mengirim izin satu per satu ke server (apiSetEditPermission tidak berubah), sehingga setiap izin tercatat di jejak audit; bila ada yang gagal, namanya disebut dan yang lain tetap tersimpan; tombol tidak dapat ditekan dua kali selama menyimpan. |
Entri baru ditulis singkat: tanggal, permintaan KA IPSRS, modul, commit, dan bukti verifikasi.

---

## 25. Isu terbuka

1. Selesai 10-12-2026: fitur Form Blok tidak punya sisa pekerjaan; kode jendela peringatan lama sudah dibuang pada audit Tahap 0 (`README-FORM-BLOK-APLIKASI.md` Bagian 12).
2. Uji login per peran dan RLS dengan akun uji khusus belum tersedia.
3. Uji pemulihan penuh (restore database) belum pernah dilatih.
4. Kunjungan pertama di jaringan 4G lemah masih 3,60 detik (target 3 detik); aksi yang memerlukan login belum diukur karena belum ada akun uji.
5. Sejak 10-12-2026 setiap data bersama hanya diubah satu modul pemilik (dijaga audit). Sisanya: beberapa modul masih membaca langsung variabel bersama (contoh `CURRENT_SESSION`, `rawData`, daftar master data); ke depan sebaiknya disediakan lewat fungsi inti. Tidak mendesak.
6. Selesai 10-12-2026: branch `main` dilindungi aturan GitHub "Lindungi main" (tidak bisa dihapus atau ditimpa paksa); gerbang mutu tetap audit otomatis sebelum pemasangan.
7. Celah uji otomatis untuk F-09, F-10, dan F-11, serta uji dengan data server asli (Bagian 19.1); perlu akun uji.
8. Lingkungan staging belum ada.
9. Peringatan otomatis saat ini lewat pemberitahuan GitHub (email). Peringatan lewat WhatsApp belum ada.
10. Jadwal dan masa simpan cadangan bawaan Supabase belum dipastikan; latihan pemulihan dari file cadangan manual belum pernah dilakukan.
11. Selesai 10-12-2026: tabel cadangan lama sudah diarsipkan lalu dihapus (Bagian 8.3).
12. Pemusnahan data yang melewati masa simpan (Bagian 9.1) belum punya prosedur tertulis; baru diperlukan mulai 2027 untuk data 1 tahun.
13. Selesai 10-12-2026 (keputusan KA IPSRS: layar khusus KA): modul Jejak Audit di menu logo, Manajemen.
14. Selesai 10-12-2026: daftar resmi 12 kategori (Bagian 6, modul KAT); nama kategori lama dihapus dari kode dan database.
15. Pedoman warna (Bagian 11.1) belum dipenuhi kode lama: sekitar 560 kode warna ditulis langsung di file CSS dan 360 pemakaian variabel (10-12-2026). Gaya baru wajib memakai variabel; yang lama dirapikan bertahap tanpa mengubah tampilan.

---

## 26. Tata kelola dokumen

- **Pemilik:** KA IPSRS. **Pemelihara:** AI/engineer yang mengerjakan perubahan.

| Kegiatan | KA IPSRS | AI/engineer | Administrasi IPSRS |
|---|---|---|---|
| Menentukan kebutuhan dan prioritas | Memutuskan | Memberi masukan | Memberi masukan |
| Menulis kode, migrasi, dan dokumen | Menyetujui hasil | Mengerjakan | |
| Audit, uji, dan pemasangan | Menerima laporan | Mengerjakan dan membuktikan | |
| Tindakan yang tidak bisa dibatalkan | Menyetujui | Menyiapkan dan menjalankan setelah disetujui | |
| Memeriksa hasil di ponsel | Mengerjakan | | Membantu |
| Mengelola token dan rahasia | Mengerjakan | Tidak pernah melihat nilainya | |
- Dokumen ini diperbarui **dalam commit yang sama** dengan perubahan yang mengubah arsitektur, aturan, modul, fungsi server, database, atau keputusan.
- Tinjauan menyeluruh setiap 3 bulan, atau setelah perubahan besar.
- Jika dokumen ini bertentangan dengan dokumen lain, dokumen ini yang berlaku, kecuali aturan rinci fitur Form Blok yang berpedoman pada `README-FORM-BLOK-APLIKASI.md`.
- Isi dokumen harus sesuai keadaan nyata; status yang belum terbukti ditulis sebagai target atau isu terbuka.

---

## Lampiran A. Panduan singkat pengguna

**Semua petugas**
1. Buka alamat aplikasi di ponsel, lalu pasang sebagai aplikasi bila ditawarkan.
2. Login dengan akun masing-masing. Bila muncul peringatan LHI, baca lalu tutup.
3. Menu di bilah atas, dari kiri: Monitoring Petugas, Form Input, Laporan, Dashboard. Tombol merah di kanan untuk keluar; menu akun (ID petugas) untuk ganti password.
4. **Mengisi laporan:** buka Form Input, isi Tanggal, Item, dan Masalah/Kegiatan (wajib, bergaris merah) serta kolom lain, lalu tekan Simpan dan tunggu konfirmasi. Bila aplikasi tertutup sebelum simpan, isian kembali saat Form Input dibuka.
5. **Mengedit laporan:** buka Laporan, pilih laporan, lalu edit. Riwayat perubahan tersimpan otomatis.
6. Isi LHI pada hari kerja. Setiap petugas berhak libur 2 hari per minggu dan tidak wajib mengisi LHI pada hari liburnya. Tujuh hari kalender berturut-turut tanpa LHI menyebabkan hak akses diblokir (aturan lengkap di README Form Blok).

**Administrasi IPSRS**
- Reset password petugas hanya oleh KA IPSRS (sejak 13-12-2026). Dapat mengedit laporan petugas lain hanya bila diberi Izin Edit Khusus oleh KA IPSRS (sejak 29-12-2026; dulu saklar `ADMINISTRASI_EDIT`).

**KA IPSRS**
- **Jejak Audit** (menu logo, Manajemen): melihat siapa melakukan apa dan kapan, menyaring, dan mengunduh Excel.
- **Hak Akses** (menu akun): mengatur `LAPORAN_TIM`, Izin Edit Khusus (per petugas atau Semua tim), reset password, membuka blokir LHI individual, dan melihat Riwayat Petugas Terblokir.
- **Menu logo:** informasi sistem dan manajemen data.
- **Cadangan data:** minimal sebulan sekali buka menu logo, Manajemen, lalu tekan Cadangkan Data. File `cadangan-lhi-tanggal.json` tersimpan di folder Download; pindahkan ke hardisk eksternal atau Google Drive. Aplikasi mengingatkan setelah login bila sudah 30 hari belum dicadangkan.
- **Blokir global:** pada layar Form Blok, masukkan angka Reset, lalu di Mode Pemulihan tekan Buka Hak Akses untuk memulai masa kelonggaran.
- Laporan masalah aplikasi: sampaikan menu, langkah, dan tangkapan layar agar dapat ditelusuri.

