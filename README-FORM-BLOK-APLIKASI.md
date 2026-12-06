# README — FORM BLOK APLIKASI LHI

**Status:** Spesifikasi resmi fitur Form Blok Aplikasi LHI. Revisi 05-12-2026 atas keputusan KA IPSRS; tambahan 06-12-2026: KA IPSRS dikecualikan dari blokir hak akses individual (Bagian 5.8).
Perubahan script, database, konfigurasi, atau deployment tetap mengikuti `MASTER_PROJECT.md`.
Versi sebelumnya tersimpan di riwayat Git pada commit `3a485edfae3169b3637737e435e2b4a34cf58b6d`.

## 1. Tujuan
Menegakkan kewajiban pengisian Laporan Harian IPSRS (LHI) secara bertahap:
1. memberi waktu dan peringatan kepada petugas yang lalai (hari ke-4 sampai ke-7);
2. memberi efek jera kepada petugas yang lalai dengan memblokir hak aksesnya (hari ke-8);
3. melibatkan seluruh tim untuk saling mengingatkan melalui notifikasi yang mencantumkan nama;
4. memberlakukan Mode Blok Aplikasi global sebagai upaya terakhir (hari ke-11).

## 2. Aturan penghitungan

### 2.1 Dasar hitung
- Dasar kepatuhan adalah **tanggal input LHI**, yaitu waktu LHI berhasil disimpan ke sistem (kolom `created_at`), dikonversi ke **WIB (`Asia/Jakarta`)**. Tanggal kejadian pekerjaan yang dipilih di formulir **tidak** dipakai untuk menghitung kepatuhan.
- Beberapa LHI yang disimpan pada tanggal input yang sama dihitung **satu hari aktif input**.
- LHI yang dibatalkan/dihapus tidak dihitung. Jika seluruh LHI pada suatu tanggal input dibatalkan, tanggal itu menjadi hari tanpa input. Pembatalan tidak mengulang hitungan dari nol dan tidak memberi masa tenggang baru.
- Sabtu, Minggu, dan hari libur tetap dihitung.

### 2.2 Definisi "hari ke-N" (satu-satunya definisi yang berlaku)

```
hari_ke = tanggal_WIB_hari_ini − tanggal_WIB_acuan
```

- **Tanggal acuan** = tanggal input LHI sah terakhir. Untuk petugas yang belum pernah input LHI sah, tanggal acuan adalah tanggal mulai aktif. Untuk petugas yang diaktifkan kembali dari NONAKTIF, tanggal acuan adalah tanggal aktivasi kembali (riwayat LHI sebelum masa NONAKTIF tidak dipakai).
- Hari ke-N berganti tepat pukul **00.00 WIB**; tindakan tahap baru dijalankan mulai **00.01 WIB** (penjadwal berjalan setiap 5 menit, sehingga paling lambat ±00.05 WIB).
- Contoh: input LHI terakhir **28 November**.

| Tanggal | Hari ke- | Hari kalender penuh tanpa input |
|---|---|---|
| 2 Desember | 4 | 3 (29 Nov–1 Des) |
| 5 Desember | 7 | 6 (29 Nov–4 Des) |
| 6 Desember 00.01 | 8 | 7 (29 Nov–5 Des) |
| 9 Desember 00.01 | 11 | 10 (29 Nov–8 Des) |

- Input LHI sah kapan pun mengubah tanggal acuan menjadi tanggal input tersebut, sehingga hitungan kembali ke hari ke-0.
- Seluruh perhitungan dilakukan di **server (database)**. Frontend hanya menampilkan hasil server.

### 2.3 Status kepegawaian dan status hak akses
- Yang dipantau hanya petugas dengan **status kepegawaian AKTIF**, **termasuk KA IPSRS**. Petugas NONAKTIF tidak dihitung.
- **Status hak akses** (NORMAL / DIBLOKIR) dicatat terpisah dari status kepegawaian. Pemblokiran karena LHI **tidak** mengubah status kepegawaian.
- Cuti, sakit, izin, atau tidak masuk kerja tidak otomatis menghentikan hitungan.

## 3. Tahapan peringatan dan tindakan

