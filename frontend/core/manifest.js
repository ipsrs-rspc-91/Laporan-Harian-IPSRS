/*
 * Daftar resmi halaman dan modul aplikasi LHI (satu-satunya tempat mendaftarkan file).
 * Urutan pada `scripts` adalah urutan eksekusi. Setiap file lokal WAJIB memakai penanda
 * versi ?v=YYYYMMDD-NAMA dan versinya dinaikkan setiap kali isi file berubah.
 * Menambah modul baru: buat folder frontend/modules/<nama-modul>/, lalu daftarkan
 * file-nya di sini (bagian `scripts` atau `optional`). Lihat MASTER_PROJECT.md.
 */
window.IPSRS_MANIFEST = {
  pages: {
    initial: {
      loginScreen: 'pages/Page_Login.html?v=20261209-T18',
      'page-input': 'pages/Page_Input.html?v=20261210-KAT12'
    },
    deferred: {
      'page-dashboard': 'pages/Page_Dashboard.html?v=20261210-CU2',
      'page-laporan': 'pages/Page_Laporan.html?v=20261210-LIBUR3',
      'page-online': 'pages/Page_Online.html?v=20261210-RAPI1'
    }
  },
  // Wajib dimuat berurutan sebelum aplikasi dianggap siap.
  scripts: [
    // Temuan R20 (cek ulang 10-12-2026): pustaka dari CDN wajib diperiksa keasliannya (SRI). File .min.js tidak ada di
    // paket npm 2.116.0 (dibuat sendiri oleh jsDelivr dan bisa berubah), jadi dipakai file asli paket yang sudah ringkas.
    // Sidik jari dihitung dari paket npm resmi; bila versi pustaka diganti, sidik jari wajib dihitung ulang.
    { module: 'core', src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.js', integrity: 'sha384-iLddHTLokph6Omwoyid4XKxHaWa6w41BnoEj0q5oOrzmYPpHIKt1wyjReA7s//pP' },
    { module: 'core', src: 'core/config.js?v=20261209-LOGIN2' },
    { module: 'core', src: 'core/hooks.js?v=20261212-ANTRE1' },
    { module: 'lhi-disiplin', src: 'modules/lhi-disiplin/form-blok.js?v=20261210-RAPI1' },
    // Bagian aplikasi utama (dulu app.js), urutan WAJIB dipertahankan; core/init.js paling akhir.
    { module: 'core', src: 'core/app-core.js?v=20261210-POS1' },
    { module: 'auth', src: 'modules/auth/auth.js?v=20261210-CU1' },
    { module: 'core', src: 'core/navigation.js?v=20261210-POS1' },
    { module: 'monitoring-petugas', src: 'modules/monitoring-petugas/monitoring-petugas.js?v=20261210-LIBUR1' },
    { module: 'core', src: 'core/periode.js?v=20261210-RAPI2' },
    { module: 'laporan-input', src: 'modules/laporan-input/area-kategori-picker.js?v=20261210-POS1' },
    { module: 'laporan-input', src: 'modules/laporan-input/kategori-spmu.js?v=20261210-POS1' },
    { module: 'laporan-input', src: 'modules/laporan-input/form-input-ui.js?v=20261210-RAPI1' },
    { module: 'laporan-input', src: 'modules/laporan-input/keyboard-scroll.js?v=20261209-T10' },
    { module: 'master-data', src: 'modules/master-data/tambah-master.js?v=20261210-POS1' },
    { module: 'laporan-input', src: 'modules/laporan-input/laporan-input.js?v=20261212-CL19' },
    { module: 'laporan', src: 'modules/laporan/kartu-laporan.js?v=20261210-RAPI2' },
    { module: 'laporan', src: 'modules/laporan/laporan-list.js?v=20261210-POS1' },
    { module: 'laporan', src: 'modules/laporan/laporan-subtab.js?v=20261210-POS1' },
    { module: 'monitoring', src: 'modules/monitoring/monitoring.js?v=20261210-LIBUR3' },
    { module: 'rekap', src: 'modules/rekap/rekap.js?v=20261210-LIBUR3' },
    { module: 'laporan-input', src: 'modules/laporan-input/riwayat-edit.js?v=20261209-T13' },
    { module: 'hak-akses', src: 'modules/hak-akses/admin-petugas.js?v=20261210-POS1' },
    { module: 'dashboard', src: 'modules/dashboard/dashboard.js?v=20261210-LIBUR3' },
    { module: 'sistem-info', src: 'modules/sistem-info/system-info.js?v=20261209-T17' },
    { module: 'core', src: 'core/init.js?v=20261210-POS1' },
    { module: 'master-data', src: 'modules/master-data/master-item-review.js?v=20261210-CU2' },
    { module: 'master-data', src: 'modules/master-data/master-data-management.js?v=20261210-RAPI2' },
    { module: 'kategori', src: 'modules/kategori/kategori-modal.js?v=20261210-KAT12B' },
    { module: 'laporan-input', src: 'modules/laporan-input/required-fields-ui.js?v=20261209-T13' },
    { module: 'hak-akses', src: 'modules/hak-akses/access-control.js?v=20261210-MU1' },
    { module: 'hak-akses', src: 'modules/hak-akses/access-policy-ui.js?v=20261208-T8' },
    { module: 'auth', src: 'modules/auth/login-fast.js?v=20261210-X4' },
    { module: 'lhi-disiplin', src: 'modules/lhi-disiplin/lhi-discipline-notifications.js?v=20261212-ANTRE1' },
    { module: 'laporan', src: 'modules/laporan/old-report-reminder.js?v=20261212-ANTRE1' },
    { module: 'dashboard', src: 'modules/dashboard/dashboard-loading-v2.js?v=20261210-POS1' },
    { module: 'laporan', src: 'modules/laporan/laporan-loading-state.js?v=20261210-RAPI1' },
    { module: 'cadangan', src: 'modules/cadangan/cadangan.js?v=20261212-ANTRE1' },
    { module: 'modul-uji', src: 'modules/modul-uji/modul-uji.js?v=20261212-AUD1' },
    { module: 'cek-list-utilitas', src: 'modules/cek-list-utilitas/cek-list-utilitas.js?v=20261212-ANTRE1' },
    { module: 'cek-list-utilitas', src: 'modules/cek-list-utilitas/cek-list-grafik.js?v=20261212-AUD1' }
  ],
  // Dimuat setelah halaman tertunda mulai dipasang; kegagalan tidak menghentikan aplikasi.
  optional: [
    { module: 'laporan', src: 'modules/laporan/export-laporan-excel.js?v=20261210-JA1', tag: 'IPSRS_EXCEL_EXPORT' },
    { module: 'laporan-input', src: 'modules/laporan-input/lhi-draft-autosave.js?v=20261210-KAT12', tag: 'LHI_DRAFT' },
    { module: 'jejak-audit', src: 'modules/jejak-audit/jejak-audit.js?v=20261210-RAPI2', tag: 'JEJAK_AUDIT' }
  ],
  // Pustaka grafik untuk Dashboard, dimuat paling akhir.
  // Dari salinan paket npm chart.js 4.4.0 agar sidik jarinya dapat dibuktikan (R20).
  chart: { src: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.js', integrity: 'sha384-FcQlsUOd0TJjROrBxhJdUhXTUgNJQxTMcxZe6nHbaEfFL1zjQ+bq/uRoBQxb0KMo' }
};
