/* Modul FORM INPUT: tanda wajib isi (garis merah) dan warna kolom (kuning saat diisi, hijau setelah terisi).
 * Hanya tampilan: tidak mengubah validasi, data yang dikirim, atau server.
 */
(function(){
  'use strict';

  const DYNAMIC_IDS = ['SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah'];

  function fieldBox(id){
    const el = document.getElementById(id);
    if(!el) return null;
    // Tanggal dan Pukul tersembunyi; yang terlihat adalah satu kotak tanggal-waktu.
    if(id === 'Tanggal' || id === 'Pukul'){
      return document.getElementById('TanggalWaktuDisplay');
    }
    if(id === 'Status'){
      return document.querySelector('#page-input .status-choice-group');
    }
    return el;
  }

  // Mutasi DOM hanya dilakukan bila nilai benar-benar berubah.
  function setClass(el, name, on){
    if(!el || !el.classList) return;
    const shouldHave = !!on;
    if(el.classList.contains(name) !== shouldHave){
      el.classList.toggle(name, shouldHave);
    }
  }

  function setAttr(el, name, value){
    if(el && el.getAttribute(name) !== String(value)){
      el.setAttribute(name, String(value));
    }
  }

  function setRequiredVisual(id, required){
    const el = fieldBox(id);
    if(!el) return;
    setClass(el, 'ipsrs-required-field', required);
    setAttr(el, 'aria-required', required ? 'true' : 'false');

    if(id === 'AreaKerja'){
      const picker = document.getElementById('areaKerjaPicker');
      if(picker) setClass(picker, 'ipsrs-required-field', required);
    }
    if(id === 'Kategori'){
      // #Kategori adalah select native tersembunyi; border merah wajib
      // dipasang pada tombol picker yang benar-benar terlihat.
      const picker = document.getElementById('KategoriModalTrigger');
      if(picker) setClass(picker, 'ipsrs-required-field', required);
    }

    // Tanggal dan Pukul tersembunyi; tandanya dipasang pada judul kotak tanggal-waktu (#TanggalWaktuLabel).
    // Audit ulang 12-12-2026: dulu dicari label[for="Tanggal"] yang tidak ada, sehingga tanda * tidak pernah tampil.
    const label = (id === 'Tanggal' || id === 'Pukul')
      ? document.getElementById('TanggalWaktuLabel')
      : document.querySelector('label[for="' + id + '"]');
    if(label) setClass(label, 'ipsrs-required-label', required);
  }

  function isReplacementCategory(){
    const sel = document.getElementById('Kategori');
    const value = sel ? String(sel.value || '').trim() : '';

    // Daftar kategori penggantian satu di kategori-spmu.js (isPenggantianCategory_), sama dengan server.
    return typeof window.isPenggantianCategory_ === 'function' && window.isPenggantianCategory_(value);
  }

  function updateRequiredFieldVisuals(){
    // Field yang selalu wajib sesuai validateInputPayload().
    setRequiredVisual('Tanggal', true);
    setRequiredVisual('Pukul', true);
    setRequiredVisual('Ruang', true);
    setRequiredVisual('MasalahKegiatan', true);
    setRequiredVisual('Tindakan', true);
    setRequiredVisual('Status', true);
    setRequiredVisual('Kategori', true);
    setRequiredVisual('AreaKerja', true);
    setRequiredVisual('Item', true);

    // Field penggantian hanya wajib pada kategori yang memang menyatakan
    // ada Spare Part Baru / Unit Baru.
    const kindEl=document.getElementById('SparePartUnitKind');
    const kind=String(kindEl?.value||'').trim().toUpperCase();
    const state=window.__IPSRS_SPMU_STATE || null;
    const hasUnit=!!(state?.UNIT?.status || state?.UNIT?.name || state?.UNIT?.type || String(state?.UNIT?.qty??'').trim());
    const hasSpare=!!(state?.['SPARE PART / MATERIAL']?.status || state?.['SPARE PART / MATERIAL']?.name || state?.['SPARE PART / MATERIAL']?.type || String(state?.['SPARE PART / MATERIAL']?.qty??'').trim());
    const replacement = isReplacementCategory() || !!kind || hasUnit || hasSpare;
    DYNAMIC_IDS.forEach(id => setRequiredVisual(id, replacement));

  }

  function hasFieldValue(el){
    if(!el) return false;
    if(el.id === 'TanggalWaktuDisplay'){
      return !!(String(document.getElementById('Tanggal')?.value||'').trim() &&
                String(document.getElementById('Pukul')?.value||'').trim());
    }
    if(el.id === 'KategoriModalTrigger'){
      return !!String(document.getElementById('Kategori')?.value||'').trim();
    }
    if(el.id === 'areaKerjaPicker' || el.classList.contains('area-picker-trigger')){
      return !!String(document.getElementById('AreaKerja')?.value||'').trim();
    }
    if(el.classList.contains('status-choice-group')){
      return !!String(document.getElementById('Status')?.value||'').trim();
    }
    if(el.classList.contains('spmu-choice-group')){
      const state=window.__IPSRS_SPMU_STATE||{};
      return Object.values(state).some(v=>v && (String(v.status||'').trim()||String(v.name||'').trim()||String(v.type||'').trim()||String(v.qty??'').trim()));
    }
    if(el.matches('input,textarea,select')){
      return !!String(el.value||'').trim();
    }
    return false;
  }

  function syncFieldColor(el){
    if(!el || !el.classList) return;
    const isModalProxy = el.id==='KategoriModalTrigger' ||
      el.id==='areaKerjaPicker' || el.classList.contains('area-picker-trigger') ||
      el.id==='TanggalWaktuDisplay' || el.classList.contains('status-choice-group') ||
      el.classList.contains('spmu-choice-group');
    if(!isModalProxy && !el.matches('input,textarea,select')) return;

    // Nilai data adalah satu-satunya penentu status "terisi".
    // Fokus/tap tidak boleh meninggalkan status hijau pada field kosong.
    const filled = hasFieldValue(el);
    setClass(el, 'ipsrs-field-filled', filled);

    // Tombol pembuka modal sering tetap menjadi activeElement setelah modal
    // ditutup (termasuk tombol Back Android). Jangan anggap itu sebagai field
    // yang sedang diketik; warna proxy mengikuti nilai yang benar-benar dipilih.
    const focused = !isModalProxy && document.activeElement === el;
    setClass(el, 'ipsrs-field-focused', focused);
  }

  function initFieldColorStates(){
    const page=document.getElementById('page-input');
    if(!page || page.dataset.ipsrsFieldColorsBound) return;
    page.dataset.ipsrsFieldColorsBound='1';

    const refresh=()=>{
      // Ambil elemen proxy terbaru setiap refresh karena picker dapat dibangun ulang.
      page.querySelectorAll('input,textarea,select').forEach(syncFieldColor);
      [
        document.getElementById('KategoriModalTrigger'),
        document.getElementById('areaKerjaPicker'),
        document.getElementById('TanggalWaktuDisplay'),
        page.querySelector('.status-choice-group'),
        page.querySelector('.spmu-choice-group'),
        page.querySelector('.area-picker-trigger')
      ].filter(Boolean).forEach(syncFieldColor);
    };
    const scheduleRefresh=()=>requestAnimationFrame(refresh);
    // Explicit refresh hook for custom modal close paths, including Android Back.
    window.__ipsrsSyncFieldColors = refresh;

    page.addEventListener('focusin',scheduleRefresh);
    page.addEventListener('focusout',scheduleRefresh);
    page.addEventListener('input',scheduleRefresh);
    page.addEventListener('change',scheduleRefresh);

    // Klik penutup modal berada di luar #page-input. Sinkronkan setelah modal
    // ditutup agar field kosong langsung kembali putih, tanpa mengubah nilainya.
    document.addEventListener('click',scheduleRefresh,true);
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' || e.key==='Backspace') scheduleRefresh();
    },true);
    window.addEventListener('popstate',scheduleRefresh);
    window.addEventListener('pageshow',scheduleRefresh);
    window.addEventListener('focus',scheduleRefresh);
    document.addEventListener('visibilitychange',scheduleRefresh);

    // Pantau struktur yang berubah (pemilih yang dibuat ulang, kotak SPMU yang digambar ulang). Satu
    // pengamat untuk tanda wajib dan warna kolom; hanya perubahan node, bukan kelas, satu kali per frame.
    let refreshQueued = false;
    const observer=new MutationObserver(()=>{
      if(refreshQueued) return;
      refreshQueued = true;
      requestAnimationFrame(()=>{ refreshQueued = false; updateRequiredFieldVisuals(); refresh(); });
    });
    observer.observe(page,{childList:true,subtree:true});
    refresh();
  }

  function init(){
    initFieldColorStates();
    updateRequiredFieldVisuals();

    const kategori = document.getElementById('Kategori');
    if(kategori && !kategori.dataset.ipsrsRequiredVisualBound){
      kategori.addEventListener('change', updateRequiredFieldVisuals);
      kategori.dataset.ipsrsRequiredVisualBound = '1';
    }
    const kind=document.getElementById('SparePartUnitKind');
    if(kind && !kind.dataset.ipsrsRequiredVisualBound){
      kind.addEventListener('change', updateRequiredFieldVisuals);
      kind.dataset.ipsrsRequiredVisualBound='1';
    }
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init, {once:true});
  }else{
    init();
  }

  window.updateRequiredFieldVisuals = updateRequiredFieldVisuals;
})();
