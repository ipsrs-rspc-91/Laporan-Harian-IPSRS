/* LHI local draft autosave — per staff, per browser profile.
 * Drafts never enter the report API/database and are removed only after a
 * successful report save. This module deliberately does not touch EDIT mode.
 */
(function(){
  'use strict';

  if(window.__IPSRS_LHI_DRAFT_V1) return;

  const ROOT_ID = 'page-input';
  const VERSION = 1;
  const KEY_PREFIX = 'ipsrs_lhi_input_draft_v1:';
  const FIELD_IDS = [
    'Tanggal','Pukul','Pelapor','NoLK','Ruang','MasalahKegiatan','Tindakan',
    'SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah',
    'Kategori','AreaKerja','Item','Keterangan','Status'
  ];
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
    statusNode.style.cssText = [
      'display:grid','grid-template-columns:auto minmax(0,1fr) auto','align-items:center','column-gap:9px',
      'margin:0 0 12px','padding:9px 12px','border:1px solid #bbf7d0',
      'border-radius:10px','background:#f0fdf4','color:#166534',
      'font-size:12px','line-height:1.45'
    ].join(';');
    statusNode.innerHTML =
      '<span aria-hidden="true" style="font-size:15px">✓</span>' +
      '<span data-draft-label>Draft otomatis aktif — tersimpan di perangkat ini</span>' +
      '<span data-draft-time style="color:#64748b;white-space:nowrap"></span>';
    header.insertAdjacentElement('afterend',statusNode);
    // Susunan kotak: centang di kiri, tulisan di tengah, jam simpan di kanan (desktop)
    // atau di bawah tulisan (HP). Baris jam disembunyikan bila kosong agar kotak tidak terlalu tinggi.
    if(!document.getElementById('lhiDraftAutosaveNoticeStyle')){
      const style = document.createElement('style');
      style.id = 'lhiDraftAutosaveNoticeStyle';
      // Di HP: centang di kiri, tulisan di sebelahnya, jam simpan tepat di bawah tulisan.
      style.textContent = '@media (max-width:600px){#lhiDraftAutosaveNotice{grid-template-columns:auto minmax(0,1fr) !important;align-items:start !important}' +
        '#lhiDraftAutosaveNotice [data-draft-time]{grid-column:2}' + '#lhiDraftAutosaveNotice [data-draft-time]:empty{display:none}}';
      document.head.appendChild(style);
    }
  }

  function renderDateTime_(){
    const date = document.getElementById('Tanggal');
    const time = document.getElementById('Pukul');
    const dateLabel = document.getElementById('TanggalWaktuDate');
    const timeLabel = document.getElementById('TanggalWaktuTime');
    if(dateLabel){
      let label = 'Pilih tanggal';
      if(date && date.value){
        const parsed = new Date(date.value+'T00:00:00');
        label = Number.isNaN(parsed.getTime()) ? date.value : parsed.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'});
      }
      dateLabel.textContent = label;
    }
    if(timeLabel) timeLabel.textContent = time && time.value ? time.value : '--:--';
  }

  function renderStatus_(){
    const value = String(document.getElementById('Status')?.value || '');
    root.querySelectorAll('.status-choice').forEach(function(button){
      button.classList.toggle('is-selected',button.dataset.status === value);
    });
  }

  function renderSpmu_(){
    const state = window.__IPSRS_SPMU_STATE;
    if(!state) return;

    const unit = state.UNIT || {status:'',name:'',type:'',qty:''};
    const spare = state['SPARE PART / MATERIAL'] || {status:'',name:'',type:'',qty:''};
    const complete = function(side){
      return ['status','name','type','qty'].every(function(key){
        return String(side[key] || '').trim() !== '';
      });
    };
    const unitHas = complete(unit);
    const spareHas = complete(spare);
    const group = root.querySelector('#sparePartSection .spmu-choice-group');
    const category = String(document.getElementById('Kategori')?.value || '').toUpperCase();
    const spareCategory = category.includes('SPARE PART') || category.includes('MATERIAL') || category.includes('UNIT');

    if(group){
      group.classList.toggle('has-value',unitHas || spareHas);
      group.classList.toggle('has-unit-value',unitHas);
      group.classList.toggle('has-spare-value',spareHas);
      group.classList.toggle('has-both-value',unitHas && spareHas);
      group.classList.toggle('spmu-category-spare',spareCategory);
      group.classList.toggle('spmu-category-compact',!spareCategory);
      group.classList.toggle('spmu-required-missing',spareCategory && !(unitHas || spareHas));
      group.setAttribute('aria-required',spareCategory ? 'true' : 'false');
      group.setAttribute('aria-invalid',spareCategory && !(unitHas || spareHas) ? 'true' : 'false');
    }

    [
      {id:'spmuUnitChoice',title:'spmuUnitTitle',summary:'spmuUnitSummary',side:unit,kind:'UNIT',has:unitHas},
      {id:'spmuSpareChoice',title:'spmuSpareTitle',summary:'spmuSpareSummary',side:spare,kind:'SPARE PART / MATERIAL',has:spareHas}
    ].forEach(function(item){
      const choice = document.getElementById(item.id);
      const title = document.getElementById(item.title);
      const summary = document.getElementById(item.summary);
      if(!choice) return;
      choice.classList.toggle('has-value',item.has);
      choice.classList.toggle('is-empty-option',!item.has);
      choice.classList.remove('is-selected');
      if(title){
        title.textContent = item.has ? '' : item.kind;
        title.style.setProperty('display',item.has ? 'none' : '','important');
      }
      if(summary){
        const side = item.side;
        summary.textContent = item.has
          ? side.name+' • '+side.status+' • '+side.type+' • Jumlah: '+side.qty
          : '';
      }
      if(item.has){
        choice.removeAttribute('role');
        choice.removeAttribute('tabindex');
        choice.removeAttribute('aria-haspopup');
        choice.onclick = null;
        choice.onkeydown = null;
      }
    });

    const unitChoice = document.getElementById('spmuUnitChoice');
    const spareChoice = document.getElementById('spmuSpareChoice');
    if(unitChoice) unitChoice.style.setProperty('display',(unitHas || !spareHas)?'flex':'none','important');
    if(spareChoice) spareChoice.style.setProperty('display',(spareHas || !unitHas)?'flex':'none','important');
    const action = document.getElementById('spmuActionMenuWrap');
    if(action){
      action.hidden = !(unitHas || spareHas);
      action.classList.toggle('spmu-action-compact',!spareCategory);
    }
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

  // Change event hasil restore draft ditandai agar handler auto-scroll
  // (tombol Simpan / Kategori) di app.js tidak menggeser layar. Tanpa tanda ini,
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

    const kategoriValue = String(kategori?.value || '');
    const kategoriText = document.getElementById('KategoriModalTriggerText');
    if(kategoriText) kategoriText.textContent = kategoriValue || 'Pilih kategori…';
    root.querySelectorAll('.kategori-picker-value').forEach(el=>{
      el.textContent = kategoriValue || 'Pilih kategori…';
    });

    const areaValue = String(area?.value || '');
    root.querySelectorAll('.area-picker-value').forEach(el=>{
      el.textContent = areaValue || 'Pilih area kerja…';
    });

    renderDateTime_();
    renderStatus_();
    renderSpmu_();

    const pelaporStatus = document.getElementById('pelaporLkToggleStatus');
    if(pelaporStatus){
      pelaporStatus.textContent = (values.Pelapor || values.NoLK) ? 'Sudah diisi' : 'Belum diisi';
    }
    const pelaporFields = document.getElementById('pelaporLkFields');
    const pelaporToggle = document.getElementById('pelaporLkToggle');
    if(pelaporFields && (values.Pelapor || values.NoLK)) pelaporFields.hidden = false;
    if(pelaporToggle) pelaporToggle.setAttribute('aria-expanded',String(!!(values.Pelapor || values.NoLK)));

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
    draftClearedAfterSuccess = true;
    const key = getKey_();
    if(key){
      try{ localStorage.removeItem(key);}catch(_e){}
    }
    ensureStatusUi_();
    if(statusNode) statusNode.hidden = false;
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
    if(statusNode) statusNode.hidden = false;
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
      if(statusNode) statusNode.hidden = false;
      scheduleSave_();
    }
  }

  function onSuccessModalMutation_(mutations){
    if(mutations.some(m=>m.type==='attributes' && m.attributeName==='class')){
      const modal = document.getElementById('saveSuccessModalBg');
      if(modal && modal.classList.contains('show')) clearDraft_();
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

    const successModal = document.getElementById('saveSuccessModalBg');
    if(successModal){
      const successObserver = new MutationObserver(onSuccessModalMutation_);
      successObserver.observe(successModal,{attributes:true,attributeFilter:['class']});
    }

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