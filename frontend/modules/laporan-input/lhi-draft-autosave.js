/* Draf otomatis Form Input LHI: disimpan di perangkat (localStorage), terpisah per petugas.
 * Draf tidak pernah dikirim ke server, dan hanya dihapus setelah laporan BARU berhasil disimpan
 * (laporan-input.js memanggil clear()). Mode EDIT tidak disentuh.
 * Tampilan kolom yang dipulihkan memakai fungsi milik Form Input, bukan salinan sendiri.
 */
(function(){
  'use strict';

  if(window.__IPSRS_LHI_DRAFT_V1) return;

  const ROOT_ID = 'page-input';
  const VERSION = 1;
  const KEY_PREFIX = 'ipsrs_lhi_input_draft_v1:';
  // Daftar kolom sama dengan Form Input (INPUT_EDITABLE_IDS di laporan-input.js).
  const FIELD_IDS = INPUT_EDITABLE_IDS.slice();
  const root = document.getElementById(ROOT_ID);
  if(!root) return;

  let saveTimer = null;
  let statusNode = null;
  // Setelah CREATE berhasil, tahan penulisan ulang draft sampai petugas mulai mengisi form baru.
  let draftClearedAfterSuccess = false;

  function getSession_(){
    try{
      return typeof window.getSession === 'function' ? window.getSession() : null;
    }catch(_e){ return null; }
  }

  function getStaffId_(){
    const session = getSession_();
    return session && session.staff_id ? String(session.staff_id).trim() : '';
  }

  function getKey_(){
    const staffId = getStaffId_();
    return staffId ? KEY_PREFIX + encodeURIComponent(staffId) : '';
  }

  function isEditMode_(){
    return root.classList.contains('edit-mode');
  }

  function getValues_(){
    const values = {};
    FIELD_IDS.forEach(function(id){
      const el = document.getElementById(id);
      values[id] = el ? String(el.value == null ? '' : el.value) : '';
    });
    return values;
  }

  function hasMeaningfulData_(values){
    return FIELD_IDS.some(function(id){
      return String(values[id] || '').trim() !== '';
    });
  }

  function cloneSpmuState_(){
    const state = window.__IPSRS_SPMU_STATE;
    if(!state) return null;
    try{ return JSON.parse(JSON.stringify(state)); }
    catch(_e){ return null; }
  }

  function setStatus_(message, savedAt){
    if(!statusNode || !statusNode.isConnected) return;
    const label = statusNode.querySelector('[data-draft-label]');
    const time = statusNode.querySelector('[data-draft-time]');
    // Tulis hanya bila teks berubah, agar kotak tidak digambar ulang tiap ketukan.
    if(label && label.textContent !== message) label.textContent = message;
    if(time){
      let text = '';
      if(savedAt){
        const date = new Date(savedAt);
        text = Number.isNaN(date.getTime())
          ? ''
          : 'Terakhir tersimpan ' + date.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
      }
      if(time.textContent !== text) time.textContent = text;
    }
  }

  function ensureStatusUi_(){
    if(statusNode && statusNode.isConnected) return;
    const header = root.querySelector('.page-header');
    if(!header || !header.parentNode) return;

    statusNode = document.createElement('div');
    statusNode.id = 'lhiDraftAutosaveNotice';
    statusNode.setAttribute('role','status');
    statusNode.setAttribute('aria-live','polite');
    // Gaya kotak ada di laporan-input.css (#lhiDraftAutosaveNotice).
    statusNode.innerHTML =
      '<span class="lhi-draft-ikon" aria-hidden="true">✓</span>' +
      '<span data-draft-label>Draft otomatis aktif — tersimpan di perangkat ini</span>' +
      '<span data-draft-time></span>';
    header.insertAdjacentElement('afterend',statusNode);
  }

  // Tampilan SPMU memakai kode utama Form Input (form-input-ui.js) agar aturan wajib dan tampilannya
  // satu. Pilihan sisi aktif dikosongkan seperti saat membuka laporan untuk diedit, karena jendela
  // SPMU tidak terbuka setelah draf dipulihkan.
  function renderSpmu_(){
    const kindEl = document.getElementById('SparePartUnitKind');
    if(kindEl) kindEl.value = '';
    if(typeof window.updateSparePartToggleStatus === 'function') window.updateSparePartToggleStatus();
  }

  function saveNow_(){
    if(draftClearedAfterSuccess) return false;
    const staffId = getStaffId_();
    const key = getKey_();
    if(!staffId || !key || isEditMode_()) return false;

    let values;
    try{ values = getValues_(); }
    catch(_e){ return false; }

    if(!hasMeaningfulData_(values)){
      try{ localStorage.removeItem(key); }catch(_e){}
      setStatus_('Draft otomatis aktif — belum ada isian tersimpan','');
      return true;
    }

    const draft = {
      version: VERSION,
      staffId: staffId,
      savedAt: new Date().toISOString(),
      values: values,
      spmuState: cloneSpmuState_()
    };

    try{
      localStorage.setItem(key,JSON.stringify(draft));
      setStatus_('Draft tersimpan otomatis di perangkat ini',draft.savedAt);
      return true;
    }catch(error){
      setStatus_('Penyimpanan draft gagal — periksa ruang penyimpanan perangkat','');
      console.warn('[LHI_DRAFT] localStorage write failed:',error);
      return false;
    }
  }

  // Change event hasil restore draft ditandai agar penggulir otomatis
  // (tombol Simpan / Kategori, keyboard-scroll.js) tidak menggeser layar. Tanpa tanda ini,
  // membuka Form Input dengan draft membuat layar melompat turun-naik (kedip).
  function restoreChangeEvent_(){
    const event = new Event('change',{bubbles:true});
    event.__ipsrsDraftRestore = true;
    return event;
  }

  function restoreNow_(){
    if(draftClearedAfterSuccess) return false;
    const staffId = getStaffId_();
    const key = getKey_();
    if(!staffId || !key || isEditMode_()) return false;

    let draft;
    try{
      const raw = localStorage.getItem(key);
      if(!raw) return false;
      draft = JSON.parse(raw);
    }catch(error){
      console.warn('[LHI_DRAFT] draft read failed:',error);
      return false;
    }

    if(!draft || draft.version !== VERSION || draft.staffId !== staffId || !draft.values){
      try{ localStorage.removeItem(key); }catch(_e){}
      return false;
    }

    const values = draft.values;
    const setValue = function(id){
      const el = document.getElementById(id);
      if(el && Object.prototype.hasOwnProperty.call(values,id)) el.value = values[id] == null ? '' : String(values[id]);
    };

    // Restore parent selections first. AreaKerja's change handler rebuilds Item.
    setValue('Tanggal');
    setValue('Pukul');
    setValue('Pelapor');
    setValue('NoLK');
    setValue('Ruang');
    setValue('MasalahKegiatan');
    setValue('Tindakan');
    setValue('Keterangan');
    setValue('KategoriPenggantian');
    setValue('Kategori');
    const kategori = document.getElementById('Kategori');
    if(kategori) kategori.dispatchEvent(restoreChangeEvent_());

    setValue('AreaKerja');
    const area = document.getElementById('AreaKerja');
    if(area) area.dispatchEvent(restoreChangeEvent_());
    if(typeof window.buildAreaKerjaPicker_ === 'function'){
      try{ window.buildAreaKerjaPicker_(); }catch(_e){}
    }

    setValue('Item');
    const item = document.getElementById('Item');
    if(item && values.Item && !Array.from(item.options).some(option=>option.value===String(values.Item))){
      item.add(new Option(String(values.Item),String(values.Item)));
    }
    setValue('Status');
    setValue('SparePartUnitKind');
    setValue('SparePartUnitStatus');
    setValue('SparePartUnit');
    setValue('Type');
    setValue('Jumlah');

    const spmu = window.__IPSRS_SPMU_STATE;
    if(spmu && draft.spmuState){
      spmu.UNIT = Object.assign({status:'',name:'',type:'',qty:''},draft.spmuState.UNIT || {});
      spmu['SPARE PART / MATERIAL'] = Object.assign(
        {status:'',name:'',type:'',qty:''},
        draft.spmuState['SPARE PART / MATERIAL'] || {}
      );
    }

    // Teks dan tanda di layar disamakan lewat fungsi milik Form Input (format tanggal, tombol Status,
    // tombol Kategori dan Area, kotak SPMU, bagian Pelapor/No LK), sama seperti saat mengisi biasa.
    if(typeof window.__ipsrsSyncKategoriModalTrigger === 'function') window.__ipsrsSyncKategoriModalTrigger();
    if(typeof window.syncAreaKerjaPicker_ === 'function') window.syncAreaKerjaPicker_();
    if(typeof window.syncDateTimeDisplay_ === 'function') window.syncDateTimeDisplay_();
    if(typeof window.setStatusValue === 'function') window.setStatusValue(values.Status || '');
    renderSpmu_();
    if(values.Pelapor || values.NoLK){
      if(typeof window.setPelaporLkSection === 'function') window.setPelaporLkSection(true);
    }
    if(typeof window.updatePelaporLkStatus_ === 'function') window.updatePelaporLkStatus_();

    if(typeof window.__ipsrsSyncFieldColors === 'function'){
      try{ window.__ipsrsSyncFieldColors(); }catch(_e){}
    }

    ensureStatusUi_();
    setStatus_('Draft sebelumnya dipulihkan',draft.savedAt);
    return true;
  }

  function clearDraft_(){
    // Lock before touching the UI so reset-generated synthetic events cannot
    // recreate the draft. Unlock only on the next trusted user interaction.
    draftClearedAfterSuccess = true;
    // Batalkan debounce yang mungkin masih antre dari event focusout saat tombol Simpan ditekan.
    if(saveTimer) window.clearTimeout(saveTimer);
    saveTimer = null;
    const key = getKey_();
    if(key){
      try{ localStorage.removeItem(key);}catch(_e){}
    }
    ensureStatusUi_();
    setStatus_('Laporan berhasil disimpan — draft lama sudah dibersihkan','');
  }

  function scheduleSave_(){
    if(saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function(){
      saveTimer = null;
      saveNow_();
    },0);
  }

  function onFieldEvent_(event){
    // Ignore synthetic events emitted by reset/synchronization code. Only a real
    // user edit may unlock autosave after a successful CREATE has cleared the draft.
    if(!event.isTrusted) return;
    const target = event.target;
    if(!target || !root.contains(target)) return;
    if(!FIELD_IDS.includes(target.id)) return;
    // Input baru setelah laporan tersimpan mengaktifkan kembali Auto-Save.
    draftClearedAfterSuccess = false;
    ensureStatusUi_();
    // Sengaja tidak mengganti tulisan kotak di sini: dulu tulisan berganti dua kali
    // setiap satu huruf diketik dan membuat form bergeser naik turun di HP.
    // Tulisan diperbarui sekali oleh saveNow_ setelah jeda mengetik.
    scheduleSave_();
  }

  function onClick_(event){
    // Programmatic clicks from UI reset code must not reactivate a cleared draft.
    if(!event.isTrusted) return;
    const target = event.target && event.target.nodeType === 1 ? event.target : event.target?.parentElement;
    if(!target) return;

    // Save synchronously before goPage() resets the CREATE form on navigation.
    const nav = target.closest('.nav-item[data-page]');
    if(nav && root.classList.contains('active')){
      if(saveTimer) window.clearTimeout(saveTimer);
      saveTimer = null;
      saveNow_();
      return;
    }

    if(root.contains(target)){
      if(target.closest('#btnSaveInput,#btnDeleteReport')) return;
      draftClearedAfterSuccess = false;
      ensureStatusUi_();
      scheduleSave_();
    }
  }

  function onPageVisibility_(){
    if(document.visibilityState === 'hidden') saveNow_();
  }

  function install_(){
    ensureStatusUi_();

    document.addEventListener('input',onFieldEvent_,true);
    document.addEventListener('change',onFieldEvent_,true);
    document.addEventListener('click',onClick_,true);
    document.addEventListener('visibilitychange',onPageVisibility_);
    window.addEventListener('pagehide',saveNow_);

    const pageObserver = new MutationObserver(function(){
      if(root.classList.contains('active')){
        window.setTimeout(function(){
          ensureStatusUi_();
          restoreNow_();
        },0);
      }
    });
    pageObserver.observe(root,{attributes:true,attributeFilter:['class']});

    // Temuan S15 (09-12-2026): dulu draf dihapus setiap kali jendela "Laporan berhasil disimpan" muncul,
    // termasuk setelah menyimpan EDIT laporan lama, sehingga draf laporan baru yang sedang diisi ikut hilang.
    // Sekarang draf hanya dihapus oleh laporan-input.js setelah laporan BARU berhasil disimpan.

    // Covers cases where the app is already authenticated when this module loads.
    window.setTimeout(function(){
      ensureStatusUi_();
      if(root.classList.contains('active')) restoreNow_();
    },0);
  }

  window.__IPSRS_LHI_DRAFT_V1 = {
    saveNow: saveNow_,
    restoreNow: restoreNow_,
    clear: clearDraft_,
    getStorageKey: getKey_
  };

  install_();
})();