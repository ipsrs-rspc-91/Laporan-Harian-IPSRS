# Register Temuan Audit Kode LHI

Satu-satunya daftar resmi temuan audit. Menggabungkan laporan audit 7 Desember 2026 (nomor B)
dan audit per baris mulai 8 Desember 2026 (nomor K, S, R). Setiap laporan audit berikutnya
cukup memperbarui file ini. Satu temuan hanya punya satu nomor.

Status: TERBUKA, SELESAI, MENUNGGU KA (butuh keputusan atau tindakan KA IPSRS).

## Progres audit per baris

| Tahap | Baris | Isi | Status |
|---|---|---|---|
| 1 | 1 sampai 970 | Server ipsrs-api, fungsi login lama | Selesai 08-12-2026 |
| 2 | 971 sampai 1.982 | Fungsi pemulihan KA, inti tampilan (app-core, config, hooks) | Selesai 08-12-2026 |
| 3 | 1.983 sampai 3.063 | Navigasi, Monitoring Petugas, periode, PWA | Selesai 08-12-2026 |
| 4 | 3.064 sampai 4.063 (setelah penataan: sampai 2.934) | style.css, index.html, manifest, service worker, awal Dashboard | Selesai 08-12-2026 |
| 5 | 2.935 sampai 3.934 (nomor sebelum gaya Page_Input dipindah) | Sisa Dashboard, Page_Input (gaya dan isi) | Selesai 08-12-2026 |
| 6 | 3.164 sampai 4.163 ditambah 136 baris laporan-input.css | Sisa Page_Input, Page_Laporan, Page_Login, Page_Online, awal auth.js | Selesai 08-12-2026 |
| 7 | 4.059 sampai 5.058 (penomoran baru, total 23.500 baris setelah kode mati dibuang) | Sisa auth.js, login-fast.js, cadangan.js, dashboard-loading-v2.js, dashboard.css, awal dashboard.js | Selesai 08-12-2026 |
| 8 | 5.076 sampai 6.075 | Sisa dashboard.js, modul Hak Akses (4 file), awal kategori-modal.js | Selesai 08-12-2026 |
| 9 | 5.787 sampai 6.786 (penomoran 09-12, total 23.611 baris) | Sisa kategori-modal.js, area-kategori-picker.js baris 1 sampai 622 | Selesai 09-12-2026 |
| 10 | 6.525 sampai 7.524 (penomoran 09-12, total 23.396 baris) | Sisa area-kategori-picker.js (baris 623 sampai 736), form-input-ui.js (768 baris), form-input-layout.js baris 1 sampai 118; sisa form-input-layout.js ikut dibereskan karena file itu dipecah dan dihapus | Selesai 09-12-2026 |
| 11 | 7.808 sampai 8.807 (penomoran 09-12, total 23.261 baris) | kategori-spmu.js (196 baris), laporan-input.css baris 1 sampai 804 | Selesai 09-12-2026 |
| 12 | 8.799 sampai 9.798 (penomoran 09-12, total 23.369 baris) | laporan-input.css baris 722 sampai akhir, laporan-input.js (1.014 baris) | Selesai 09-12-2026 |
| 13 | 9.721 sampai 10.720 (penomoran 09-12, total 23.239 baris) | lhi-draft-autosave.js, required-fields-ui.js, riwayat-edit.js, export-laporan-excel.js baris 1 sampai 277 | Selesai 09-12-2026 |
| 14 | 10.721 sampai 11.736 (penomoran 09-12, total 23.240 baris; 16 baris lebih agar laporan-loading-state.js utuh) | Sisa export-laporan-excel.js, laporan-fast-v2.js, kartu-laporan.js, laporan-list.js, laporan-loading-state.js | Selesai 09-12-2026 |
| 15 | 11.382 sampai 12.348 (penomoran 09-12, total 22.952 baris) | laporan-subtab.js, laporan.css, old-report-reminder.js | Selesai 09-12-2026 |
| 16 | 12.307 sampai 13.306 (penomoran 09-12, total 22.935 baris) | form-blok.js, lhi-discipline-notifications.js, master-data-management.js, master-data.css, master-item-review.js, static-data.js baris 1 sampai 488 (sisanya data yang sama, ikut dihapus) | Selesai 09-12-2026 |
| 17 | 12.767 sampai 13.740 (penomoran 09-12, total 22.125 baris) | tambah-master.js, monitoring-petugas.js dan .css, monitoring.css dan .js, rekap.js, system-info.js | Selesai 09-12-2026 |
| 18 | 13.837 sampai 14.748 (penomoran 09-12, total 22.246 baris) | scripts/apply-db-migrations.mjs, audit-total.mjs, export-production-schema.mjs, measure-performance.mjs, monitor-production.mjs | Selesai 09-12-2026 |
| 19 sampai 26 | sisa, lihat peta di bawah | Alur kerja GitHub, uji, register, migrasi | Belum |

Peta sisa (dibuat 09-12-2026): 13 draf, tanda wajib, riwayat edit, ekspor Excel; 14 daftar dan kartu laporan; 15 subtab Laporan, laporan.css, pengingat laporan lama; 16 layar blokir, notifikasi disiplin, data master; 17 static-data, tambah master, Monitoring Petugas; 18 Monitoring, Rekap, info sistem; 19 skrip audit dan pemantau, alur kerja GitHub; 20 dan 21 tes otomatis, register kunci, index.html; 22 sampai 26 riwayat migrasi dan fungsi login server. Penutup: bersihkan aksi server yang tidak dipakai, tinjau tabel cadangan 13-12-2026, laporan akhir.

Penomoran baris mengikuti urutan file tetap (server, inti tampilan, halaman, modul, skrip,
GitHub, uji, migrasi) dan dihitung ulang bila perbaikan mengubah jumlah baris.

## Koreksi atas laporan 7 Desember 2026

- Bagian C "Tidak ada teks laporan yang ditampilkan tanpa pengamanan" keliru. Lihat S5.
- Bagian C "Fungsi LHI memeriksa asal aplikasi" diperlemah. Lihat R12.