| Hari ke- | Waktu | Tindakan | Penerima notifikasi |
|---|---|---|---|
| 1–3 | — | Pemantauan, belum ada peringatan | — |
| 4 | 00.01 | **Peringatan 1** | Seluruh petugas aktif |
| 5 | 00.01 | **Peringatan 2** | Seluruh petugas aktif |
| 6 | 00.01 | **Peringatan 3** | Seluruh petugas aktif |
| 7 | 00.01 | **Peringatan terakhir**: "jika hari ini belum input LHI, pukul 00.01 nanti malam hak akses aplikasi [nama] DIBLOKIR" | Seluruh petugas aktif |
| **8** | **00.01** | **Blokir hak akses individual** petugas yang lalai (Bagian 5). KA IPSRS tidak diblokir, tetapi tercantum dalam peringatan biasa (Bagian 5.8) | Seluruh petugas aktif (selain yang diblokir) |
| 9 | 00.01 | Pengingat: "[nama] masih diblokir dan belum input LHI" (hanya petugas yang benar-benar diblokir; KA IPSRS tercantum dalam peringatan biasa) | Seluruh petugas aktif |
| 10 | 00.01 | **Peringatan keras**: "jika LHI [nama] belum diisi hari ini, pukul 00.01 nanti malam APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna" | Seluruh petugas aktif |
| **11** | **00.01** | **Mode Blok Aplikasi global** (Bagian 6) jika minimal satu petugas mencapai hari ke-11 | Seluruh petugas aktif |

Hari ke-4 sampai ke-7 adalah **masa waktu bagi petugas yang lalai untuk mengisi LHI**. Peringatan pada masa ini tidak menghalangi petugas login.

## 4. Ketentuan notifikasi
- Notifikasi dikirim kepada **seluruh petugas aktif**, termasuk petugas yang lalai, Kasie, dan KA IPSRS, agar tim dapat saling mengingatkan dan menjadi pengingat bersama.
- Satu notifikasi per tahap per hari **mencantumkan seluruh nama** petugas pada tahap tersebut beserta jumlah harinya, contoh:
  > Peringatan 2: petugas berikut belum menginput LHI selama 5 hari (hari ke-5):
  > 1. Andi
  > 2. Budi
  > Mohon saling mengingatkan agar LHI segera diinput.
- Isi notifikasi bersifat fakta: nama, hari ke-, dan tindakan yang diharapkan. Tidak memuat kata yang merendahkan atau alasan pribadi.
- Setiap tahap hanya dikirim satu kali per petugas per kejadian; daftar nama hanya berisi petugas yang benar-benar memenuhi kondisi tahap tersebut.
- Daftar nama ditulis bernomor, satu nama per baris, dan ditampilkan **merah tebal**.
- Notifikasi tahap **hari ini (WIB)** ditampilkan **setiap kali petugas login/membuka aplikasi**, walaupun sudah pernah dibaca, agar seluruh tim terus saling mengingatkan. Dalam satu sesi yang sama hanya tampil satu kali; waktu pertama kali dibaca tetap tercatat untuk audit.
- Daftar nama bersifat **hidup**: nama petugas yang sudah menginput LHI sah hari ini langsung dihapus dari peringatan saat ditampilkan; jika semua nama sudah menginput, peringatan tidak ditampilkan lagi. Jendela notifikasi tidak menampilkan tanggal. Jendela notifikasi menyediakan tombol **Kirim ke WA** yang membagikan **hanya gambar kartu peringatan** (tampilan sama dengan jendela, nama merah, tanpa teks tambahan) melalui menu bagikan perangkat.

## 5. Blokir hak akses individual (hari ke-8)
1. Pukul 00.01 WIB hari ke-8, hak akses aplikasi petugas yang lalai diubah menjadi **DIBLOKIR**. Status kepegawaian tetap AKTIF.
2. Petugas yang diblokir **tidak dapat login sama sekali**. Saat menekan **Masuk**, setelah server memverifikasi status hak akses, aplikasi menampilkan alasan: tidak menginput LHI selama 7 hari kalender berturut-turut, dan arahan untuk menghubungi KA IPSRS.
3. **Hanya KA IPSRS** yang dapat membuka blokir individual melalui menu **Hak Akses**.
4. Setelah dibuka, petugas diberi **batas 24 jam** untuk menginput minimal 1 LHI sah.
   - Jika LHI sah diinput dalam 24 jam: hak akses kembali NORMAL dan hitungan dimulai dari tanggal input tersebut.
   - Jika tidak: hak akses **otomatis DIBLOKIR kembali** saat batas 24 jam berakhir.
