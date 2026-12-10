# Membuat modul baru LHI

Folder ini adalah kerangka resmi modul baru. Isinya tidak dipasang ke aplikasi; GitHub hanya memeriksa
bahwa kerangka ini tetap memenuhi aturan batas antar modul (gerbang audit "New module template gate").
Panduan lengkap ada di MASTER_PROJECT.md Bagian 6.2.

| File kerangka | Disalin menjadi |
|---|---|
| `frontend/modules/contoh/contoh.js` | `frontend/modules/<nama-modul>/<nama-file>.js` |
| `frontend/modules/contoh/contoh.css` | `frontend/modules/<nama-modul>/<nama-modul>.css` |
| `supabase/functions/ipsrs-api/actions/contoh.ts` | `supabase/functions/ipsrs-api/actions/<nama-modul>.ts` (bila modul butuh aksi server) |

Langkah singkat:
1. Salin file kerangka, ganti kata `contoh` dengan nama modul (huruf kecil, tanda minus).
2. Daftarkan script di `frontend/core/manifest.js` dengan `module: '<nama-modul>'` dan penanda versi `?v=YYYYMMDD-NAMA`.
   Modul yang tidak wajib untuk membuka aplikasi didaftarkan di bagian `optional`.
3. Daftarkan CSS di `frontend/index.html` dengan penanda versi.
4. Bila ada aksi server: tambahkan `handle<NamaModul>` ke `ACTION_MODULES` di `ipsrs-api/index.ts`. Tampilan memanggilnya dengan `authRun('apiNamaAksi', { ... })`; file inti `core/app-core.js` tidak perlu diubah.
5. Bila ada tabel baru: buat migrasi `supabase/migrations/YYYYMMDDHHMMSS_nama.sql` dengan RLS aktif.
6. Tambahkan baris modul di MASTER_PROJECT Bagian 6 dan 6.1, aksi baru di Bagian 7, dan uji di `REGRESSION_MATRIX.yaml`.
7. Jalankan `node scripts/audit-total.mjs`; semua gerbang wajib lolos sebelum dikirim ke GitHub.
8. Pasang saklar modul uji coba (MASTER_PROJECT Bagian 6.4 nomor 7): baris `modul_uji` di migrasi, `modulUjiAktif('<nama-modul>')`
   di tampilan, dan `jagaModulUji()` di setiap aksi server. Modul mulai di tahap Uji KA (hanya akun KA IPSRS).