## Kelompok 1. Keamanan dan jejak perubahan

| No | Temuan | Status |
|---|---|---|
| K1 | ipsrs-auth-bridge terbuka tanpa login, bisa mengambil alih akun mana pun | SELESAI 08-12 (dinonaktifkan) |
| S1 | Penautan akun otomatis berdasarkan nama di depan email | SELESAI 08-12 |
| S5 | escapeHtml tidak mengamankan tanda kutip (sisip kode lewat grafik Dashboard) | SELESAI 08-12 |
| S6 | ipsrs-link-account bisa menautkan akun ke petugas lain | SELESAI 08-12 (dinonaktifkan) |
| B1 | Tulis langsung ke database tanpa server (8 aturan tulis, hak tulis dan TRUNCATE di 7 tabel) | SELESAI 08-12 |
| R3 | Ubah pengaturan akses, izin edit, tambah area, ganti password tidak tercatat di jejak audit | SELESAI 08-12 |
| S7 | Jendela milik Form Input (berhasil disimpan, Area, Kategori) berada di halaman Laporan yang dimuat belakangan; simpan sebelum Laporan siap bisa gagal dan menyimpan dua kali | SELESAI 08-12 (dipindah ke Page_Input) |
| S8 | Setelah keluar tanpa Ingat Saya, password tetap tertinggal di kolom login (perangkat dipakai bergantian) | SELESAI 08-12 |

## Kelompok 2. Kebenaran data

| No | Temuan | Status |
|---|---|---|
| B2 | Kepatuhan menghitung hari libur sebagai tidak patuh. Keputusan KA 08-12: libur 2 hari per minggu (Senin sampai Minggu), satu aturan di `ipsrs-api/lib/libur.ts` untuk Monitoring, Rekap, Dashboard, dan kartu Monitoring Petugas | SELESAI 08-12 |
| S2 | Edit bersamaan saling menimpa tanpa peringatan; gagal catat riwayat diabaikan | TERBUKA |
| S17 | Layar Blokir Aplikasi di komputer (lebar di atas 520 px): tombol Reset Manual tampil rusak (ikon hitam besar), tombol Periksa Kembali yang seharusnya tersembunyi ikut tampil, dan jendela kode reset tidak tampil sebagai jendela (jatuh di bawah layar), karena kurung penutup blok gaya HP terlalu jauh sehingga aturan itu hanya berlaku di HP | SELESAI 09-12 (gaya layar blokir dipindah ke modules/lhi-disiplin/lhi-disiplin.css dengan aturan dasar di luar blok HP; potret sebelum dan sesudah dikirim; tampilan HP tidak berubah; tes) |
| S16 | Unduh Excel susunan database (25 kolom): 517 laporan jenis UNIT juga tampil di kolom Spare Part/Material, karena kolom Spare Part mengambil cadangan dari kolom lama yang dipakai bersama. Susunan Form Input hanya memuat satu sisi bila laporan berisi Unit dan Spare Part sekaligus (belum ada datanya, tetapi form mengizinkan) | SELESAI 09-12 (kolom Spare Part hanya dari data Spare Part; susunan Form Input memuat kedua sisi dalam dua baris; dicek baca saja di database: 517 UNIT, 173 Spare Part, 0 dua sisi; tes) |
| S15 | Draf laporan baru terhapus setelah menyimpan EDIT laporan lama: penyimpan draf menghapus draf setiap kali jendela "Laporan berhasil disimpan" muncul, termasuk setelah Edit | SELESAI 09-12 (draf hanya dihapus setelah laporan BARU tersimpan, oleh laporan-input.js; tes) |
| S14 | Kategori PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT mewajibkan data SPMU saat simpan, tetapi kotak SPMU tidak diberi tanda wajib (garis merah dan aria-required). Penyimpan draf punya salinan kode tampilan SPMU sendiri yang menandai wajib setiap kategori yang mengandung kata UNIT, SPARE PART, atau MATERIAL, termasuk kategori TANPA PENGGANTIAN | SELESAI 09-12 (tanda wajib memakai daftar kategori penggantian yang sama dengan validasi simpan; penyimpan draf memanggil kode tampilan utama; 2 tes) |
| S13 | Pengisian pilihan Bidang, Area Kerja, dan Filter Area berjalan setiap login, tetapi logout tidak memuat ulang halaman; login kedua di tab yang sama menggandakan pilihan (Bidang 7 menjadi 13) | SELESAI 09-12 (isi select diganti, bukan ditambah; petugas yang login setelah KA di tab yang sama juga tidak lagi melihat "+ Tambah Area Kerja Baru"; tes memanggil 3 kali dan jumlah tetap 7) |
| S12 | Kartu Belum Selesai di Dashboard punya dua perintah klik (onclick di halaman dan pemasang tambahan di dashboard.js), sehingga setiap klik membuka Laporan dan memuat datanya dua kali | SELESAI 09-12 (pemasang tambahan dihapus; tes menghitung tepat satu kali) |
| S11 | Login gagal ("Cannot read properties of null") bila petugas masuk sebelum halaman Laporan, Dashboard, dan Online selesai dimuat, misalnya di sinyal lambat atau saat Ingat Saya login otomatis begitu aplikasi dibuka | SELESAI 09-12 (langkah setelah login menunggu halaman siap; tes dengan halaman diperlambat 3 detik) |
| S10 | Memilih petugas di Filter Petugas Daftar Laporan ikut memuat Dashboard di belakang layar; layar memuat Dashboard menutupi halaman Laporan dan pilihan petugas Dashboard ikut berubah | SELESAI 08-12 (tes gagal di kode lama, lulus di kode baru) |
| S9 | Grafik status Dashboard hilang permanen setelah membuka periode tanpa data (kanvas ikut terhapus) sampai halaman dimuat ulang | SELESAI 08-12 (tes gagal di kode lama, lulus di kode baru) |
| R6 | Bulan bawaan server memakai jam London | TERBUKA |
| R19 | Gagal memuat Area dan Item saat login didiamkan | TERBUKA |