5. Pembukaan blokir tidak menghapus riwayat pelanggaran.
6. Petugas yang tetap diblokir terus dihitung menuju hari ke-11.
7. Pengecualian aktivasi kembali: jika petugas yang diblokir diubah menjadi NONAKTIF lalu diaktifkan kembali, blokir individual dibuka otomatis dan hitungan dimulai dari tanggal aktivasi kembali. Pembukaan ini tidak membuka Mode Blok global yang sedang aktif.
8. **Pengecualian KA IPSRS** (keputusan KA 06-12-2026): KA IPSRS **tidak diblokir hak aksesnya secara individual**, karena tidak ada pejabat lain yang dapat membuka blokir tersebut. KA IPSRS tetap:
   - menerima dan tercantum dalam Peringatan 1 sampai Peringatan terakhir (hari ke-4 sampai ke-7) dan Peringatan keras (hari ke-10);
   - pada hari ke-8 dan ke-9 tercantum dalam notifikasi **Peringatan LHI** biasa ke seluruh petugas aktif ("petugas berikut belum menginput LHI ... Mohon saling mengingatkan");
   - pengecualian ini adalah **hak prerogatif KA IPSRS dan tidak diumumkan** dalam notifikasi apa pun;
   - dihitung sebagai **pemicu Mode Blok global** pada hari ke-11, dan pemulihannya melalui Reset (Bagian 7).

## 6. Mode Blok Aplikasi global (hari ke-11)
- Pukul 00.01 WIB hari ke-11, jika **minimal satu petugas berstatus kepegawaian AKTIF** mencapai hari ke-11 tanpa LHI sah, Mode Blok Aplikasi menjadi **AKTIF untuk seluruh pengguna**.
- Tampilan awal aplikasi berubah menjadi **Form Blok Aplikasi**; form login normal disembunyikan untuk seluruh pengguna.
- Form Blok Aplikasi menampilkan keterangan blokir global, nama petugas pemicu, dan tautan **Reset**.
- Blokir global wajib ditegakkan juga di **server**: selama Mode Blok AKTIF, API menolak sesi semua pengguna kecuali sesi pemulihan KA IPSRS.

## 7. Prosedur Reset
1. KA IPSRS menekan **Reset** pada Form Blok Aplikasi dan memasukkan angka Reset.
2. Angka Reset hanya disimpan sebagai hash di server (tidak tertanam di frontend) dan percobaan dibatasi. Angka salah tidak membuka apa pun.
3. Angka benar hanya menampilkan **form login yang sama** dengan form login normal. Angka Reset tidak membuktikan identitas dan tidak memberikan sesi.
4. Server memverifikasi username/password dan **role KA IPSRS**. Akun selain KA IPSRS ditolak meskipun mengetahui angka Reset.
5. KA IPSRS yang hak aksesnya sendiri sedang diblokir individual tetap boleh masuk melalui jalur Reset khusus untuk pemulihan.
6. Server memberikan **sesi terbatas pemulihan** yang hanya membuka menu Hak Akses untuk perintah **Buka Blokir dan Mulai Kelonggaran 5 hari (120 jam)**. Dashboard, laporan, rekap, dan menu lain tidak dapat diakses sampai pemulihan berhasil.

