// Data bersama modul ini (dipakai file lain), tetap di lingkup global.
let SPMU_STATE;
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.handleKategoriChange = handleKategoriChange;
  window.isSparePartReportCategory_ = isSparePartReportCategory_;
  window.isUnitBaruReportCategory_ = isUnitBaruReportCategory_;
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
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
  // ============================================================
  // TAMBAH KATEGORI BARU (dipicu memilih "+ Tambah Kategori Baru" di select Kategori)
  // ============================================================
  function handleKategoriChange(){
    const sel = document.getElementById('Kategori');
    if(sel.value === ADD_NEW_VALUE){
      sel.value = ''; // select dikembalikan ke kosong SEBELUM modal dibuka
      syncSparePartSection();
      openTambahKategoriModal();
      return;
    }
    syncSparePartSection();

    // Posisi tombol Simpan ditangani terpusat oleh event change/focusin
    // agar tidak ada dua timer scroll yang berjalan bersamaan.
  }

  function isSparePartReportCategory_(value){
    const normalized = String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
    return [
      'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
      'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
      'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
      // Historical aliases: keep old reports valid without exposing duplicate UI choices.
      'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL',
      'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL',
      'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL'
    ].includes(normalized);
  }

  function isUnitBaruReportCategory_(value){
    const normalized = String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
    return normalized === 'PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT';
  }

  function openDashboardNewCategory(kind){
    const target=setDashboardCategoryTarget_(kind);
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = '';

    // Set filter sedini mungkin sebelum goPage()/loader async berjalan.
    const kategoriEl = document.getElementById('FilterKategori');
    if(kategoriEl) kategoriEl.value = target==='unit' ? '__DASH_UNIT_BARU__' : '__DASH_SPARE_PART__';

    goPage('laporan');
  }

  function getDashboardCategoryTarget_(){
    const live=window.__IPSRS_DASHBOARD_CATEGORY_TARGET;
    if(live==='spare' || live==='unit') return live;
    try{
      const stored=sessionStorage.getItem('ipsrs_dashboard_category_target');
      return stored==='spare' || stored==='unit' ? stored : '';
    }catch(e){ return ''; }
  }

  function setDashboardCategoryTarget_(kind){
    const value=kind==='unit' ? 'unit' : 'spare';
    window.__IPSRS_DASHBOARD_CATEGORY_TARGET=value;
    try{ sessionStorage.setItem('ipsrs_dashboard_category_target',value); }catch(e){}
    return value;
  }

  function clearDashboardCategoryTarget_(){
    window.__IPSRS_DASHBOARD_CATEGORY_TARGET='';
    try{ sessionStorage.removeItem('ipsrs_dashboard_category_target'); }catch(e){}
  }

  function isSparePartRequiredCategory(value){
    const normalized = String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
    return new Set([
      'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
      'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
      'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
      // Historical aliases: keep old reports valid without exposing duplicate UI choices.
      'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL',
      'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL',
      'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL',
      'PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT'
    ]).has(normalized);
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
  SPMU_STATE = {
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