## Kelompok 3. Satu sumber data (anti tumpang tindih)

Tahap 8 (08-12): R52 kartu laporan milik modul Laporan tetapi ditulis di dashboard.js, SELESAI 08-12 (pindah ke modules/laporan/kartu-laporan.js). R61 gaya panel Hak Akses disuntikkan lewat JS dan tabel riwayat blokir memakai gaya langsung per sel, SELESAI 08-12 (modules/hak-akses/hak-akses.css). R63 gaya jendela kategori (256 baris) disuntikkan lewat JS di kategori-modal.js, SELESAI 09-12 (modules/kategori/kategori.css). Tahap 9 (09-12): R66 daftar 12 kategori baku tertulis di 4 tempat dengan isi berbeda (2 daftar tanpa MONITORING, KUNJUNGAN, PELATIHAN), SELESAI 09-12 (jendela Kategori dan pilihan Kategori Form Input membaca data master database; urutan sama dengan sort_order). R67 gaya pemilih Area (60 baris) disuntikkan lewat JS, SELESAI 09-12 (bagian akhir laporan-input.css). R69 kode memilih Area dan Item ditulis dua kali, SELESAI 09-12 (satu fungsi commitAreaItem_). R70 daftar kelompok area langsung ditulis dua kali, SELESAI 09-12. Tahap 10 (09-12): R73 pengaturan gulir saat papan ketik muncul tersebar di dua file (form-input-ui.js dan form-input-layout.js) dengan 9 variabel bersama tingkat jendela, SELESAI 09-12 (satu modul modules/laporan-input/keyboard-scroll.js, keadaan disimpan di dalam modul, form-input-layout.js dihapus). R76 pengisian pilihan Kategori Form Input dan Filter Kategori ditulis dua kali dengan isi hampir sama, SELESAI 09-12 (satu fungsi pengisi). Tahap 11 (09-12): R79 daftar 7 kategori penggantian ditulis 5 kali di tampilan (2 di kategori-spmu.js, laporan-input.js, required-fields-ui.js, dan aturan kata kunci berbeda di lhi-draft-autosave.js), SELESAI 09-12 (satu daftar di kategori-spmu.js, isPenggantianCategory_). Daftar di server (lib/kategori.ts) masih memuat 2 daftar lama bernama ...BARU, diperiksa pada tahap server. Tahap 17 (09-12): R110 gaya kotak avatar, lencana, tombol Buka blokir, panel saran item (termasuk efek arahan kursor lewat onmouseover), kartu detail staf ditulis langsung di kode, sementara kelas .online-avatar di CSS tidak dipakai, SELESAI 09-12 (monitoring-petugas.css, master-data.css, monitoring.css; gaya akhir 52 pasangan sama kecuali R108). Tahap 16 (09-12): R102 menu Manajemen Master Data menyediakan tambah, ubah, hapus Kategori padahal kategori baku dikunci (keputusan KA IPSRS 08-12, R38) dan aturan SPMU, validasi simpan, serta jendela Kategori bergantung pada nama kategori yang persis, SELESAI 09-12 untuk tampilan (Kategori hanya bisa dilihat; tes). Penolakan KATEGORI pada apiManageMasterData di server dikerjakan pada tahap penutup server. R103 gaya Info Sistem dan menu logo RS tertulis di master-data.css, SELESAI 09-12 (modules/sistem-info/sistem-info.css). R104 gaya layar blokir (63 baris), Mode Pemulihan, Pemberitahuan Disiplin, saring Item, dan Croscek ditulis langsung atau disuntikkan lewat JS, SELESAI 09-12 (lhi-disiplin.css dan master-data.css; gaya akhir 124 pasangan elemen dan keadaan sama kecuali perbaikan S17). Tahap 15 (09-12): R98 langkah mengakhiri siklus data Laporan (4 subtab dianggap belum dimuat, permintaan lama dibatalkan, data dikosongkan) ditulis di navigation.js dan laporan-subtab.js, keadaan subtab berupa variabel global yang ditulis dari navigation.js, SELESAI 09-12 (satu fungsi endLaporanDataCycle_ milik laporan-subtab.js; keadaan subtab pribadi modul). R99 warna kartu Selesai dan Belum ditulis 2 kali (ringkasan Laporan dan Dashboard) di laporan.css, aturan satu kolom Daftar Laporan ditulis 2 kali, gaya pengingat laporan lama disuntikkan lewat JS, SELESAI 09-12 (warna kartu di css/style.css bersama .stat-card; satu aturan Daftar; pengingat di laporan.css). Tahap 14 (09-12): R93 dua pemuat data Laporan: laporan-list.js punya pemuat sendiri (sekitar 60 baris) yang tidak pernah berjalan karena laporan-fast-v2.js mengambil alih lewat kait tanpa memanggilnya; laporan-fast-v2.js juga mengambil alih filter dan menambah aturan tabel yang sudah ada di renderer, dengan pencocokan baris berdasarkan urutan yang bisa bergeser bila ada baris yang disaring, SELESAI 09-12 (satu pemuat di laporan-list.js, laporan-fast-v2.js dihapus, perluasan inti Laporan dari 4 menjadi 1 yaitu penanda muat; tes). R94 penanda muat menentukan subtab dari tampilan, sedangkan pemuat dari keadaan navigasi, SELESAI 09-12 (keduanya memakai getActiveLaporanMode_). R95 gaya penanda muat (sekitar 25 aturan) dan gaya Excel disuntikkan lewat JS, gaya jendela pilihan Excel dan kolom Keterangan ditulis langsung, SELESAI 09-12 (laporan.css; gaya akhir 160 pasangan elemen dan keadaan sama). Tahap 13 (09-12): R89 penyimpan draf punya salinan sendiri untuk tampilan tanggal (format berbeda: 09 Des 2026 dan bukan 09/12/2026, tanpa tanda kotak terisi), tombol Status, teks tombol Kategori dan Area, dan bagian Pelapor (ikon tidak ikut berganti), SELESAI 09-12 (memakai fungsi Form Input). R90 daftar 17 kolom Form Input ditulis 2 kali (laporan-input dan draf) dan keadaan form Edit tersebar di 3 file (app-core.js, riwayat-edit.js, laporan-input.js), SELESAI 09-12 (satu daftar INPUT_EDITABLE_IDS dan keadaan form di laporan-input.js; riwayat-edit.js hanya panel riwayat). R91 gaya kotak Draft otomatis ditulis langsung dan disuntikkan sebagai teks gaya, gaya baris riwayat perubahan ditulis langsung, SELESAI 09-12 (laporan-input.css). Tahap 12 (09-12): R86 aturan gaya kembar di laporan-input.css: penyembunyi judul SPMU dua kali, 4 aturan latar tombol Status yang sama dengan aturan dasarnya, 2 aturan warna fokus dan terisi yang sudah ada di daftar sebelumnya, tombol tambah di pemilih Area tersebar di 3 aturan, SELESAI 09-12 (872 menjadi 818 baris, !important 118 menjadi 105; gaya akhir 170 pasangan elemen dan keadaan sama kecuali R85). R84 keadaan SPMU punya dua nama global (SPMU_STATE dan window.__IPSRS_SPMU_STATE) dan target kategori Dashboard disimpan di variabel jendela, SELESAI 09-12 (satu nama window.__IPSRS_SPMU_STATE; target kategori menjadi variabel pribadi modul).