## 8. Kelonggaran 5 hari (120 jam)
- Perintah pemulihan adalah **satu transaksi**: membuka Mode Blok global, membuka seluruh blokir hak akses individual akibat LHI, membuat snapshot, serta mencatat waktu mulai dan tenggat 120 jam. Jika satu langkah gagal, seluruh perubahan dibatalkan dan blokir tetap seperti semula.
- Jika transaksi sudah berhasil tetapi respons hilang, percobaan ulang tidak membuka kelonggaran baru dan tidak menggeser tenggat.
- **Snapshot** hanya berisi petugas yang lalai, yaitu petugas AKTIF yang berada pada hari ke-8 atau lebih saat pemulihan dijalankan, beserta waktu input LHI terakhir dan hari ke- saat itu. Snapshot dikunci sebagai catatan historis.
- Selama kelonggaran semua petugas dapat login. Petugas dalam snapshot wajib menginput **minimal 1 LHI sah** sebelum tenggat. Satu laporan sudah cukup.
- LHI sah yang kemudian dibatalkan tidak dihitung; jika tidak ada LHI sah pengganti, kewajiban kembali BELUM TERPENUHI.
- Petugas snapshot yang berubah menjadi NONAKTIF sebelum tenggat dikecualikan (**DIKECUALIKAN — STATUS NONAKTIF**) dan tidak dapat memicu blokir global. Kewajiban lamanya tidak hidup kembali jika diaktifkan lagi.
- **Selama kelonggaran, tidak ada petugas yang diblokir hak aksesnya secara individual** (keputusan KA IPSRS 06-12-2026), baik petugas dalam snapshot maupun petugas lain yang mencapai hari ke-8 selama kelonggaran. Tujuannya agar semua petugas dapat membuka aplikasi dan mengisi LHI.
- Selama kelonggaran, peringatan tetap dikirim. Petugas hari ke-8 dan ke-9 tercantum dalam peringatan biasa. Peringatan hari ke-7 dan ke-10 menyebut bahwa tindakan blokir berlaku setelah masa kelonggaran berakhir.
- Selama kelonggaran, Mode Blok global tidak terpicu oleh petugas yang mencapai hari ke-11. Setelah kelonggaran berakhir, aturan normal berlaku kembali pada siklus penjadwal berikutnya: petugas hari ke-8 atau lebih diblokir individual, dan petugas hari ke-11 atau lebih memicu Mode Blok global.
- Saat tenggat 120 jam berakhir:
  - seluruh kewajiban yang masih berlaku terpenuhi → aplikasi **NORMAL**; hitungan setiap petugas berlanjut dari LHI sah terakhirnya, termasuk LHI selama kelonggaran. Keberhasilan **tidak boleh** me-reset tanggal acuan sehingga LHI selama kelonggaran terabaikan;
  - masih ada kewajiban petugas AKTIF yang belum terpenuhi → Mode Blok global **AKTIF kembali** dan harus melalui Reset lagi.

## 9. Kewenangan
- Seluruh petugas aktif, termasuk KA IPSRS, wajib mengisi LHI dan mengikuti tahapan peringatan yang sama. Satu-satunya pengecualian: KA IPSRS tidak diblokir hak aksesnya secara individual (Bagian 5.8), tetapi tetap memicu Mode Blok global pada hari ke-11.
- Hanya KA IPSRS yang dapat membuka blokir individual (Bagian 5) dan menjalankan pemulihan global (Bagian 7–8). Kewenangan ini bukan pengecualian dari kewajiban LHI.

## 10. Data dan audit
Sistem mencatat, tanpa menghapus atau menimpa riwayat:
- waktu input LHI sah terakhir (`created_at`) dan tanggal WIB-nya; status LHI sah/dibatalkan beserta waktu dan alasannya;
- status kepegawaian dan tanggal mulai aktif/aktif kembali; status hak akses (NORMAL/DIBLOKIR) beserta waktu, alasan, dan pelaksana setiap perubahan;
- setiap notifikasi tahap dan waktunya;
- pembukaan blokir individual oleh KA IPSRS, batas 24 jam, dan pemblokiran ulang otomatis;
- aktivasi Mode Blok global, petugas pemicu, Reset, identitas KA IPSRS, waktu mulai/tenggat kelonggaran, hasil setiap perintah pemulihan (berhasil/gagal);
- snapshot dan **setiap perubahan status kewajiban** sebagai riwayat append-only: status sebelum/sesudah, waktu, pemicu, pelaksana, dan ID LHI terkait. Peristiwa minimal: BELUM TERPENUHI → TERPENUHI, TERPENUHI → BELUM TERPENUHI (pembatalan), → DIKECUALIKAN — STATUS NONAKTIF, dan evaluasi akhir tenggat.

### 10.1 Riwayat petugas yang pernah terblokir
- Sistem menyimpan **daftar permanen petugas yang pernah terblokir**. Setiap kejadian blokir menjadi satu baris baru; baris lama tidak boleh dihapus atau ditimpa.
- Isi setiap baris:
  - nama dan ID petugas, seksi/bidang;
  - jenis blokir: **INDIVIDUAL (hari ke-8)**, **BLOKIR ULANG (batas 24 jam habis)**, atau **PEMICU BLOKIR GLOBAL (hari ke-11)**;
  - tanggal dan jam blokir, hari ke- saat diblokir, dan tanggal input LHI sah terakhir saat itu;
  - tanggal dan jam dibuka, cara dibuka (oleh KA IPSRS / pemulihan global / aktivasi kembali), nama KA IPSRS yang membuka;
  - apakah LHI diinput dalam batas 24 jam (YA/TIDAK) dan ID LHI-nya.
