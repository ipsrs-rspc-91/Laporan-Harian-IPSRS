# MASTER PROJECT — Laporan Harian IPSRS (LHI)

> **Dokumen induk tunggal proyek.** Berisi arsitektur, aturan kerja, alur perubahan sampai produksi, peta file, modul, backend, database, cadangan, dan riwayat.
> Dokumen ini menggantikan dan menggabungkan `PROJECT_CONTROL.md`, `MASTER_PROJECT_LHI/00_MASTER_PROJECT.md`, `SOP-UPDATE-DAN-DEPLOY.md`, `AI_AUDIT_PROTOCOL.md`, dan folder `AUDIT/` (digabung 06-12-2026; versi lama tetap ada di riwayat GitHub).

| | |
|---|---|
| **Repository** | `ipsrs-rspc-91/Laporan-Harian-IPSRS`, branch `main` |
| **Pemilik / pemberi keputusan** | KA IPSRS |
| **Versi dokumen** | 3.0 (06-12-2026) |
| **Tahap proyek** | Pengembangan. Tidak ada modul yang dikunci sampai aplikasi stabil 6 bulan (paling cepat 06-06-2027). |

Dokumen pendamping yang tetap terpisah:
- `README.md`: pengantar singkat repository.
- `README-FORM-BLOK-APLIKASI.md`: spesifikasi resmi fitur Form Blok Aplikasi LHI.
- `LOCK_REGISTER.yaml`, `BASELINE_REGISTER.yaml`, `REGRESSION_MATRIX.yaml`: register data (status modul, checkpoint, daftar uji).

---

## 1. Arsitektur dan peran setiap layanan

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
4. Koreksi **data** (bukan struktur atau kode) boleh dilakukan langsung di Supabase atas permintaan KA IPSRS, dan dicatat di Bagian 13 (Riwayat).
5. Cloudflare D1 pernah disebut sebagai rencana. Database aktif adalah Supabase PostgreSQL; D1 belum dipakai.

---

## 2. Aturan kerja (wajib untuk AI dan engineer)

1. **Ikuti keputusan KA IPSRS.** Jangan menambah fitur, kategori, istilah, atau perubahan di luar yang diminta.
2. **Ubah seminimal mungkin.** Satu file bisa dipakai banyak modul; mengubah file bersama tidak berarti boleh mengubah perilaku lain di dalamnya.
3. **File berisiko tinggi** (dampaknya lintas modul): `frontend/app.js`, `frontend/index.html`, `frontend/css/style.css`, `frontend/js/static-data.js`, `frontend/js/kategori-modal.js`, `frontend/config.js`, `supabase/functions/ipsrs-api/index.ts`, dan semua migrasi. Petakan dampaknya sebelum mengubah.
4. **Versi file tampilan wajib dinaikkan** (`?v=` di `index.html`) setiap kali isi JS/CSS berubah, agar pengguna tidak memakai file lama.
5. **Bukti, bukan dugaan.** Setiap klaim "sudah diperbaiki", "sudah dicek", "sudah live" wajib punya bukti: commit, hasil uji, hasil deploy, hasil query, atau log produksi. Jika belum ada bukti, tulis "belum bisa memastikan".
6. **Jangan menyebut audit "total"** jika ada bagian yang belum diperiksa.
7. **Data produksi** tidak boleh diubah untuk keperluan uji. Uji yang menyentuh database dilakukan dalam transaksi yang dibatalkan, lalu dicek bahwa data tetap bersih.
8. **Rahasia** (service role key, token, kata sandi) tidak boleh masuk kode tampilan, commit, log, atau dokumen.
9. **Tindakan yang tidak bisa dibatalkan** (hapus data, hapus branch, hapus tabel) wajib mendapat persetujuan KA IPSRS lebih dulu.
10. **Pertahankan perbaikan yang sudah terbukti**, kecuali KA IPSRS meminta rollback.
11. **Akar masalah dulu.** Untuk perbaikan, telusuri seluruh jalurnya (data, logika, JavaScript, tampilan, cache, deploy) sebelum mengubah kode, lalu uji ulang setelah perbaikan.
12. **Bahasa komunikasi** dengan KA IPSRS: Indonesia, kalimat biasa, tanpa simbol panah atau tanda sama dengan.