Tahap 7 (08-12): R43 daftar 64 nama login petugas (alias) tertanam di auth.js, terpisah dari data petugas di database, SELESAI 09-12 dengan penyelesaian profesional atas arahan KA IPSRS (keputusan 1B dibatalkan): nama panggilan di tabel staff_login_alias (41 baris; kode petugas dikenali otomatis), login lewat fungsi server ipsrs-login dengan pesan gagal seragam, waktu jawab gagal seragam, dan batas 8 gagal per nama serta 30 gagal per alamat dalam 15 menit. Ke-64 nama lama terbukti menunjuk akun yang sama (diuji sebelum dan sesudah pemasangan). Daftar di auth.js dihapus.

| No | Temuan | Status |
|---|---|---|
| S3 | Info Sistem ditulis mati di kode | TERBUKA |
| S4 | Daftar Seksi/Tim ditulis mati di kode tampilan (dampak Helper hilang setelah data petugas diubah 08-12) | TERBUKA |
| R21 | Dua cara menampilkan peran (kartu Monitoring baru, sidebar dan Form Input lama) | TERBUKA |
| R16 | Daftar 64 nama login di kode tampilan | TERBUKA |
| R7 | Batas nomor data 695, 700, 707 ditulis mati | TERBUKA |
| X1 | 8 salinan fungsi pengaman teks berbeda di 8 file | TERBUKA |
| X3 | Sekitar 880 baris gaya Form Input ditulis di dalam Page_Input.html | SELESAI 08-12 (pindah ke laporan-input.css) |
| X4 | 12 file modul menyuntikkan gaya tampilan lewat kode program | TERBUKA |
| R31 | Gaya ditempel langsung di elemen halaman Dashboard (judul bagian berulang) | TERBUKA |
| R32 | Gaya pilihan Unit/Spare Part ditulis tiga lapis; 20 aturan saling menimpa; 158 aturan dipaksa menang (!important) | SELESAI 08-12 (39 deklarasi yang pasti kalah dibuang, 10 aturan kosong hilang, !important 170 menjadi 136; alat periksa /tmp/cssdead.py: 0 sisa) |
| R33 | Aturan tombol pemilih tanggal ditulis dua kali persis sama | SELESAI 08-12 (0 aturan kembar tersisa) |
| R34 | 11 class gaya Form Input tak terpakai (pemilih model lama) | SELESAI 08-12 (20 aturan dibuang) |
| R35 | Bagian Pelapor/No LK memakai nama class milik Spare Part | SELESAI 08-12 (nama umum form-lipat) |
| R36 | Dashboard: judul kolom "Type" berbahasa Inggris, penulisan huruf tidak seragam | TERBUKA |
| X2 | Kode milik modul berada di file inti (app-core, navigation, periode, style.css, index.html, lib server) | SELESAI 08-12 untuk baris 1 sampai 4.063 |
| R24 | Tabel Dashboard diatur tiga kali dengan isi berlawanan | TERBUKA (kini dalam satu file dashboard.css) |
| R25 | Kartu Belum Selesai ditulis dua kali | TERBUKA |
| R26 | 11 class gaya tak terpakai | SELESAI 08-12 |
| R30 | Info Sistem dimuat di luar daftar resmi modul | SELESAI 08-12 |
| B4 | Schema private belum ada di potret GitHub | TERBUKA |

## Kelompok 4. Kode mati