- KA IPSRS dapat melihat daftar ini di menu **Hak Akses**, dengan ringkasan **jumlah blokir per petugas** dan **rekap per bulan**, sebagai bahan pembinaan dan dasar teguran/SP sesuai peraturan RS.
- Riwayat ini hanya dapat dibaca oleh KA IPSRS; petugas lain tidak melihat riwayat pelanggaran rekan kerjanya (notifikasi tahap tetap berlaku sesuai Bagian 4).
- Data blokir sebelum revisi ini (tercatat di `audit_log` sejak Oktober 2026) dimigrasikan ke daftar ini. Daftar nama pemicu blokir global tanggal 9, 14, dan 19 November 2026 diberi tanda **TIDAK SAH — akibat bug penghitungan**, karena memuat hampir seluruh petugas termasuk yang sudah patuh.

## 11. Skenario penerimaan minimum
1. Input terakhir 28 Nov: 2 Des Peringatan 1, 3 Des Peringatan 2, 4 Des Peringatan 3, 5 Des peringatan terakhir; semua diterima seluruh petugas aktif dengan nama dan hari ke-.
2. Tanggal 6 Des pukul 00.01–00.05: hak akses petugas tersebut DIBLOKIR; status kepegawaian tetap AKTIF; login ditolak dengan alasan yang jelas; petugas lain menerima notifikasi bernama.
3. KA IPSRS membuka blokir; petugas input 1 LHI dalam 24 jam → hak akses NORMAL dan hari ke- kembali 0.
4. KA IPSRS membuka blokir; petugas tidak input dalam 24 jam → otomatis DIBLOKIR kembali.
5. 8 Des (hari ke-10): peringatan keras ke seluruh petugas aktif bahwa aplikasi akan diblokir global pukul 00.01 nanti malam.
6. 9 Des pukul 00.01–00.05 (hari ke-11): Mode Blok global AKTIF; seluruh pengguna melihat Form Blok Aplikasi; API menolak sesi biasa.
7. Reset salah tidak membuka apa pun; Reset benar hanya menampilkan form login yang sama; hanya akun KA IPSRS yang berhasil, dan hanya mendapat sesi terbatas pemulihan.
8. Pemulihan membuka blokir global dan seluruh blokir individual sekaligus, membuat snapshot petugas hari ke-8 ke atas, dan memulai kelonggaran 120 jam; jika gagal tidak ada perubahan sebagian; percobaan ulang tidak menggeser tenggat.
9. Semua petugas snapshot AKTIF input minimal 1 LHI sebelum tenggat → aplikasi NORMAL setelah tenggat dan **tidak terkunci ulang**.
10. Masih ada petugas snapshot AKTIF yang belum input saat tenggat → Mode Blok global AKTIF kembali.
11. Petugas snapshot berubah NONAKTIF sebelum tenggat → dikecualikan dan tidak memicu blokir global.
12. Beberapa LHI pada tanggal input yang sama = satu hari aktif; tanggal kejadian tidak berpengaruh.
13. LHI dibatalkan sehingga petugas langsung berada pada hari ke-8 → hak akses diblokir pada siklus penjadwal berikutnya tanpa masa tenggang baru.
14. Petugas baru tanpa LHI dihitung dari tanggal mulai aktif; petugas yang diaktifkan kembali dari NONAKTIF dihitung dari tanggal aktivasi kembali.
15. KA IPSRS yang lalai menerima peringatan yang sama; pada hari ke-8 tidak diblokir individual dan tercantum dalam Peringatan LHI biasa tanpa menyebut pengecualian; pada hari ke-11 memicu Mode Blok global.
16. Sabtu, Minggu, dan hari libur tetap dihitung.
17. Setiap blokir individual, blokir ulang, dan pemicu blokir global menambah satu baris di riwayat petugas terblokir; pembukaan blokir melengkapi baris yang sama tanpa menghapus data; KA IPSRS dapat melihat jumlah blokir per petugas dan rekap per bulan.
18. Selama kelonggaran, petugas di luar snapshot yang mencapai hari ke-8 tidak diblokir dan tetap dapat mengisi LHI; setelah kelonggaran berakhir dan belum input, petugas tersebut diblokir pada siklus penjadwal berikutnya.

