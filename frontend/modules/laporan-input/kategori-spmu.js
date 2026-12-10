// Fungsi di file ini pribadi milik modul; yang dipakai file lain diekspor lewat window di bawah.
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.handleKategoriChange = handleKategoriChange;
  window.isSparePartReportCategory_ = isSparePartReportCategory_;
  window.isUnitBaruReportCategory_ = isUnitBaruReportCategory_;
  window.isPenggantianCategory_ = isPenggantianCategory_;
  window.openDashboardNewCategory = openDashboardNewCategory;
  window.getDashboardCategoryTarget_ = getDashboardCategoryTarget_;
  window.clearDashboardCategoryTarget_ = clearDashboardCategoryTarget_;
  window.getSparePartUnitKind_ = getSparePartUnitKind_;
  window.getSpmuModalKind_ = getSpmuModalKind_;
  window.resetSpmuState_ = resetSpmuState_;
  window.getSpmuSide_ = getSpmuSide_;
  window.captureSpmuModalState_ = captureSpmuModalState_;
  window.loadSpmuModalState_ = loadSpmuModalState_;
  window.isSpmuSideComplete_ = isSpmuSideComplete_;
  window.getSpmuPayload_ = getSpmuPayload_;
/*
 * Modul FORM INPUT: perubahan kategori, target kategori Dashboard, status SPMU (spare part / material / unit).
 * Satu-satunya daftar kategori penggantian di tampilan (09-12-2026). Daftar yang sama di server:
 * supabase/functions/ipsrs-api/lib/kategori.ts (MATERIAL_UNIT_REQUIRED_CATEGORIES).
 * Keadaan SPMU dibagikan ke file lain lewat window.__IPSRS_SPMU_STATE.
 */
  // ============================================================
  // PERUBAHAN KATEGORI (kategori baku dikunci; tidak ada pilihan tambah kategori baru)
  // ============================================================
  function handleKategoriChange(){
    // Posisi tombol Simpan ditangani terpusat oleh event change/focusin (keyboard-scroll.js).
    syncSparePartSection();
  }

  // Kategori yang mewajibkan data SPARE PART / MATERIAL. Tiga nama lama (tanpa "/ UNIT") tetap
  // dikenali agar laporan lama terbaca, walau tidak lagi ditawarkan sebagai pilihan.
  const KATEGORI_PENGGANTIAN_SPARE_ = new Set([
    'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
    'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
    'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
    'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL',
    'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL',
    'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL'
  ]);
  const KATEGORI_PENGGANTIAN_UNIT_ = 'PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT';

  function normalizeKategori_(value){
    return String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
  }

  function isSparePartReportCategory_(value){
    return KATEGORI_PENGGANTIAN_SPARE_.has(normalizeKategori_(value));
  }

  function isUnitBaruReportCategory_(value){
    return normalizeKategori_(value) === KATEGORI_PENGGANTIAN_UNIT_;
  }

  // Kategori yang mewajibkan data SPARE PART / MATERIAL / UNIT (dipakai validasi simpan dan tanda wajib isi).
  function isPenggantianCategory_(value){
    return isSparePartReportCategory_(value) || isUnitBaruReportCategory_(value);
  }

  function openDashboardNewCategory(kind){
    const target=setDashboardCategoryTarget_(kind);

    // Set filter sedini mungkin sebelum goPage()/loader async berjalan.
    const kategoriEl = document.getElementById('FilterKategori');
    if(kategoriEl) kategoriEl.value = target==='unit' ? '__DASH_UNIT_BARU__' : '__DASH_SPARE_PART__';

    if(typeof window.bukaLaporan === 'function') window.bukaLaporan({});
    else goPage('laporan');
  }

  // Target kategori dari kartu Dashboard; disimpan juga di sessionStorage agar bertahan saat halaman dimuat ulang.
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

  function getSparePartUnitKind_(){
    return String(document.getElementById('SparePartUnitKind')?.value || '').trim().toUpperCase();
  }

  function getSparePartUnitStatus_(){
    return String(document.getElementById('SparePartUnitStatus')?.value || '').trim().toUpperCase();
  }

  // Modal title is the authoritative side selector at save time.
  // This prevents a stale/incorrect hidden kind from sending SPARE PART /
  // MATERIAL data into the UNIT state.
  function getSpmuModalKind_(){
    const title=String(document.getElementById('spmuModalTitle')?.textContent || '').trim().toUpperCase();
    if(title === 'UNIT') return 'UNIT';
    if(title === 'SPARE PART / MATERIAL') return 'SPARE PART / MATERIAL';
    return getSparePartUnitKind_();
  }

  // SPMU v15: UNIT dan SPARE PART/MATERIAL adalah dua sisi independen.
  // Masing-masing menyimpan 4 field sendiri. Modal yang sama hanya menjadi
  // editor untuk sisi yang sedang diklik.
  const SPMU_STATE = {
    UNIT: {status:'', name:'', type:'', qty:''},
    'SPARE PART / MATERIAL': {status:'', name:'', type:'', qty:''}
  };
  window.__IPSRS_SPMU_STATE = SPMU_STATE;

  function resetSpmuState_(){
    SPMU_STATE.UNIT={status:'',name:'',type:'',qty:''};
    SPMU_STATE['SPARE PART / MATERIAL']={status:'',name:'',type:'',qty:''};
    const ids=['SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah'];
    ids.forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    updateSparePartToggleStatus();
  }

  function getSpmuSide_(kind){
    return SPMU_STATE[kind==='UNIT'?'UNIT':'SPARE PART / MATERIAL'];
  }

  function captureSpmuModalState_(){
    const kind=getSparePartUnitKind_();
    if(kind!=='UNIT' && kind!=='SPARE PART / MATERIAL') return;
    const side=getSpmuSide_(kind);
    side.status=getSparePartUnitStatus_();
    side.name=String(document.getElementById('SparePartUnit')?.value||'').trim();
    side.type=String(document.getElementById('Type')?.value||'').trim();
    side.qty=String(document.getElementById('Jumlah')?.value||'').trim();
  }

  function loadSpmuModalState_(kind){
    const side=getSpmuSide_(kind);
    const status=document.getElementById('SparePartUnitStatus');
    const name=document.getElementById('SparePartUnit');
    const type=document.getElementById('Type');
    const qty=document.getElementById('Jumlah');
    if(status)status.value=side.status||'';
    if(name)name.value=side.name||'';
    if(type)type.value=side.type||'';
    if(qty)qty.value=side.qty||'';
  }

  function isSpmuSideComplete_(side){
    return !!(side && side.status && side.name && side.type && String(side.qty).trim());
  }

  function getSpmuPayload_(){
    const unit=getSpmuSide_('UNIT');
    const spare=getSpmuSide_('SPARE PART / MATERIAL');
    const unitComplete=isSpmuSideComplete_(unit);
    const spareComplete=isSpmuSideComplete_(spare);
    const legacyKind=unitComplete && !spareComplete
      ? 'UNIT'
      : spareComplete && !unitComplete
        ? 'SPARE PART / MATERIAL'
        : '';
    const legacy=legacyKind==='UNIT'?unit:legacyKind==='SPARE PART / MATERIAL'?spare:null;
    return {
      UnitStatus:unitComplete?unit.status:'',
      UnitName:unitComplete?unit.name:'',
      UnitType:unitComplete?unit.type:'',
      UnitJumlah:unitComplete?unit.qty:'',
      SparePartMaterialStatus:spareComplete?spare.status:'',
      SparePartMaterial:spareComplete?spare.name:'',
      SparePartMaterialType:spareComplete?spare.type:'',
      SparePartMaterialJumlah:spareComplete?spare.qty:'',
      // Legacy contract remains populated when exactly one side is used.
      // Bila dua sisi terisi, data lengkap memakai field dual-side di atas.
      SparePartUnitKind:legacyKind,
      SparePartUnitStatus:legacy?.status||'',
      SparePartUnit:legacy?.name||'',
      Type:legacy?.type||'',
      Jumlah:legacy?.qty||''
    };
  }

})();
