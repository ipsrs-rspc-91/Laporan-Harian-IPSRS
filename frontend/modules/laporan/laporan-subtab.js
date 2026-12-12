/*
 * Modul LAPORAN: sub-tab Laporan Saya, Monitoring Harian, Rekap Bulanan, Daftar Laporan, dan siklus data
 * halaman Laporan (kapan data dimuat ulang). Satu-satunya pemilik keadaan subtab.
 */
// Mode aktif Laporan Saya atau Daftar; dibaca juga oleh laporan-list.js.
let _laporanMode;
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  window.resetLaporanUnfinishedState = resetLaporanUnfinishedState;
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.resetLaporanFilterControls_ = resetLaporanFilterControls_;
  window.goLaporanSubTab = goLaporanSubTab;
  window.invalidateLaporanViews = invalidateLaporanViews;
  window.resetLaporanSubTabCache = resetLaporanSubTabCache;
  window.endLaporanDataCycle_ = endLaporanDataCycle_;
  // ============================================================
  // SUB-TAB HALAMAN LAPORAN (Monitoring Harian / Rekap Bulanan / Daftar Laporan)
  // ============================================================
  const _laporanSubTabLoaded = { monitoring: false, rekap: false, daftar: false, saya: false };
  const _laporanSubTabLoading = { monitoring: false, rekap: false, daftar: false, saya: false };
  _laporanMode = 'saya';

  function setAllSubTabs_(state, value){
    Object.keys(state).forEach(function(k){ state[k] = value; });
  }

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

  function resetLaporanFilterControls_(options){
    const opts = options || {};
    const preserveUnfinished = opts.preserveUnfinished === true;
    // Drill-down Dashboard harus mempertahankan target kategori selama
    // navigasi dan request async Laporan berlangsung. Filter biasa tetap
    // di-reset seperti sebelumnya.
    const dashboardCategoryTarget = getDashboardCategoryTarget_();
    const preserveDashboardCategory = !!dashboardCategoryTarget;

    // Filter petugas Daftar Laporan (pilihan petugas milik panel petugas, modul hak-akses).
    kosongkanPilihanPetugas_();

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

    // Karena navigasi ini tidak selalu memicu event onchange, render ulang
    // data yang sudah ada agar hasil langsung kembali ke kondisi tanpa filter.
    const activeSubTab = document.querySelector('.sub-tab.active')?.dataset?.subtab || '';
    if(activeSubTab === 'monitoring' && Array.isArray(_monData)){
      renderStaffMonitoring();
    }else if((activeSubTab === 'saya' || activeSubTab === 'daftar') && Array.isArray(rawData)){
      applyFilters();
    }
  }

  function goLaporanSubTab(name){
    // Penanda muat hanya untuk 4 subtab milik modul ini. Subtab tambahan (Grafik Cek List) memasang penanda sendiri;
    // dulu ikut memunculkan sekejap "Memuat Laporan Saya" (audit ulang 12-12-2026).
    if(['saya','monitoring','rekap','daftar'].indexOf(name) >= 0 && typeof window.__ipsrsLaporanNavigationStart === 'function') window.__ipsrsLaporanNavigationStart(name);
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

  // Data laporan berubah (simpan atau edit): semua subtab dimuat ulang saat dibuka berikutnya.
  function invalidateLaporanViews(){
    setAllSubTabs_(_laporanSubTabLoaded, false);
  }

  // Akhiri siklus data Laporan: semua subtab dianggap belum dimuat, permintaan yang masih berjalan
  // tidak boleh lagi menulis data, dan simpanan sementara dikosongkan. Dipakai saat meninggalkan
  // halaman Laporan (navigation.js) dan saat masuk lagi dari menu utama.
  function endLaporanDataCycle_(){
    setAllSubTabs_(_laporanSubTabLoaded, false);
    setAllSubTabs_(_laporanSubTabLoading, false);
    window.__IPSRS_LAPORAN_REQUEST_SEQ = (Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || 0) + 1;
    rawData = [];
    if(typeof window.__ipsrsClearLaporanApiCache === 'function') window.__ipsrsClearLaporanApiCache();
  }

  // Satu pintu masuk ke halaman Laporan dari modul lain (10-12-2026). Penanda tujuan dan drill-down Belum Selesai
  // milik modul Laporan; modul lain tidak lagi menulis penanda window.__IPSRS_* sendiri.
  //   tab: 'daftar' untuk membuka Daftar Laporan; selain itu mengikuti bawaan (Laporan Saya).
  //   belumSelesai: true untuk drill-down Belum Selesai dari Dashboard.
  //   kartuDashboard: 'spare' atau 'unit' untuk kartu Spare Part Baru / Unit Baru di Dashboard.
  function bukaLaporan(opsi){
    const o = opsi || {};
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = o.tab === 'daftar' ? 'daftar' : '';
    if(o.belumSelesai === true) window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = true;
    if(o.kartuDashboard === 'spare' || o.kartuDashboard === 'unit'){
      const target = setDashboardCategoryTarget_(o.kartuDashboard);
      // Saringan dipasang sedini mungkin sebelum goPage dan pemuat data berjalan.
      const kategoriEl = document.getElementById('FilterKategori');
      if(kategoriEl) kategoriEl.value = target === 'unit' ? '__DASH_UNIT_BARU__' : '__DASH_SPARE_PART__';
    }
    return goPage('laporan');
  }
  window.bukaLaporan = bukaLaporan;

  // Penanda kartu Dashboard (Spare Part Baru / Unit Baru) milik modul Laporan (dulu di modul Form Input).
  // Disimpan juga di sessionStorage agar bertahan saat halaman dimuat ulang.
  let dashboardCategoryTarget_ = '';
  function getDashboardCategoryTarget_(){
    if(dashboardCategoryTarget_==='spare' || dashboardCategoryTarget_==='unit') return dashboardCategoryTarget_;
    try{
      const stored=sessionStorage.getItem('ipsrs_dashboard_category_target');
      return stored==='spare' || stored==='unit' ? stored : '';
    }catch(e){ return ''; }
  }
  function setDashboardCategoryTarget_(kind){
    const value=kind==='unit' ? 'unit' : 'spare';
    dashboardCategoryTarget_=value;
    try{ sessionStorage.setItem('ipsrs_dashboard_category_target',value); }catch(e){}
    return value;
  }
  function clearDashboardCategoryTarget_(){
    dashboardCategoryTarget_='';
    try{ sessionStorage.removeItem('ipsrs_dashboard_category_target'); }catch(e){}
  }
  window.getDashboardCategoryTarget_ = getDashboardCategoryTarget_;
  window.clearDashboardCategoryTarget_ = clearDashboardCategoryTarget_;

  function kosongkanPilihanPetugas_(){
    if(typeof window.kosongkanPilihanPetugas === 'function') window.kosongkanPilihanPetugas();
    else{ const sel = document.getElementById('adminStaffSelect'); if(sel) sel.value = ''; }
  }

  function resetLaporanSubTabCache(){
    // Masuk dari menu utama selalu memulai siklus data baru.
    endLaporanDataCycle_();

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