Tahap 9 (09-12): R68 di kategori-modal.js jendela "ganti spare part" (Modal2) tidak pernah ditampilkan, beserta penanganan tombol, variabel jadwal, fungsi ensureBaseOption, konstanta BUILD, dan bagian footer, SELESAI 09-12 (588 menjadi 269 baris JS). R71 pemilih kategori lama di area-kategori-picker.js (elemen #kategoriPicker tidak ada di halaman mana pun) beserta gayanya, SELESAI 09-12. R72 variabel browsingArea tidak pernah dibaca, cabang workshop sama dengan cabang lain, nilai tampilan yang sama dengan nilai, SELESAI 09-12. Data STATIC_KATEGORI dan STATIC_AREA di static-data.js tidak dipakai, diperiksa saat tahap static-data. Tahap 10 (09-12): R74 pemuat kategori, area, dan item kustom (loadKategoriKustom, loadAreaKerjaKustom, loadItemKustomAll) tidak pernah dipanggil, sehingga CUSTOM_ITEMS_BY_AREA selalu kosong tetapi tetap digabung di 4 tempat, SELESAI 09-12 (pemuat, variabel, dan 3 jenis permintaan apiGet*Kustom di app-core.js dibuang; aksi server yang sama dibersihkan pada tahap server). R75 tanda hijau kolom Ruangan (gaya langsung) tidak pernah terlihat karena kolom Ruangan selalu wajib dan garis merah wajib memakai !important, SELESAI 09-12 (dibuang; warna kolom terisi tetap dari required-fields-ui.js). R77 catatan usang yang menyebut Config.gs, StaticData.html, dan cadangan STATIC_*, SELESAI 09-12. Tahap 11 (09-12): R80 fungsi isSparePartRequiredCategory tidak pernah dipanggil dan variabel sel di handleKategoriChange tidak dipakai, SELESAI 09-12. R81 tanda panah di kotak SPMU selalu disembunyikan dengan !important, tetapi tetap punya 2 elemen di halaman dan 6 aturan gaya; deklarasi gaya SPMU, Status, dan select tersembunyi yang selalu tertimpa aturan !important di bawahnya; satu aturan kembar, SELESAI 09-12 (laporan-input.css 955 menjadi 872 baris, !important 138 menjadi 118; gaya hasil akhir 140 pasangan elemen dan keadaan SPMU sama). R82 kelas area-picker-option dan kategori-picker-value masih dicari oleh kode tetapi tidak pernah dibuat, sisa pemilih lama, SELESAI 09-12. R87 di laporan-input.js: fungsi closeEditModal tidak pernah dipanggil, elemen sparePartUnitModalHost tidak ada di halaman mana pun, teks tombol Kategori dan Area diatur dua kali (oleh fungsi penyamanya lalu ditulis ulang manual), pencarian kolom dibatasi ke halaman Input dengan alasan ada ID kembar padahal tidak ada, Tanggal dan Pukul dikosongkan dua kali, kotak SPMU digambar ulang dua kali saat membuka Edit, kode penggulir pilihan jam ditulis dua kali, dan pengaman HTML ditulis sendiri padahal escapeHtml tersedia, SELESAI 09-12 (laporan-input.js 1.014 menjadi 908 baris). Tahap 17 (09-12): R111 cabang pilih item lewat _liveSelectedExistingItem_ yang tidak pernah terisi, ekspor handleItemChange dua kali, pengosongan simpanan Laporan dari Monitoring yang tidak berpengaruh (bukan data Laporan), format tanggal WIB ditulis 2 kali, kelas .online-status dan .online-dot serta aturan garis kiri yang tidak pernah berlaku, konstanta VERSION dan 2 ekspor Info Sistem yang tidak dipakai, pengaman HTML ganda di 2 file, catatan usang (P1 §3.6, app.js), SELESAI 09-12. Tahap 16 (09-12): R106 static-data.js (806 baris, salinan data master 12-10-2026) tidak dibaca kode mana pun sejak data master hanya dari database, SELESAI 09-12 (dihapus dari kode, manifest, LOCK_REGISTER, dan dokumen). R107 pengaman HTML ditulis ulang di 4 file, penjaga pemasangan ganda, aturan gaya HP yang sama dengan aturan dasar, aturan halaman yang sudah ada di style.css, tes yang memeriksa teks kode sumber diganti tes tampilan, SELESAI 09-12. Tahap 15 (09-12): R101 variabel _laporanPageInitialized dan _laporanNeedsRefresh hanya ditulis tidak pernah dibaca, fungsi monthOffset dan variabel escAttr tidak dipakai, pengaman HTML ditulis ulang, nama lain __ipsrsResetLaporanFilters untuk fungsi yang sama, penjaga pemasangan ganda yang tidak diperlukan, catatan usang, SELESAI 09-12. Tahap 14 (09-12): R96 tombol Excel per laporan (addSingleButton, exportOne, reportById) dan gayanya tidak pernah dipasang (tes memastikan jumlahnya 0), simpanan __IPSRS_REPORTS terus bertambah tetapi hanya dibaca oleh cadangan yang tidak pernah terpakai, pengaman HTML ditulis ulang di penanda muat, daftar nama bulan ditulis 2 kali, aturan jarak HP penanda muat tidak pernah berlaku, catatan usang (GAS, berkas yang sudah tidak ada), SELESAI 09-12. Tahap 13 (09-12): R92 variabel _customDataReady diisi tetapi tidak pernah dibaca, konstanta REQUIRED_IDS tidak dipakai, dua pengamat perubahan halaman Input berjalan untuk hal yang sama, cabang kode yang isinya sama, penanda hidden pada kotak draf yang tidak pernah berlaku, SELESAI 09-12. R88 catatan usang (Google Apps Script, Reports.gs, laporan-edit-direction-fix.js, jam bawaan 12:30 yang sudah tidak ada, judul app-core.js menyebut jendela sukses), SELESAI 09-12. R83 pemeriksaan audit ukuran 38 px SPMU mencari teks komentar, bukan aturannya, SELESAI 09-12 (memeriksa aturan .spmu-choice-group .spmu-choice; diuji dengan merusak aturan, pemeriksaan gagal seperti seharusnya). R78 dua tes pemilih Area memeriksa sebelum skrip selesai dimuat dan tanpa tiruan status blokir, sehingga lolosnya bergantung pada kecepatan mesin GitHub (gagal setelah urutan skrip berubah), SELESAI 09-12 (tes menunggu pemilih siap dan memakai status tidak diblokir).

Tahap 8 (08-12): R54 access-visibility-fix.js bukan urusan Hak Akses dan menggandakan dua hal: tab awal Laporan (sudah diatur laporan-subtab.js) dan penyaring Monitoring petugas aktif (sudah dilakukan server; dicek di database 08-12: 21 Aktif, 19 Nonaktif, 0 status blokir lama), SELESAI 08-12 (file dihapus). R55 pembacaan kebijakan Administrasi di access-policy-ui.js berjalan 1 detik setelah halaman dibuka, sebelum login, dan hasilnya tidak dipakai, SELESAI 08-12. R62 fungsi renderAdminStaffGrid tidak dipanggil, SELESAI 08-12.

Tahap 7 (08-12): R48 empat variabel tidak terpakai di dashboard-loading-v2.js, SELESAI 08-12. R51 tiga deklarasi gaya kalah di dashboard.css, SELESAI 08-12.

Tahap 6 (08-12): R37 gaya pemberitahuan pemeliharaan di layar login tidak dipakai lagi, SELESAI 08-12 (dihapus). R38 tombol dan jendela Tambah Kategori tidak berfungsi (kategori baku dikunci server), SELESAI 08-12 atas keputusan KA IPSRS (dihapus dari tampilan; penolakan di server tetap).

| No | Temuan | Status |
|---|---|---|
| B5 | apiGetAuditLog, apiGetStaffReports, apiGetStaffPerformance (gabungan dengan R18) | TERBUKA |
| R14 | Sisa kode mode perawatan dan masa uji | SELESAI 08-12 |
| R1 | Kolom jabatan tidak diambil untuk monitoring Dashboard | SELESAI 08-12 (ikut perubahan B2) |

## Kelompok 5. Tampilan dan pesan

Tahap 17 (09-12): R108 inisial di kotak avatar Monitoring Petugas hanya 1 huruf (Kabul Wardoyo tampil K), karena pola pemisah kata ditulis dengan garis miring ganda sehingga nama tidak pernah terpisah, SELESAI 09-12 (2 huruf, KW; potret dikirim; tes). R109 penyegaran Monitoring Petugas tiap 30 detik tidak menggambar ulang kartu bila yang berubah hanya status akun (AKUN AKTIF atau DIBLOKIR) atau batas Wajib input LHI, karena data itu tidak ikut dibandingkan, SELESAI 09-12 (ikut dibandingkan; tes).

Tahap 16 (09-12): R105 lencana jumlah Croscek Item Baru menampilkan angka 0 walau tidak ada item yang menunggu, karena aturan display:inline-block!important mengalahkan penyembunyinya, SELESAI 09-12 (memakai atribut hidden; tes).

Tahap 15 (09-12): R97 baris tabel laporan, rekap, dan kartu laporan (Daftar dan Dashboard) bergaya bisa diklik (kursor tangan, kartu mengecil saat ditekan) padahal tidak ada yang terjadi saat diklik, SELESAI 09-12 (kursor dan efek tekan dibuang; kartu detail petugas di Monitoring yang memang bisa diklik tidak tersentuh). R100 pengingat laporan lama menambah satu salinan teks gaya setiap kali muncul (setiap login) dan tidak pernah membuangnya, SELESAI 09-12 (gaya di laporan.css; tes memanggil 3 kali, tidak ada tambahan).

Tahap 12 (09-12): R85 di form Edit (latar kuning muda) muncul kotak putih di belakang dua tombol Status setelah Status dipilih, karena dua aturan pembungkus Status saling bertentangan (putih saat terisi, tembus pandang saat kosong), SELESAI 09-12 (pembungkus selalu tembus pandang tanpa garis; potret sebelum dan sesudah dikirim ke KA; tes).

Tahap 8 (08-12): R53 jam kejadian di kartu laporan ditulis dua cabang yang isinya sama, SELESAI 08-12. R56 panel Izin Edit Khusus menyebut petugas yang DIBERI izin sebagai "Pemberi izin", SELESAI 08-12 (menjadi "Petugas yang diberi izin" dan "Boleh mengedit laporan milik"). R57 keterangan sakelar Administrasi Izin Edit menyebutnya hanya untuk kompatibilitas padahal server memakainya, SELESAI 08-12. R58 KA IPSRS muncul di pilihan izin edit padahal laporan KA tidak dapat diberi izin, SELESAI 08-12. R59 tombol Hak Akses tertinggal setelah KA keluar lalu petugas lain masuk, dan tombolnya membuka panel tanpa cek peran, SELESAI 08-12. R60 simpan izin dan ubah pengaturan tanpa penanganan gangguan jaringan, SELESAI 08-12. R64 kartu Kepatuhan Hari Ini menulis "Master staf belum tersedia" bila petugas yang dipilih di Dashboard tidak aktif, SELESAI 09-12. R65 kartu Belum Selesai tidak bisa dipilih lewat papan ketik, KELIRU (kartu itu sudah berupa tombol); pemeriksaannya justru menemukan S12.

Tahap 7 (08-12): R44 catatan Ingat Saya di auth.js bertentangan dengan cara kerja sebenarnya (password terenkripsi di IndexedDB), SELESAI 08-12. R45 catatan yang masih menyebut app.js sebagai pemilik login, SELESAI 08-12 untuk modul auth (34 sebutan sejarah "dipecah dari app.js" dibiarkan). R46 penanda pengingat cadangan menumpuk satu per hari di perangkat, SELESAI 08-12. R47 pengingat cadangan bisa tampil ke pengguna lain bila KA keluar saat pengingat menunggu, SELESAI 08-12. R49 format jumlah Unit Baru ditentukan dengan membandingkan teks pesan kosong, SELESAI 08-12. R50 keterangan grafik status ditulis dua kali, SELESAI 08-12.

Tahap 6 (08-12): R39 filter Status Monitoring Harian tidak punya pilihan Jatah libur dan masih memuat pilihan lama Tidak wajib, SELESAI 08-12. R40 tulisan "Semua peran bisa melihat seluruh laporan" di Daftar Laporan tidak sesuai aturan hak lihat, SELESAI 08-12. R41 pilihan sumber Unit/Spare Part ditulis dua kali (HTML dan form-input-ui.js), SELESAI 08-12 (satu daftar SUMBER_SPMU_; pemeriksa GitHub ikut disesuaikan dan tetap menolak bila satu pilihan hilang). R42 gaya langsung (style=) di halaman: Page_Input 13 buah SELESAI 08-12; sisa 69 (Laporan 32, Dashboard 36, Online 1) dirapikan saat tahap halaman itu.

| No | Temuan | Status |
|---|---|---|
| R22 | Inisial kartu Monitoring salah ("K" seharusnya "KW") | TERBUKA |
| R23 | Pilihan bulan: bulan yang belum terjadi tampil; lebih dari 12 bulan tidak bisa dibuka | TERBUKA |
| R27 | Penanda versi style.css tertinggal | SELESAI 08-12 (ikut penataan) |
| R28 | Perbesaran layar dimatikan | SELESAI 08-12 (keputusan KA: diaktifkan; huruf kolom isian 16 piksel khusus iPhone/iPad) |
| R29 | Label Dashboard berbahasa Inggris "Compliance Hari Ini" | TERBUKA |
| R4 | Pesan galat database mentah tampil ke pengguna | TERBUKA |
| R5 | Jumlah bukan angka menghasilkan galat mentah | TERBUKA |
| R15 | Teks kosong tabel tidak diamankan | TERBUKA |

## Kelompok 6. Pengamanan tambahan

Tahap 18 (09-12): S18 gerbang versi audit GitHub hanya memeriksa file JS (CSS dan halaman yang berubah tanpa kenaikan versi tetap lolos) dan hanya membandingkan commit terakhir (kiriman berisi beberapa commit tidak diperiksa seluruhnya, termasuk gerbang kunci modul), SELESAI 09-12 (gerbang memeriksa script, CSS, dan halaman; pembanding memakai commit sebelum kiriman dari GitHub; semua halaman di manifest diberi penanda versi; dibuktikan dengan 6 percobaan kesalahan sengaja di salinan terpisah). R112 pemantau produksi belum memeriksa fungsi login baru ipsrs-login dan kueri pemantau tidak ditandai hanya-baca, SELESAI 09-12 (pemeriksaan tanpa mencoba login, kueri hanya-baca). R113 dua peringatan palsu di setiap audit (Array.from dianggap akses database langsung; fungsi pribadi bernama sama di modul berbeda dianggap bentrok), sehingga peringatan sungguhan mudah terlewat, SELESAI 09-12 (hanya nama global sungguhan dan akses tabel berbentuk .from('tabel'); dibuktikan). R114 potret skema database di GitHub (supabase/schema) masih 07-12, belum memuat tabel dan fungsi login 09-12, SELESAI 09-12 (Sync Production Schema dijalankan, hasil diperiksa: semua selisih sesuai migrasi 08-12 penutupan jalur tulis langsung dan migrasi login 09-12, lalu disalin; hanya struktur, tanpa isi data).

Tahap 19 (09-12): S19 pemasangan server dan migrasi hanya menghitung perubahan dari commit terakhir. Kiriman berisi beberapa commit, atau commit lama yang pemasangannya dilewati karena sudah ada commit lebih baru, membuat perubahan fungsi server dan migrasi database bisa tidak pernah terpasang tanpa tanda gagal. SELESAI 09-12 (pembanding sekarang commit yang benar-benar terpasang di produksi, dibaca dari build-info.json, dan hanya bila pemasangan sebelumnya berhasil; bila pembanding tidak pasti, Supabase dipasang seluruhnya; dibuktikan dengan 4 keadaan tiruan; pemasangan pertama dengan cara baru memasang ulang semua fungsi dan menemukan 2 fungsi yang versi produksinya tertinggal dari GitHub sejak 04-11, yaitu lhi-reset-verify dan ipsrs-bulk-provision-once, kini sudah sama). R120 pembacaan build-info.json dari GitHub dijawab 404 sehingga pembanding selalu jatuh ke jalur aman, SELESAI 09-12 (penyebab sebenarnya R121; pembanding diganti ke commit pemasangan terakhir yang berhasil menurut catatan GitHub; dibuktikan dengan 5 keadaan tiruan). R121 fitur bangun otomatis Cloudflare (Workers Builds) tersambung ke repo dan memasang setiap kiriman ke main langsung, 1 sampai 2 menit sebelum gerbang audit selesai: kode tampilan tayang sebelum lolos audit, tetap tayang walau audit gagal, dan selama jeda itu build-info.json hilang (Info Sistem kosong). Bukti: riwayat Cloudflare berisi 2 pemasangan per kiriman, misalnya 09.54 (Cloudflare, audit masih berjalan sampai 09.56) dan 09.57 (GitHub). SELESAI 09-12 atas persetujuan KA (pemicu bangun otomatis Cloudflare tidak dihapus, cabangnya diganti dari main ke pemasangan-hanya-lewat-github-audit; untuk mengembalikan cukup ganti cabangnya ke main; dibuktikan dengan kiriman berikutnya: hanya 1 pemasangan, dari GitHub, setelah audit lolos).

Tahap 20 (09-12): file tes baris 344 sampai 1.343, 52 tes dibaca; tidak ada temuan yang merusak aplikasi. R122 satu tes membuka tampilan aplikasi dua kali (baris ganda setelah fungsi pembuka tampilan), SELESAI 09-12 (dibuang). R123 pemeriksaan tes ketikan Ruang selalu lolos tanpa menguji apa pun, SELESAI 09-12 (dibuang; pemeriksaan posisi kolom yang sungguhan tetap ada). R124 tes simpan laporan memakai jeda tetap 1,2 detik, rawan gagal di mesin lambat dan memperlambat di mesin cepat, SELESAI 09-12 (menunggu tanda selesai dari aplikasi). R125 daftar 12 kategori baku terletak jauh dari tes yang memakainya, dan 15 baris kosong berlebih, SELESAI 09-12 (dirapikan). Catatan tanpa perubahan: 4 tes lain masih memakai jeda tetap 1 sampai 1,2 detik untuk menunggu gulir halaman selesai; tetap dipertahankan karena tidak ada tanda selesai yang bisa ditunggu dan sudah stabil.

Tahap 21 (09-12): sisa file tes (baris 1.344 sampai 1.565, 11 uji), BASELINE_REGISTER, LOCK_REGISTER, REGRESSION_MATRIX, cadangan hotfix 05-12, halaman pengalih GitHub Pages, pengaturan Playwright. Sisa file tes, halaman pengalih, dan pengaturan Playwright bersih; hotfix 05-12 sudah tercatat di migrasi 20261206043000. R126 REGRESSION_MATRIX.yaml tertinggal: 35 dari 54 uji tidak terdaftar, 4 uji yang sudah dibuat masih tertulis PLANNED, SELESAI 09-12 (disusun ulang: 54 uji, 8 pemeriksaan otomatis di luar Playwright, 14 rencana; nama kelompok sama dengan modul di LOCK_REGISTER). R127 LOCK_REGISTER.yaml menunjuk 3 file yang sudah dihapus (laporan-fast-v2.js 4 kali, access-visibility-fix.js 2 kali) dan 45 nama uji yang tidak ada di mana pun, SELESAI 09-12 (file diganti penerusnya, rujukan uji ke id yang ada). R128 tidak ada pemeriksaan yang menjaga kecocokan ketiga hal itu, sehingga bisa tertinggal lagi tanpa ketahuan, SELESAI 09-12 (gerbang audit baru: setiap judul uji harus terdaftar, setiap spec harus ada, setiap rujukan uji dan file kunci harus ada; dibuktikan dengan 4 kesalahan sengaja). R129 BASELINE_REGISTER berisi 3 titik berstatus CURRENT_CONTROL dari 04-10 padahal pemeriksa sudah jauh berubah, SELESAI 09-12 (diubah menjadi REFERENCE; riwayat tetap ada).

Tahap 22 (09-12): 12 migrasi pertama (22-09-2026, baris 1 sampai 950 dari seluruh migrasi). Migrasi yang sudah berjalan tidak diubah; perbaikan lewat skrip atau migrasi baru. Dicek ke produksi (hanya baca): item percobaan Ipal-add sudah terhapus oleh migrasi 02-10; kebijakan akses awal sudah diganti kecuali baca master aktif yang memang dipakai. R130 skrip pemasang migrasi menyebut nama file lama di repo tidak sama dengan produksi, padahal dicek 09-12 sama persis 90 dari 90; selain itu tidak ada pemeriksaan bila database diubah langsung di Supabase di luar GitHub, SELESAI 09-12 (catatan diperbaiki; pemasangan kini berhenti bila produksi memuat migrasi yang tidak ada di GitHub, atau file lama di GitHub belum pernah diterapkan; dibuktikan dengan 4 keadaan tiruan). R131 tabel migration_errors (sisa pindahan data dari Google Sheets) kosong 0 baris dan tidak dipakai kode mana pun, MASUK DAFTAR PEMBERSIHAN PENUTUP (penghapusan tabel tidak bisa dibatalkan, butuh persetujuan KA). Catatan tanpa perubahan: 10 kolom laporan model lama (jadwal_kerja sampai waktu_selesai) masih terisi di 22 dari 3.443 laporan dan masih dibaca server, jadi dipertahankan. R115 komentar usang "Deployment trigger refresh" di gerbang audit, SELESAI 09-12 (dihapus). R116 lima alur kerja lama tanpa file masih terdaftar aktif di GitHub, SELESAI 09-12 (dinonaktifkan, bisa diaktifkan lagi). R117 komentar pembuka file tes menjelaskan fungsi yang salah, SELESAI 09-12 (dipindah ke fungsi yang benar). R118 satu pemeriksaan tes Excel selalu lolos tanpa menguji apa pun (mencari ID yang tidak pernah ada di data uji), SELESAI 09-12 (dibuang; isi ekspor sudah diuji per baris). R119 tes tombol Excel per baris kadang gagal (1 dari 4 putaran penuh) karena tidak memakai tiruan status blokir dan langsung memanggil fungsi tabel, SELESAI 09-12 (pola sama dengan R78; 2 putaran penuh stabil).

| No | Temuan | Status |
|---|---|---|
| R20 | Pustaka Supabase dan grafik tanpa pemeriksaan keaslian file | TERBUKA |
| R12 | Daftar alamat situs yang diizinkan kosong berarti semua situs lolos | TERBUKA |
| R13 | Kode Reset disimpan tanpa garam | TERBUKA |
| R8 | Hak lihat diperiksa satu per satu (lambat) | TERBUKA |
| R9 | Daftar pemeriksaan item dibatasi 300 baris tanpa pemberitahuan | TERBUKA |
| R10 | Nonaktifkan area dan isinya tidak sekaligus | TERBUKA |
| R11 | Tanggal mulai notifikasi ditulis mati | TERBUKA |
| R2 | Nilai bawaan Laporan Tim berbeda antara tampilan dan penegakan | TERBUKA |

## Kelompok 7. Dokumen

| No | Temuan | Status |
|---|---|---|
| B6 | REGRESSION_MATRIX dan LOCK_REGISTER belum memuat uji dan modul baru | TERBUKA |
| B7 | 10 catatan tipe lama di ipsrs-api | TERBUKA |

## Menunggu keputusan atau tindakan KA IPSRS

| No | Yang dibutuhkan | Status |
|---|---|---|
| B3 | Aktifkan perlindungan kata sandi bocor di Supabase | MENUNGGU KA |
| B8 | Tinjau 18 tabel dan 2 schema cadangan pada 13-12-2026 | MENUNGGU KA |
| B9 | Setujui penghapusan 148 branch lama (daftar ditunjukkan dulu) | MENUNGGU KA |
| B10 | Buat aturan proteksi branch main di GitHub | MENUNGGU KA |

## Aturan kerja

1. Kelompok dikerjakan berurutan. Kelompok 2 sampai 6 dikerjakan setelah area kodenya selesai
   diaudit, supaya file yang sama tidak diubah dua kali.
2. Temuan kritis langsung dilaporkan dan ditutup hari itu dengan izin KA IPSRS.
3. Setiap perbaikan: uji otomatis, audit GitHub, riwayat di MASTER_PROJECT.md, dan status di file ini.
