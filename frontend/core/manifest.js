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
      loginScreen: 'pages/Page_Login.html',
      'page-input': 'pages/Page_Input.html?v=20261010-EDIT-COLORS1'
    },
    deferred: {
      'page-dashboard': 'pages/Page_Dashboard.html',
      'page-laporan': 'pages/Page_Laporan.html',
      'page-online': 'pages/Page_Online.html'
    }
  },
  // Wajib dimuat berurutan sebelum aplikasi dianggap siap.
  scripts: [
    { module: 'master-data', src: 'modules/master-data/static-data.js?v=20261206-MODUL4' },
    { module: 'core', src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.min.js' },
    { module: 'core', src: 'core/config.js?v=20260928-AUDITTOTAL3' },
    { module: 'core', src: 'core/hooks.js?v=20261206-MODUL4' },
    { module: 'lhi-disiplin', src: 'modules/lhi-disiplin/form-blok.js?v=20261206-MODUL4' },
    // Bagian aplikasi utama (dulu app.js), urutan WAJIB dipertahankan; core/init.js paling akhir.
    { module: 'core', src: 'core/app-core.js?v=20261208-MODUL5' },
    { module: 'auth', src: 'modules/auth/auth.js?v=20261208-MODUL5' },
    { module: 'core', src: 'core/navigation.js?v=20261208-MODUL5' },
    { module: 'monitoring-petugas', src: 'modules/monitoring-petugas/monitoring-petugas.js?v=20261208-MODUL1' },
    { module: 'core', src: 'core/periode.js?v=20261208-MODUL5' },
    { module: 'laporan-input', src: 'modules/laporan-input/area-kategori-picker.js?v=20261206-MODUL4' },
    { module: 'laporan-input', src: 'modules/laporan-input/kategori-spmu.js?v=20261206-MODUL4' },
    { module: 'laporan-input', src: 'modules/laporan-input/form-input-ui.js?v=20261208-MODAL1' },
    { module: 'laporan-input', src: 'modules/laporan-input/form-input-layout.js?v=20261207-SIMPAN1' },
    { module: 'master-data', src: 'modules/master-data/tambah-master.js?v=20261206-MODUL4' },
    { module: 'laporan-input', src: 'modules/laporan-input/laporan-input.js?v=20261208-MODUL5' },
    { module: 'laporan', src: 'modules/laporan/laporan-list.js?v=20261208-MODUL5' },
    { module: 'laporan', src: 'modules/laporan/laporan-subtab.js?v=20261208-MODUL5' },
    { module: 'monitoring', src: 'modules/monitoring/monitoring.js?v=20261208-LIBUR1' },
    { module: 'rekap', src: 'modules/rekap/rekap.js?v=20261208-LIBUR1' },
    { module: 'laporan-input', src: 'modules/laporan-input/riwayat-edit.js?v=20261206-MODUL4' },
    { module: 'hak-akses', src: 'modules/hak-akses/admin-petugas.js?v=20261206-MODUL4' },
    { module: 'dashboard', src: 'modules/dashboard/dashboard.js?v=20261208-MODUL5' },
    { module: 'sistem-info', src: 'modules/sistem-info/system-info.js?v=20261208-MODUL5' },
    { module: 'core', src: 'core/init.js?v=20261206-SPLIT1' },
    { module: 'master-data', src: 'modules/master-data/master-item-review.js?v=20261013-MASTER-ITEM-REVIEW2' },
    { module: 'master-data', src: 'modules/master-data/master-data-management.js?v=20261013-FILTER-LABEL1' },
    { module: 'kategori', src: 'modules/kategori/kategori-modal.js?v=20261013-ITEM-MODAL-ANDROID-FIX8' },
    { module: 'laporan-input', src: 'modules/laporan-input/required-fields-ui.js?v=20261012-FIELD-COLOR-FIX1' },
    { module: 'hak-akses', src: 'modules/hak-akses/access-control.js?v=20261207-SEKSI1' },
    { module: 'hak-akses', src: 'modules/hak-akses/access-policy-ui.js?v=20261206-HOOKS1' },
    { module: 'auth', src: 'modules/auth/login-fast.js?v=20261206-HOOKS1' },
    { module: 'lhi-disiplin', src: 'modules/lhi-disiplin/lhi-discipline-notifications.js?v=20261206-HOOKS1' },
    { module: 'laporan', src: 'modules/laporan/old-report-reminder.js?v=20261207-SCROLL1' },
    { module: 'dashboard', src: 'modules/dashboard/dashboard-loading-v2.js?v=20261206-HOOKS1' },
    { module: 'hak-akses', src: 'modules/hak-akses/access-visibility-fix.js?v=20261206-HOOKS1' },
    { module: 'laporan', src: 'modules/laporan/laporan-fast-v2.js?v=20261206-HOOKS1' },
    { module: 'laporan', src: 'modules/laporan/laporan-loading-state.js?v=20261206-MODUL4' },
    { module: 'cadangan', src: 'modules/cadangan/cadangan.js?v=20261206-CADANGAN1' }
  ],
  // Dimuat setelah halaman tertunda mulai dipasang; kegagalan tidak menghentikan aplikasi.
  optional: [
    { module: 'laporan', src: 'modules/laporan/export-laporan-excel.js?v=20261207-TGL1', tag: 'IPSRS_EXCEL_EXPORT' },
    { module: 'laporan-input', src: 'modules/laporan-input/lhi-draft-autosave.js?v=20261208-KOTAK1', tag: 'LHI_DRAFT' }
  ],
  // Pustaka grafik untuk Dashboard, dimuat paling akhir.
  chart: 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js'
};