---

## 3. Alur setiap perubahan sampai produksi (SOP)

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

---

## 4. Kunci modul

- `LOCK_REGISTER.yaml` berisi daftar modul dan statusnya. Audit otomatis menggagalkan perubahan pada file modul berstatus `LOCKED` kecuali catatan commit memuat `[UNLOCK <ID_MODUL>]` atas izin KA IPSRS.
- **Keputusan KA IPSRS 06-12-2026:** selama tahap pengembangan **tidak ada modul yang dikunci** (semua `STABLE_CANDIDATE`). Penguncian per modul dipertimbangkan setelah aplikasi stabil 6 bulan, paling cepat 06-06-2027, agar pengembangan satu modul tidak memengaruhi modul lain.
- Saat penguncian diberlakukan kembali, cakupan kunci dibuat sempit (hanya file khusus modul tersebut, tidak termasuk file bersama seperti `style.css`).
- Perlindungan selama pengembangan: audit otomatis dan uji regresi.

---

## 5. Peta repository

| Path | Isi |
|---|---|
| `frontend/` | Seluruh tampilan aplikasi (dipasang ke Cloudflare) |
| `frontend/pages/` | Halaman Login, Input, Laporan, Dashboard, Online (dimuat dinamis oleh `index.html`) |
| `frontend/js/` | `static-data.js`, `kategori-modal.js`, `master-data-management.js`, `master-item-review.js` |
| `frontend/css/style.css` | Gaya tampilan bersama |
| `supabase/functions/` | 8 fungsi server (Bagian 7) |
| `supabase/migrations/` | Riwayat migrasi database, **persis sama dengan produksi** |
| `supabase/schema/` | Potret struktur produksi (fungsi, trigger, policy, tabel, cron) untuk pencocokan |
| `supabase/config.toml` | Pengaturan fungsi server (`verify_jwt`) |
| `scripts/audit-total.mjs` | Audit statis |
| `scripts/apply-db-migrations.mjs` | Pemasang migrasi baru ke Supabase |
| `scripts/export-production-schema.mjs` | Ekspor struktur produksi (hanya membaca) |
| `tests/e2e/app-smoke.spec.mjs` | Uji browser Playwright |
| `.github/workflows/` | `ipsrs-audit-gate.yml`, `deploy-production.yml`, `sync-production-schema.yml` |
| `github-pages-redirect/` | Halaman pengalih GitHub Pages |
| `backups/` | Titik pemulihan yang masih berlaku |
| `wrangler.jsonc` | Pengaturan Cloudflare Worker (assets dari `./frontend`) |

---

## 6. Modul aplikasi