## 12. Status implementasi (per 06-12-2026 10.30 WIB)
- **Database: BERJALAN.** Migrasi `20261205211416` (aturan baru), `20261206002233` (nama bernomor), `20261206010623` (nama hidup), `20261206032000` (KA IPSRS dikecualikan dari blokir individual; pengingat hari ke-9 hanya untuk yang benar-benar diblokir), `20261206032500` (teks notifikasi KA netral, pengecualian tidak diumumkan). Penjadwal `run_lhi_discipline_scheduler()` berjalan otomatis setiap 5 menit (cron `*/5 * * * *`).
- **Server `ipsrs-api`: BERJALAN.** Penegakan blokir hak akses dan Mode Blok global pada setiap permintaan API, API buka blokir 24 jam, data hari ke-N untuk monitoring, API notifikasi (`apiGetLhiNotifications`, `apiMarkLhiNotificationRead`).
- **Tampilan: BERJALAN.** Jendela "Pemberitahuan Disiplin LHI": nama bernomor merah tebal, tampil setiap login, nama hidup, tanpa tanggal, tombol **Kirim ke WA** (hijau WhatsApp, kiri, hanya gambar kartu) dan **Saya Mengerti** (putih bergaris abu-abu, kanan). Tombol "Buka blokir 24 jam" untuk KA IPSRS dan tampilan hari ke-N pada monitoring. Notifikasi sebelum 06-12-2026 04.00 WIB (aturan lama/bug) tidak ditampilkan.
- **Perbaikan darurat 05-12-2026:** kelonggaran berhasil tidak lagi me-reset tanggal acuan (`backups/2026-12-05/hotfix-relock-guard-20261205.sql`).
- **Uji:** pengecualian KA IPSRS diuji 06-12-2026 dalam transaksi yang dibatalkan (KA hari ke-8 tidak diblokir dan peringatan terkirim ke 21 petugas; petugas biasa hari ke-8 tetap diblokir). Uji nyata pertama tahap baru: 07-12-2026 00.01 WIB.
- **Belum dikerjakan:** sesi terbatas pemulihan KA (Bagian 7.6; saat ini KA mendapat sesi penuh selama Mode Blok global), tampilan riwayat petugas terblokir di menu Hak Akses (Bagian 10.1), pembersihan jendela peringatan lama di `frontend/login-fast.js` (`missed_days >= 9`, tidak aktif).
- **Kode sumber:** seluruh Edge Function Form Blok (`lhi-block-status`, `lhi-reset-verify`, `lhi-recovery-exchange`, `lhi-recovery-action`) sudah tersimpan di GitHub sejak 06-12-2026, dan migrasi database dipasang dari GitHub Actions.

## 13. Tata kelola implementasi
Sesuai `MASTER_PROJECT.md` Bagian 1: **GitHub adalah kode utama**, Cloudflare adalah hosting tampilan, Supabase adalah tempat data dan runtime. Semua perubahan fungsi database, migrasi, dan Edge Function ditulis dulu di GitHub (`supabase/migrations`, `supabase/functions`), lolos audit, lalu dipasang otomatis oleh GitHub Actions (`scripts/apply-db-migrations.mjs` dan `supabase functions deploy`). Perubahan langsung di Supabase hanya untuk keadaan darurat dengan izin KA IPSRS, dan wajib segera disalin ke GitHub.
Sejak 06-12-2026 `supabase/migrations` berisi riwayat migrasi persis produksi, `supabase/schema` berisi potret struktur produksi (fungsi, trigger, policy, tabel, cron) untuk pencocokan, dan migrasi lama yang berbeda versi dipindah ke `supabase/migrations_archive`. Pencocokan ulang dilakukan dengan workflow **Sync Production Schema** (hanya membaca produksi).

1. Audit script dan skema database produksi yang benar-benar berjalan.
2. Buat backup/checkpoint yang dapat dipulihkan sebelum perubahan.
3. Pastikan fitur lama (termasuk pembukaan blokir manual) tidak rusak.
4. Ikuti SOP: commit → audit gate → regression → deploy → verifikasi → smoke test.
5. Uji seluruh skenario Bagian 11 dan verifikasi log sebelum menyatakan selesai.
6. Perbarui Bagian 12 setiap kali status implementasi berubah.
