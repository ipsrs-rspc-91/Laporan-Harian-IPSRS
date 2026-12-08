/*
 * Modul LAPORAN: sub-tab Laporan Saya, Monitoring Harian, Rekap Bulanan, Daftar Laporan.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Data bersama modul ini (dipakai file lain), tetap di lingkup global.
let _laporanSubTabLoaded;
let _laporanSubTabLoading;
let _laporanMode;
let _laporanPageInitialized;
let _laporanNeedsRefresh;
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  window.resetLaporanUnfinishedState = resetLaporanUnfinishedState;
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.resetLaporanFilterControls_ = resetLaporanFilterControls_;
  window.goLaporanSubTab = goLaporanSubTab;
  window.invalidateLaporanViews = invalidateLaporanViews;
  window.resetLaporanSubTabCache = resetLaporanSubTabCache;
  // ============================================================
  // SUB-TAB HALAMAN LAPORAN (Monitoring Harian / Rekap Bulanan / Daftar Laporan)
  // ============================================================
  _laporanSubTabLoaded = { monitoring: false, rekap: false, daftar: false, saya: false };
  _laporanSubTabLoading = { monitoring: false, rekap: false, daftar: false, saya: false };
  _laporanMode = 'saya';

  function loadLaporanSubTabOnce_(name, loader){
    if(_laporanSubTabLoaded[name] || _laporanSubTabLoading[name]) return;
    _laporanSubTabLoading[name] = true;
    let result;
    try{
      result = loader();
    }catch(err){
      _laporanSubTabLoading[name] = false;
      throw err;
    }
    if(result && typeof result.then === 'function'){
      result.then(function(ok){
        _laporanSubTabLoaded[name] = (ok !== false);
      },function(){
        _laporanSubTabLoaded[name] = false;
      }).finally(function(){
        _laporanSubTabLoading[name] = false;
      });
    }else{
      _laporanSubTabLoaded[name] = (result !== false);
      _laporanSubTabLoading[name] = false;
    }
  }
  // Laporan tidak perlu mengulang request setiap kali user bolak-balik menu.
  // Refresh hanya dipaksa saat pertama dibuka atau setelah data laporan berubah.
  _laporanPageInitialized = false;
  _laporanNeedsRefresh = false;

  function resetLaporanFilterControls_(options){
    const opts = options || {};
    const preserveUnfinished = opts.preserveUnfinished === true;
    // Drill-down Dashboard harus mempertahankan target kategori selama
    // navigasi dan request async Laporan berlangsung. Filter biasa tetap
    // di-reset seperti sebelumnya.
    const dashboardCategoryTarget = getDashboardCategoryTarget_();
    const preserveDashboardCategory = !!dashboardCategoryTarget;

    // Filter petugas Daftar Laporan.
    adminSelectedStaffId = '';
    const adminStaff = document.getElementById('adminStaffSelect');
    if(adminStaff) adminStaff.value = '';

    // Filter Daftar/Laporan Saya.
    const reportFilterIds = [
      'FilterKategori',
      'FilterArea',
      'FilterBidang',
      'FilterCari'
    ];
    reportFilterIds.forEach(id => {
      const el = document.getElementById(id);
      if(!el) return;
      if(id === 'FilterKategori' && preserveDashboardCategory) return;
      el.value = '';
    });

    // Pastikan nilai target benar-benar terpasang setelah reset filter.
    // Ini membuat drill-down tetap deterministik walaupun reset dipanggil
    // lebih dari sekali selama perpindahan SPA.
    if(preserveDashboardCategory){
      const kategoriEl = document.getElementById('FilterKategori');
      if(kategoriEl){
        kategoriEl.value = dashboardCategoryTarget === 'unit'
          ? '__DASH_UNIT_BARU__'
          : '__DASH_SPARE_PART__';
      }
    }
    const statusEl = document.getElementById('FilterStatus');
    if(statusEl) statusEl.value = preserveUnfinished ? '__BELUM_SELESAI__' : '';

    // Filter Monitoring Harian.
    ['MonFilterStatus','MonFilterBidang','MonFilterCari'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.value = '';
    });

    // Filter petugas Dashboard.
    const dashStaff = document.getElementById('DashStaff');
    if(dashStaff) dashStaff.value = '';

    // Karena navigasi ini tidak selalu memicu event onchange, render ulang
    // data yang sudah ada agar hasil langsung kembali ke kondisi tanpa filter.
    const activeSubTab = document.querySelector('.sub-tab.active')?.dataset?.subtab || '';
    if(activeSubTab === 'monitoring' && Array.isArray(_monData)){
      renderStaffMonitoring();
    }else if((activeSubTab === 'saya' || activeSubTab === 'daftar') && Array.isArray(rawData)){
      applyFilters();
    }
  }

  // Public helper for the Refresh button: reuse the canonical filter reset
  // while preserving special Dashboard drill-down constraints.
  window.__ipsrsResetLaporanFilters = resetLaporanFilterControls_;

  function goLaporanSubTab(name){
    const loadingName = (name === 'monitoring' || name === 'rekap') ? name : (name === 'daftar' ? 'daftar' : 'saya');
    if(typeof window.__ipsrsLaporanNavigationStart === 'function') window.__ipsrsLaporanNavigationStart(loadingName);
    const finishNavigationLoading = function(){
      if(typeof window.__ipsrsLaporanNavigationDone === 'function') window.__ipsrsLaporanNavigationDone();
    };
    // Klik manual menu/submenu Laporan selalu menjadi titik reset filter.
    // Drill-down Dashboard dikecualikan hanya selama navigasi internal.
    const internalNav = window.__IPSRS_LAPORAN_INTERNAL_NAV === true;
    if(!internalNav){
      resetLaporanUnfinishedState();
    }
    const panelName = (name === 'saya' || name === 'daftar') ? 'daftar' : name;
    document.querySelectorAll('.sub-tab-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById('subtab-' + panelName).classList.remove('hidden');
    document.querySelectorAll('.sub-tab').forEach(b => b.classList.toggle('active', b.dataset.subtab === name));

    // Reset dilakukan setelah panel tujuan aktif supaya data yang sudah
    // termuat langsung dirender ulang tanpa filter lama.
    resetLaporanFilterControls_({
      preserveUnfinished: internalNav && window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN === true
    });

    if(name === 'saya' || name === 'daftar'){
      // Laporan Saya dan Daftar Laporan memakai panel DOM yang sama serta rawData
      // yang sama. Karena itu cache "sudah pernah dimuat" tidak cukup: ketika
      // user berpindah 6 -> 309 -> kembali Saya, rawData sudah berisi dataset
      // Daftar. Paksa dataset dimuat ulang setiap kali MODE berubah.
      const previousMode = _laporanMode;
      const modeChanged = previousMode !== name;
      _laporanMode = name;

      if(modeChanged){
        _laporanSubTabLoaded[name] = false;
        _laporanSubTabLoading[name] = false;
        window.__IPSRS_LAPORAN_REQUEST_SEQ =
          (Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || 0) + 1;
        rawData = [];
      }

      const staffPanel = document.getElementById('adminStaffPanel');
      if(staffPanel) staffPanel.classList.toggle('hidden', name !== 'daftar');

      // Jika mode baru belum dimuat pada siklus ini, ambil dataset yang sesuai.
      if(!_laporanSubTabLoaded[name] && !_laporanSubTabLoading[name]){
        // Panel petugas hanya diperlukan pada Daftar Laporan. Jangan panggil
        // apiListStaff saat login karena itu menambah waktu tunggu awal.
        if(name === 'daftar') loadAdminStaffListIfNeeded();
        loadLaporanSubTabOnce_(name, loadReportsBySelectedMonth);
      }
      requestAnimationFrame(function(){
        if(!_laporanSubTabLoading[name]) finishNavigationLoading();
      });
      return;
    }
    if(name === 'monitoring'){
      loadLaporanSubTabOnce_(name, loadStaffMonitoring);
    }else if(name === 'rekap'){
      loadLaporanSubTabOnce_(name, loadMonthlyRecap);
    }
    requestAnimationFrame(function(){
      // Jika loader data sedang berjalan, biarkan request-level loader yang menutup overlay.
      // Jika data sudah cached/tidak ada request, tutup setelah panel sempat dirender.
      if(!_laporanSubTabLoading[name]) finishNavigationLoading();
    });
  }

  function invalidateLaporanViews(){
    _laporanSubTabLoaded.monitoring = false;
    _laporanSubTabLoaded.rekap = false;
    _laporanSubTabLoaded.daftar = false;
    _laporanSubTabLoaded.saya = false;
    _laporanNeedsRefresh = true;
  }

  function resetLaporanSubTabCache(){
    _laporanNeedsRefresh = false;
    _laporanSubTabLoaded.monitoring = false;
    _laporanSubTabLoaded.rekap = false;
    _laporanSubTabLoaded.daftar = false;
    _laporanSubTabLoaded.saya = false;
    // Masuk dari menu utama selalu memulai siklus request baru.
    // Request lama yang masih berjalan tidak boleh menghalangi request tujuan.
    _laporanSubTabLoading.monitoring = false;
    _laporanSubTabLoading.rekap = false;
    _laporanSubTabLoading.daftar = false;
    _laporanSubTabLoading.saya = false;
    window.__IPSRS_LAPORAN_REQUEST_SEQ =
      (Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || 0) + 1;
    rawData = [];

    // Default normal tetap Laporan Saya. Namun drill-down dari Dashboard
    // Belum Selesai secara eksplisit meminta Daftar Laporan agar sumber data
    // mencakup seluruh petugas sesuai hak akses backend.
    const categoryTarget = getDashboardCategoryTarget_();
    const drilldownTarget = categoryTarget
      ? 'daftar'
      : (window.__IPSRS_DASHBOARD_UNFINISHED_TARGET === 'daftar' ? 'daftar' : 'saya');
    _laporanMode = drilldownTarget;
    window.__IPSRS_LAPORAN_INTERNAL_NAV = true;
    try{
      goLaporanSubTab(drilldownTarget);
    }finally{
      window.__IPSRS_LAPORAN_INTERNAL_NAV = false;
    }

    // Target kategori Dashboard dibersihkan setelah data Laporan selesai dimuat.
    // Jangan dibersihkan di sini karena loadReportsBySelectedMonth() berjalan async.
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = '';
  }


  // Dipindah dari core/app-core.js 08-12-2026 (isi tidak diubah).
  function resetLaporanUnfinishedState(){
    // Kembali ke keadaan normal: semua laporan, tanpa filter drill-down.
    clearDashboardCategoryTarget_();
    window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = false;
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = '';
    window.__IPSRS_DAFTAR_UNFINISHED_DRILLDOWN = false;
    window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN = false;
    const statusEl = document.getElementById('FilterStatus');
    if(statusEl) statusEl.value = '';
  }
})();