| ID | Modul | File utama | Catatan penting |
|---|---|---|---|
| AUTH | Login, sesi, hak akses | `Page_Login.html`, `login-fast.js`, `access-control.js`, `access-policy-ui.js`, `access-visibility-fix.js` | Hak akses akhir ditentukan server, bukan tampilan. Peran: KA_IPSRS, ADMINISTRASI, KASIE, STAF, PETUGAS_SHIFT |
| REPORT | Input dan siklus laporan | `Page_Input.html`, `required-fields-ui.js`, `lhi-draft-autosave.js`, `app.js` | Wajib: Tanggal, Item, Masalah/Kegiatan. Draf otomatis tersimpan di perangkat |
| KAT | Kategori | `kategori-modal.js`, `app.js` | 8 kategori resmi sesuai keputusan KA IPSRS; dilarang menambah kategori tanpa permintaan |
| MASTER | Area, item, kategori | `static-data.js`, `master-data-management.js`, `master-item-review.js` | Sumber utama tabel `master_data`; data statis hanya cadangan |
| KESLING | Area KESLING | `static-data.js`, `master_data` | Umum, Sistem IPAL, Sistem Air Bersih, Sistem Limbah B3 |
| SPARE_MATERIAL_UNIT | Spare part / material / unit | `app.js`, `ipsrs-api` | Klasifikasi SPARE PART / MATERIAL atau UNIT, status BARU / KANIBAL / LAINNYA, nama, tipe, jumlah |
| LAPORAN | Daftar laporan, Laporan Saya | `Page_Laporan.html`, `laporan-fast-v2.js`, `laporan-loading-state.js`, `export-laporan-excel.js` | Visibilitas ditentukan server |
| REKAP | Rekap bulanan | bagian dari `Page_Laporan.html` dan `app.js` | Periode mengikuti WIB |
| DASH | Dashboard | `Page_Dashboard.html`, `dashboard-loading-v2.js` | KPI, drill-down Belum Selesai, tabel spare part/unit, tampilan mobile tanpa geser samping |
| MONITORING | Monitoring petugas | `Page_Online.html` | Hanya petugas aktif; menampilkan hari ke-N LHI |
| LHI_FORM_BLOK | Disiplin LHI dan Form Blok | `lhi-discipline-notifications.js`, `old-report-reminder.js`, penjadwal database, `lhi-*` | Aturan lengkap di `README-FORM-BLOK-APLIKASI.md` |
| AUDIT_LOG | Riwayat dan jejak | tabel `audit_log`, `report_history` | Jejak tidak dihapus saat laporan dihapus |
| PWA | Instalasi dan cache | `manifest.json`, `sw.js` | Service worker tidak menyimpan data API |
| CLOUDFLARE, CICD, SECURITY, PERFORMANCE | Platform | lihat Bagian 1, 3, 7, 8 | |

Kondisi kode: `frontend/app.js` sekitar 310 KB dan `ipsrs-api/index.ts` sekitar 75 KB, sehingga aplikasi belum modular penuh. Pemecahan file dilakukan bertahap, satu modul per tahap, dengan uji regresi, dan tidak boleh mengubah perilaku.

---

## 7. Fungsi server (Supabase Edge Functions)

Semua kode ada di `supabase/functions/`, pengaturan `verify_jwt` di `supabase/config.toml` sama dengan produksi.

| Fungsi | Tugas | verify_jwt |
|---|---|---|
| `ipsrs-api` | API utama aplikasi (laporan, dashboard, master data, monitoring, hak akses, LHI) | false (autentikasi di dalam fungsi) |
| `ipsrs-auth-bridge` | Jembatan login dari sistem lama | false |
| `ipsrs-link-account` | Menghubungkan akun login dengan data petugas | true |
| `ipsrs-bulk-provision-once` | Sudah dinonaktifkan (mengembalikan 410) | true |
| `lhi-block-status` | Status blokir global untuk layar awal | false |
| `lhi-reset-verify` | Verifikasi angka Reset (hash, pembatasan percobaan) | false |
| `lhi-recovery-exchange` | Menerbitkan sesi pemulihan KA IPSRS | false |
| `lhi-recovery-action` | Aksi pemulihan terbatas (status, mulai kelonggaran) | false |

Aksi utama `ipsrs-api`: laporan (`apiGetReports`, `apiGetReportById`, `apiCreateReport`, `apiUpdateReport`, `apiDeleteReport`, `apiGetReportHistory`), dashboard dan rekap (`apiDashboardStats`, `apiGetMonthlyRecap`, `apiGetOverdueReports`), monitoring (`apiGetStaffMonitoring`, `apiGetStaffDailyStatus`, `apiGetOnlineUsers`, `apiGetStaffPerformance`, `apiGetStaffReports`), master data (`apiGetMasterData`, `apiManageMasterData`, `apiListMasterItemReviews`, `apiReviewMasterItem`, `apiTambah*`, `apiGet*Kustom`), akses (`apiGetAccessControl`, `apiSetAccessSetting`, `apiListEditPermissions`, `apiSetEditPermission`, `apiListStaff`, `apiAdminResetPassword`, `apiChangePassword`), sesi (`apiWhoAmI`, `apiRecordLogin`, `apiHeartbeat`, `apiLogout`, `apiGetSystemInfo`), jejak (`apiGetAuditLog`), dan LHI (`apiGetDisciplineWarning`, `apiAdminUnblockLhi`, `apiGetLhiNotifications`, `apiMarkLhiNotificationRead`, `apiGetLhiGraceStatus`, `apiStartLhiGrace`).

Penegakan blokir LHI (individual dan global) dilakukan di setiap permintaan ke `ipsrs-api`.

---

## 8. Database Supabase

- **Project:** `tcrmlhfsroyhaxdfwyll`.
- **Tabel utama:** `reports`, `staff`, `master_data`, `report_history`, `audit_log`, `access_settings`, `edit_permissions`, serta tabel LHI (`lhi_discipline_incidents`, `lhi_discipline_obligations`, `lhi_obligation_events`, `lhi_discipline_notifications`, `lhi_block_history`, dan tabel pemulihan). Daftar kolom lengkap di `supabase/schema/tables.sql`.
- **Penjadwal:** pg_cron `lhi-discipline-scheduler-every-5-minutes` menjalankan `run_lhi_discipline_scheduler()` setiap 5 menit.
- **Aturan data:** ID laporan unik; versi naik setiap edit; riwayat menyimpan sebelum dan sesudah; hapus laporan memakai `deleted_at` (soft delete); snapshot nama, bidang, dan peran petugas disimpan di laporan.
- **Keamanan:** RLS aktif; hak edit Administrasi untuk laporan staf lain mengikuti pengaturan `ADMINISTRASI_EDIT` dan `edit_permissions`; laporan KA IPSRS dilindungi dari edit pihak lain.

### 8.1 Migrasi database
1. Migrasi baru dibuat sebagai file `supabase/migrations/<versi 14 digit>_<nama>.sql` di GitHub.
2. Setelah audit lolos, GitHub memasangnya ke Supabase lewat `scripts/apply-db-migrations.mjs`: hanya file dengan versi di atas batas `20261206000000` yang belum tercatat di produksi, satu file satu transaksi, lalu versinya dicatat. Jika gagal, tidak ada perubahan sebagian dan pemasangan berhenti.
3. File migrasi tidak boleh memuat `BEGIN`/`COMMIT` sendiri.
4. Migrasi yang sudah terpasang **tidak boleh diubah isinya**; koreksi dibuat sebagai migrasi baru.
5. Pencocokan GitHub dengan produksi: jalankan workflow **Sync Production Schema** (hanya membaca produksi). Hasilnya dikirim ke branch `sync/production-schema` untuk dibandingkan dengan `supabase/migrations` dan `supabase/schema`.

Status 06-12-2026: 81 dari 81 migrasi dan seluruh potret struktur sama dengan produksi.

---

## 9. Cloudflare

- Worker `laporan-harian-ipsrs`, URL `https://laporan-harian-ipsrs.rspc.workers.dev/`.
- Pengaturan dari `wrangler.jsonc` (tanpa binding, `compatibility_date` 2026-09-23, assets dari `./frontend`).
- Dipasang hanya oleh GitHub (wrangler) setelah audit lolos.
- Ruang lingkup: hanya Worker `laporan-harian-ipsrs`. Worker lain di akun Cloudflare bukan bagian proyek ini.

---

## 10. Tampilan, cache, dan PWA

- `index.html` memuat halaman dan script secara dinamis dengan penanda versi `?v=`. Setiap perubahan isi file wajib menaikkan penanda versinya.
- Karena script dimuat dinamis, event `DOMContentLoaded` sudah lewat saat script berjalan; script tidak boleh bergantung pada event itu.
- `sw.js` hanya untuk instalasi PWA dan tidak menyimpan data API.
- Prinsip tampilan yang sudah disetujui: kartu laporan ramah ponsel; tanggal dd/mm/yyyy; status "Selesai" di kanan atas; tombol tutup modal cukup X; pilihan kategori tidak boleh melompat sampai teks terpilih hilang; field wajib bergaris merah yang jelas; tabel tidak boleh menyebabkan geser samping di ponsel.
- Perubahan tampilan diuji di lebar ponsel (360 sampai 412 px) dan desktop.

---

## 11. Pengujian

- **Audit statis** (`scripts/audit-total.mjs`): sintaks, rujukan asset, versi cache, rahasia, migrasi, fungsi ganda, register kunci.
- **Uji browser** (Playwright, 19 uji di `tests/e2e/app-smoke.spec.mjs`): startup dan asset penting; ekspor Excel; tombol hapus laporan; Dashboard (muat, drill-down Belum Selesai, tabel spare part, mobile); Form Input (gulir keyboard, picker area dan item baru, pilihan spare part/unit, konfirmasi simpan, draf otomatis); tampilan pemberitahuan server. Daftar dan status di `REGRESSION_MATRIX.yaml`.
- Uji login per peran dan RLS dengan akun asli belum tersedia; memerlukan akun uji khusus non-produksi.
- Kegagalan uji memblokir pemasangan.

---

## 12. Cadangan dan pemulihan

1. **Kode:** setiap commit di GitHub adalah titik pemulihan. Checkpoint penting dicatat di `BASELINE_REGISTER.yaml`.
2. **Database:** riwayat migrasi di `supabase/migrations`. Sebelum perubahan besar, buat tabel cadangan atau catatan rollback (contoh: `backups/2026-12-05/ROLLBACK-CHECKPOINT.md` beserta tabel `lhi_*_backup_20261205`).
3. **Fungsi server:** kode di `supabase/functions`; versi lama bisa dipasang ulang dari commit sebelumnya.
4. **Cloudflare:** riwayat deployment Worker; pemasangan ulang dari commit sebelumnya.
5. Rollback kode, database, dan platform adalah tiga prosedur berbeda. Rollback database hanya atas perintah KA IPSRS.

---

## 13. Riwayat penting

| Tanggal | Perubahan |
|---|---|
| 2026-10-03 s.d. 10-06 | Buku induk kontrol, register kunci/baseline/regresi, audit gate otomatis, sinkronisasi kode 4 fungsi server dengan produksi |
| 2026-10-11 | Koreksi data: area `master_data` ID 905 berganti nama menjadi `K3RS` (langsung di Supabase, data saja) |
| 2026-11-01 s.d. 11-04 | Fitur Form Blok Aplikasi LHI tahap awal dan pemulihan global |
| 2026-11-06 | Peta master project dan checkpoint `checkpoint/2026-11-06-pre-modularization` |
| 2026-12-05 | Aturan Form Blok revisi (hari ke-N, blokir individual hari ke-8, global hari ke-11); perbaikan darurat kunci ulang |
| 2026-12-06 | Notifikasi disiplin LHI (nama bernomor, live, kartu WA); KA IPSRS dikecualikan dari blokir individual; perbaikan kedip Form Input |
| 2026-12-06 | GitHub ditegakkan kembali sebagai kode utama: kode 3 fungsi LHI disalin ke repo, riwayat migrasi disamakan persis dengan produksi, pemasangan database otomatis dari GitHub, potret struktur produksi |
| 2026-12-06 | Semua kunci modul dicabut selama tahap pengembangan; dokumen kontrol digabung menjadi dokumen ini |

Entri baru ditulis singkat: tanggal, permintaan KA IPSRS, modul, commit, dan bukti verifikasi.

---

## 14. Isu terbuka

1. Fitur Form Blok yang belum selesai: lihat `README-FORM-BLOK-APLIKASI.md` Bagian 12.
2. Uji login per peran dan RLS dengan akun uji khusus belum tersedia.
3. Uji pemulihan penuh (restore database) belum pernah dilatih.
4. Ukuran kinerja (waktu muat) belum diukur secara angka.
5. `frontend/app.js` dan `ipsrs-api` masih besar; modularisasi bertahap belum dimulai.
6. Branch `main` belum diproteksi dengan pengaturan GitHub (wajib lolos audit sebelum merge); saat ini perlindungan lewat audit otomatis.
