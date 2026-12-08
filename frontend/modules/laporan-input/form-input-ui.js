// Data bersama modul ini (dipakai file lain), tetap di lingkup global.
let keyboardFocusedField;
let keyboardScrollTarget;
let keyboardMoveTimers;
let keyboardResizeTimer;
let keyboardOriginalPadding;
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.setPelaporLkSection = setPelaporLkSection;
  window.togglePelaporLkSection = togglePelaporLkSection;
  window.updatePelaporLkStatus_ = updatePelaporLkStatus_;
  window.closeSparePartUnitModal = closeSparePartUnitModal;
  window.saveSparePartUnitModal = saveSparePartUnitModal;
  window.syncSparePartSection = syncSparePartSection;
  window.toggleSpmuActionMenu = toggleSpmuActionMenu;
  window.chooseSpmuAction = chooseSpmuAction;
  window.updateSparePartToggleStatus = updateSparePartToggleStatus;
  window.getKeyboardContent = getKeyboardContent;
  window.isKeyboardFieldVisible = isKeyboardFieldVisible;
  window.getNextKeyboardField = getNextKeyboardField;
  window.clearKeyboardMoveTimers = clearKeyboardMoveTimers;
  window.restoreKeyboardSpacer = restoreKeyboardSpacer;
  window.extendKeyboardBottomSpace = extendKeyboardBottomSpace;
  window.moveActiveFieldAboveKeyboard = moveActiveFieldAboveKeyboard;
/*
 * Modul FORM INPUT: Pelapor/No LK, modal SPMU, menu aksi SPMU, gulir keyboard ponsel.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
  // ============================================================
  // PELAPOR / NO LK — KONTROL LAMA YANG HARUS TETAP UTUH
  // Satu card, tertutup default. Klik + membuka Pelapor dan No LK
  // bersamaan. Jangan digabung dengan logika SPMU.
  // ============================================================
  function setPelaporLkSection(open){
    const fields = document.getElementById('pelaporLkFields');
    const toggle = document.getElementById('pelaporLkToggle');
    const icon = document.getElementById('pelaporLkToggleIcon');
    if(!fields || !toggle) return;
    const shouldOpen = !!open;
    fields.hidden = !shouldOpen;
    toggle.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    if(icon) icon.textContent = shouldOpen ? '−' : '＋';
  }

  function togglePelaporLkSection(){
    const fields = document.getElementById('pelaporLkFields');
    setPelaporLkSection(!fields || fields.hidden);
  }

  function updatePelaporLkStatus_(){
    const pelapor = String(document.getElementById('Pelapor')?.value || '').trim();
    const nolk = String(document.getElementById('NoLK')?.value || '').trim();
    const status = document.getElementById('pelaporLkToggleStatus');
    if(status){
      status.textContent = (pelapor || nolk) ? 'Sudah diisi' : 'Belum diisi';
    }
  }

  // Satu-satunya daftar SUMBER Unit/Spare Part (dulu ditulis juga di pages/Page_Input.html, dirapikan 08-12-2026).
  const SUMBER_SPMU_ = ['BARU','KANIBAL','DARI UNIT / RUANGAN LAIN','LAINNYA'];
  function fillSumberOptions_(status, isUnit){
    const current = status.value;
    status.innerHTML = '';
    status.add(new Option(isUnit ? 'Pilih jenis UNIT...' : 'Pilih kondisi / sumber...', ''));
    SUMBER_SPMU_.forEach(value => status.add(new Option((isUnit ? 'UNIT ' : 'SPARE PART / MATERIAL ') + value, value)));
    status.value = current;
  }
  (function initSumberOptions_(){
    const status = document.getElementById('SparePartUnitStatus');
    if(status) fillSumberOptions_(status, String(document.getElementById('SparePartUnitKind')?.value || '').trim().toUpperCase() === 'UNIT');
  })();

  function configureSparePartUnitModal_(kind){
    const normalized = String(kind || '').trim().toUpperCase();
    const status = document.getElementById('SparePartUnitStatus');
    const nameLabel = document.querySelector('label[for="SparePartUnit"]');
    const nameInput = document.getElementById('SparePartUnit');
    const typeLabel = document.querySelector('label[for="Type"]');
    const typeInput = document.getElementById('Type');
    if(!status) return;

    const isUnit = normalized === 'UNIT';
    const prefix = isUnit ? 'UNIT' : 'SPARE PART / MATERIAL';

    fillSumberOptions_(status, isUnit);

    if(nameLabel) nameLabel.textContent = 'NAMA ' + prefix;
    if(nameInput) nameInput.placeholder = 'Nama ' + prefix;
    if(typeLabel) typeLabel.textContent = 'TYPE ' + (isUnit ? 'UNIT' : 'SPARE PART / MATERIAL');
    if(typeInput) typeInput.placeholder = 'Type / spesifikasi ' + (isUnit ? 'unit' : 'spare part / material');
  }

  function scrollSparePartSectionIntoView_(){
    const section = document.getElementById('sparePartSection');
    if(!section) return;

    const mobile = window.matchMedia
      ? window.matchMedia('(max-width: 768px)').matches
      : true;
    if(!mobile) return;

    const content = getKeyboardContent();
    if(!content) return;

    try{
      const vv = window.visualViewport;
      const viewportTop = vv ? vv.offsetTop : 0;

      // Spare Part berada dekat bagian bawah form. Jangan hanya memakai
      // scrollIntoView karena scroll container dapat mentok di maxScroll.
      // Tambahkan ruang bawah terlebih dahulu agar section benar-benar
      // dapat diposisikan di area atas layar.
      const originalPadding = parseFloat(
        getComputedStyle(content).paddingBottom || '0'
      ) || 0;
      const requiredPadding = Math.max(originalPadding, 240);
      if(originalPadding < requiredPadding){
        content.style.paddingBottom = requiredPadding + 'px';
      }

      const targetTop = viewportTop + 90;
      const rect = section.getBoundingClientRect();
      const delta = rect.top - targetTop;

      if(Math.abs(delta) < 4) return;

      const maxScroll = Math.max(
        0,
        content.scrollHeight - content.clientHeight
      );

      // Langsung hitung posisi scroll. Ini lebih deterministik pada Android
      // daripada scrollIntoView() pada nested scroll container.
      const nextTop = Math.max(
        0,
        Math.min(content.scrollTop + delta, maxScroll)
      );

      content.scrollTo({
        top: nextTop,
        behavior: 'auto'
      });

      // Koreksi kedua setelah layout Android selesai.
      requestAnimationFrame(function(){
        const rect2 = section.getBoundingClientRect();
        const delta2 = rect2.top - targetTop;
        if(Math.abs(delta2) < 4) return;

        const maxScroll2 = Math.max(
          0,
          content.scrollHeight - content.clientHeight
        );
        const correctedTop = Math.max(
          0,
          Math.min(content.scrollTop + delta2, maxScroll2)
        );

        content.scrollTo({
          top: correctedTop,
          behavior: 'auto'
        });
      });
    }catch(err){
      console.warn('Spare Part section positioning:', err);
    }
  }
  function keepSparePartModalFieldVisible_(field){
    if(!field || !field.getClientRects().length) return;
    const modal = document.getElementById('sparePartUnitModal');
    const box = modal ? modal.querySelector('.spmu-modal') : null;
    if(!modal || !box || modal.hidden) return;

    try{
      const vv = window.visualViewport;
      const viewportTop = vv ? vv.offsetTop : 0;
      const viewportHeight = vv ? vv.height : window.innerHeight;
      const viewportBottom = viewportTop + viewportHeight;
      const GAP = 24;
      const rect = field.getBoundingClientRect();

      if(rect.bottom > viewportBottom - GAP){
        const delta = rect.bottom - (viewportBottom - GAP);
        box.scrollTop += delta;
      }else if(rect.top < viewportTop + GAP){
        box.scrollTop -= (viewportTop + GAP) - rect.top;
      }

      // Saat nama/type/jumlah diketik, pastikan tombol OK ikut terangkat
      // di atas keyboard Android, bukan tertutup di bawah viewport.
      if(field.id === 'SparePartUnit' || field.id === 'Type' || field.id === 'Jumlah'){
        const footer = modal.querySelector('.spmu-modal-footer');
        if(footer){
          const footerRect = footer.getBoundingClientRect();
          const visibleBottom = (window.visualViewport ? window.visualViewport.offsetTop + window.visualViewport.height : window.innerHeight) - 12;
          if(footerRect.bottom > visibleBottom){
            box.scrollTop += footerRect.bottom - visibleBottom;
          }
        }
      }
    }catch(_e){}
  }

  function setupSparePartModalKeyboardScroll_(){
    const modal = document.getElementById('sparePartUnitModal');
    if(!modal || modal.dataset.keyboardScrollReady === '1') return;
    modal.dataset.keyboardScrollReady = '1';

    modal.addEventListener('focusin', function(e){
      const field = e.target;
      if(!field || !field.matches('input, select, textarea')) return;
      [0,80,180,320,500].forEach(function(delay){
        setTimeout(function(){
          keepSparePartModalFieldVisible_(field);
        }, delay);
      });
    });

    if(window.visualViewport){
      window.visualViewport.addEventListener('resize', function(){
        const field = modal.querySelector('input:focus, select:focus, textarea:focus');
        if(!field) return;
        [0,100,250].forEach(function(delay){
          setTimeout(function(){
            keepSparePartModalFieldVisible_(field);
          }, delay);
        });
      });
    }
  }
  function openSparePartUnitModal(kind){
    const normalized = String(kind || '').trim().toUpperCase();
    if(normalized !== 'UNIT' && normalized !== 'SPARE PART / MATERIAL') return;

    // Satu laporan hanya menampilkan satu pilihan SPMU.
    // Jika sisi lain sudah lengkap, minta konfirmasi sebelum menggantinya.
    const currentKind = normalized === 'UNIT' ? 'SPARE PART / MATERIAL' : 'UNIT';
    const currentSide = getSpmuSide_(currentKind);
    if(isSpmuSideComplete_(currentSide)){
      const currentLabel = currentKind === 'UNIT' ? 'UNIT' : 'SPARE PART / MATERIAL';
      const targetLabel = normalized === 'UNIT' ? 'UNIT' : 'SPARE PART / MATERIAL';
      const replace = window.confirm(
        'Field ' + currentLabel + ' sudah berisi data.\n\n' +
        'Apakah Anda ingin menghapus data ' + currentLabel +
        ' dan menggantinya dengan ' + targetLabel + '?'
      );
      if(!replace) return;

      currentSide.status='';
      currentSide.name='';
      currentSide.type='';
      currentSide.qty='';
    }

    scrollSparePartSectionIntoView_();

    // Simpan dulu sisi yang sedang aktif; data sisi lain sudah dipastikan kosong.
    captureSpmuModalState_();

    const kindEl = document.getElementById('SparePartUnitKind');
    if(kindEl) kindEl.value = normalized;

    const modal = document.getElementById('sparePartUnitModal');
    const title = document.getElementById('spmuModalTitle');
    const prefix = normalized === 'UNIT' ? 'UNIT' : 'SPARE PART / MATERIAL';
    if(title) title.textContent = prefix;
    configureSparePartUnitModal_(normalized);
    loadSpmuModalState_(normalized);
    setupSparePartModalKeyboardScroll_();

    document.getElementById('spmuUnitChoice')?.classList.toggle('is-selected', normalized === 'UNIT');
    document.getElementById('spmuSpareChoice')?.classList.toggle('is-selected', normalized === 'SPARE PART / MATERIAL');

    if(modal) modal.hidden = false;
    updateSparePartToggleStatus();
    requestAnimationFrame(()=>{
      const first = document.getElementById('SparePartUnitStatus');
      if(first) first.focus({preventScroll:true});
      keepSparePartModalFieldVisible_(first);
    });
  }

  function closeSparePartUnitModal(){
    closeSpmuActionMenu_();
    // Perubahan yang sedang diketik tidak menjadi data tersimpan sampai OK.
    const modal = document.getElementById('sparePartUnitModal');
    if(modal) modal.hidden = true;
    const kindEl=document.getElementById('SparePartUnitKind');
    if(kindEl) kindEl.value='';
    updateSparePartToggleStatus();
  }

  function saveSparePartUnitModal(){
    const kind = getSpmuModalKind_();
    if(!kind){
      openSparePartUnitModal('UNIT');
      return;
    }
    const kindEl=document.getElementById('SparePartUnitKind');
    if(kindEl) kindEl.value=kind;

    const ids = ['SparePartUnitStatus','SparePartUnit','Type','Jumlah'];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if(el && typeof el.setCustomValidity === 'function') el.setCustomValidity('');
    });

    const missing = ids.filter(id => !String(document.getElementById(id)?.value || '').trim());
    if(missing.length){
      const first = document.getElementById(missing[0]);
      if(first){
        if(typeof first.setCustomValidity === 'function') first.setCustomValidity('Kolom ini wajib diisi.');
        first.reportValidity ? first.reportValidity() : first.focus();
        first.focus();
      }
      return;
    }

    // OK menyimpan data hanya untuk sisi yang sedang diedit.
    captureSpmuModalState_();
    const kindElClear=document.getElementById('SparePartUnitKind');
    if(kindElClear) kindElClear.value='';
    updateSparePartToggleStatus();
    closeSparePartUnitModal();
  }

  function handleSparePartUnitKindChange(){
    const kind = getSparePartUnitKind_();
    if(kind === 'UNIT' || kind === 'SPARE PART / MATERIAL') openSparePartUnitModal(kind);
  }

  function syncSparePartSection(){
    updateSparePartToggleStatus();
  }

  function closeSpmuActionMenu_(){
    const menu=document.getElementById('spmuActionMenu');
    const trigger=document.getElementById('spmuActionMenuTrigger');
    if(menu) menu.hidden=true;
    if(trigger) trigger.setAttribute('aria-expanded','false');
  }

  function toggleSpmuActionMenu(event){
    if(event) event.stopPropagation();
    const group=document.querySelector('#sparePartSection .spmu-choice-group.has-value');
    const menu=document.getElementById('spmuActionMenu');
    const trigger=document.getElementById('spmuActionMenuTrigger');
    if(!group || !menu || !trigger) return;
    const willOpen=menu.hidden;
    if(willOpen){
      menu.hidden=false;
      trigger.setAttribute('aria-expanded','true');
    }else{
      closeSpmuActionMenu_();
    }
  }

  function clearSpmuData_(){
    const unit=getSpmuSide_('UNIT');
    const spare=getSpmuSide_('SPARE PART / MATERIAL');
    unit.status=''; unit.name=''; unit.type=''; unit.qty='';
    spare.status=''; spare.name=''; spare.type=''; spare.qty='';
    const ids=['SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah'];
    ids.forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    updateSparePartToggleStatus();
  }

  function deleteSpmuData_(event){
    if(event) event.stopPropagation();
    closeSpmuActionMenu_();
    const hasData=isSpmuSideComplete_(getSpmuSide_('UNIT')) ||
      isSpmuSideComplete_(getSpmuSide_('SPARE PART / MATERIAL'));
    if(!hasData) return;
    const ok=window.confirm('Hapus data SPARE PART / MATERIAL / UNIT dari laporan ini?');
    if(!ok) return;
    clearSpmuData_();
  }

  function chooseSpmuAction(kind,event){
    if(event) event.stopPropagation();
    closeSpmuActionMenu_();
    if(kind==='HAPUS'){
      deleteSpmuData_(event);
      return;
    }
    if(kind==='UNIT' || kind==='SPARE PART / MATERIAL') openSparePartUnitModal(kind);
  }

  function setupSpmuActionMenu_(){
    if(window.__IPSRS_SPMU_ACTION_MENU_READY__) return;
    window.__IPSRS_SPMU_ACTION_MENU_READY__=true;

    document.addEventListener('click',function(event){
      const trigger=event.target.closest && event.target.closest('#spmuActionMenuTrigger');
      const action=event.target.closest && event.target.closest('#spmuActionMenu [data-spmu-action]');
      const menu=document.getElementById('spmuActionMenu');

      if(trigger){
        event.preventDefault();
        event.stopPropagation();
        toggleSpmuActionMenu(event);
        return;
      }

      if(action){
        event.preventDefault();
        event.stopPropagation();
        chooseSpmuAction(action.getAttribute('data-spmu-action'),event);
        return;
      }

      if(menu && !menu.hidden && !menu.contains(event.target)){
        closeSpmuActionMenu_();
      }
    });

    document.addEventListener('keydown',function(event){
      if(event.key==='Escape') closeSpmuActionMenu_();
    });
  }

  function updateSparePartToggleStatus(){
    setupSpmuActionMenu_();
    // Render each side independently.
    // EMPTY: selectable field showing UNIT / SPARE PART-MATERIAL.
    // FILLED: the same field becomes plain data text only — no button,
    // no chevron, and no click action.
    const activeKind=getSparePartUnitKind_();
    if(activeKind==='UNIT' || activeKind==='SPARE PART / MATERIAL') captureSpmuModalState_();

    const unit=getSpmuSide_('UNIT');
    const spare=getSpmuSide_('SPARE PART / MATERIAL');
    const unitHas=isSpmuSideComplete_(unit);
    const spareHas=isSpmuSideComplete_(spare);

    const group=document.querySelector('#sparePartSection .spmu-choice-group');
    const kategoriValue=document.getElementById('Kategori')?.value || '';
    const spareCategory=isSparePartReportCategory_(kategoriValue);
    if(group){
      group.classList.toggle('has-value',unitHas || spareHas);
      group.classList.toggle('has-unit-value',unitHas);
      group.classList.toggle('has-spare-value',spareHas);
      group.classList.toggle('has-both-value',unitHas && spareHas);
      group.classList.toggle('spmu-category-spare',spareCategory);
      group.classList.toggle('spmu-category-compact',!spareCategory);
      // Kategori penggantian menjadikan SPMU field wajib.
      // Border wajib tetap merah sebelum dan sesudah data lengkap;
      // status missing hanya dipakai untuk validasi aksesibilitas.
      group.classList.toggle('spmu-required-missing',spareCategory && !(unitHas || spareHas));
      group.setAttribute('aria-required',spareCategory ? 'true' : 'false');
      group.setAttribute('aria-invalid',spareCategory && !(unitHas || spareHas) ? 'true' : 'false');
    }

    const renderSide=(id,kind,side,hasValue)=>{
      const el=document.getElementById(id);
      if(!el) return;

      const titleId=kind==='UNIT'?'spmuUnitTitle':'spmuSpareTitle';
      const summaryId=kind==='UNIT'?'spmuUnitSummary':'spmuSpareSummary';
      const titleText=kind==='UNIT'?'UNIT':'SPARE PART / MATERIAL';
      const summaryText='';

      el.classList.toggle('has-value',hasValue);
      el.classList.toggle('is-empty-option',!hasValue);
      el.classList.toggle('is-selected',false);

      const title=document.getElementById(titleId);
      const summary=document.getElementById(summaryId);
      // FILLED: show DATA ONLY. Do not repeat UNIT or SPARE PART / MATERIAL
      // inside the selected field; the section label already identifies the field.
      if(title){
        title.textContent=hasValue ? '' : titleText;
        // Hard runtime contract: filled field must never display UNIT/SPARE title.
        title.style.setProperty('display', hasValue ? 'none' : '', 'important');
      }
      if(summary) summary.textContent=hasValue
        ? side.name+' • '+side.status+' • '+side.type+' • Jumlah: '+side.qty
        : summaryText;

      // FILLED: this same field remains data-only. The only interaction is
      // the dedicated dropdown at the right side of the full-width field.
      if(hasValue){
        el.removeAttribute('role');
        el.removeAttribute('tabindex');
        el.removeAttribute('aria-haspopup');
        el.onclick=null;
        el.onkeydown=null;
        return;
      }

      // EMPTY: this field is the only selectable button.
      el.setAttribute('role','button');
      el.setAttribute('tabindex','0');
      el.setAttribute('aria-haspopup','dialog');
      el.onclick=()=>openSparePartUnitModal(kind);
      el.onkeydown=(event)=>{
        if(event.key==='Enter' || event.key===' '){
          event.preventDefault();
          openSparePartUnitModal(kind);
        }
      };
    };

    renderSide('spmuUnitChoice','UNIT',unit,unitHas);
    renderSide('spmuSpareChoice','SPARE PART / MATERIAL',spare,spareHas);

    // Jika satu sisi sudah terisi, field yang tampil HANYA field tersebut.
    // Sisi yang kosong disembunyikan agar pengguna tidak melihat label
    // UNIT/SPARE PART yang berlawanan. Perpindahan jenis dilakukan melalui
    // menu aksi dan tetap melewati konfirmasi penggantian.
    const unitChoice=document.getElementById('spmuUnitChoice');
    const spareChoice=document.getElementById('spmuSpareChoice');
    if(unitChoice) unitChoice.style.setProperty(
      'display',
      (unitHas || !spareHas) ? 'flex' : 'none',
      'important'
    );
    if(spareChoice) spareChoice.style.setProperty(
      'display',
      (spareHas || !unitHas) ? 'flex' : 'none',
      'important'
    );

    const actionWrap=document.getElementById('spmuActionMenuWrap');
    if(actionWrap){
      actionWrap.hidden=!(unitHas || spareHas);
      actionWrap.classList.toggle('spmu-action-compact',!spareCategory);
    }

    // Kontrak UI: satu laporan baru hanya menampilkan satu field SPMU.
    // Data historis yang kebetulan memiliki dua sisi tetap tidak diubah di sini;
    // tetapi field aktif tidak diberi label UNIT/SPARE PART tambahan.
  }

  // MOBILE KEYBOARD SMART SCROLL STATE — restored from 2026-10-03 checkpoint.
  // These state variables are required by the focusin/change/viewport handlers.
  // Without them, clearKeyboardMoveTimers() throws before any scroll can run.
  keyboardFocusedField = null;
  keyboardScrollTarget = null;
  keyboardMoveTimers = [];
  keyboardResizeTimer = null;
  keyboardOriginalPadding = null;

  function getKeyboardContent(){
    return document.querySelector('.content');
  }

  function isKeyboardFieldVisible(field){
    if(!field || !field.matches) return false;
    if(!field.matches('#page-input input, #page-input textarea, #page-input select')) return false;
    if(field.disabled || field.hidden) return false;
    // Kolom di dalam jendela (Unit/Spare Part, tanggal, Item Baru, dsb.) melayang di atas form.
    // Jangan menggeser halaman di belakangnya: dulu setelah jendela Unit dibuka, halaman
    // digeser ke bagian Spare Part lalu 0,2 detik kemudian meloncat ke paling atas.
    if(field.closest('[role="dialog"], [aria-modal="true"], .modal-bg, .modal, .spmu-modal, #sparePartUnitModalHost, .datetime-picker-modal')) return false;

    const style = getComputedStyle(field);
    if(style.display === 'none' || style.visibility === 'hidden') return false;
    if(parseFloat(style.opacity || '1') === 0) return false;
    if(style.pointerEvents === 'none') return false;

    const rect = field.getBoundingClientRect();
    // Jangan pernah menjadikan elemen placeholder/hidden picker sebagai
    // target scroll. Kategori dan Area Kerja memiliki native control
    // 1x1px yang sengaja disembunyikan dan dikendalikan oleh tombol picker.
    if(rect.width <= 2 || rect.height <= 2) return false;
    if(field.getClientRects().length === 0) return false;

    return true;
  }

  function getNextKeyboardField(field){
    // Setelah ITEM dipilih, pengguna masuk ke bagian paling bawah form.
    // Target harus langsung ke tombol Simpan Laporan supaya Keterangan
    // dan tombol Simpan ikut terlihat, bukan berhenti di Keterangan saja.
    if(field && field.id === 'Item'){
      return document.getElementById('btnSaveInput') || field;
    }

    const fields = Array.from(
      document.querySelectorAll(
        '#page-input input:not([type="hidden"]), #page-input textarea, #page-input select'
      )
    ).filter(isKeyboardFieldVisible);

    const index = fields.indexOf(field);

    // Jika field berikutnya tersedia, jadikan itu target.
    // Ini membuat pengguna langsung melihat field yang akan diisi.
    if(index >= 0 && index < fields.length - 1){
      return fields[index + 1];
    }

    // Field terakhir: tidak ada field berikutnya, jadi tetap jaga
    // field aktif agar terlihat nyaman di atas keyboard.
    return field;
  }

  function clearKeyboardMoveTimers(){
    keyboardMoveTimers.forEach(function(timer){ clearTimeout(timer); });
    keyboardMoveTimers = [];
    if(keyboardResizeTimer){
      clearTimeout(keyboardResizeTimer);
      keyboardResizeTimer = null;
    }
  }

  function restoreKeyboardSpacer(){
    const content = getKeyboardContent();
    if(!content) return;

    if(keyboardOriginalPadding !== null){
      content.style.paddingBottom = keyboardOriginalPadding;
      keyboardOriginalPadding = null;
    }
  }

  function extendKeyboardBottomSpace(){
    const content = getKeyboardContent();
    if(!content) return;

    if(keyboardOriginalPadding === null){
      keyboardOriginalPadding = content.style.paddingBottom || '';
    }

    const currentPadding = parseFloat(
      getComputedStyle(content).paddingBottom || '0'
    ) || 0;

    // ITEM berada dekat bagian bawah form. Android dapat berhenti pada
    // batas maxScroll sehingga tombol Simpan masih berada di bawah layar.
    // Tambahkan ruang nyata ke scroll container agar bagian paling bawah
    // benar-benar dapat dinaikkan ke area yang terlihat.
    const viewportHeight = window.visualViewport
      ? window.visualViewport.height
      : window.innerHeight;

    const bottomSpace = Math.max(280, Math.round(viewportHeight * 0.35));
    if(currentPadding < bottomSpace){
      content.style.paddingBottom = bottomSpace + 'px';
    }
  }

  function moveActiveFieldAboveKeyboard(behavior){
    const field = keyboardScrollTarget || keyboardFocusedField || document.activeElement;
    const isFormField = field && field.matches &&
      field.matches('#page-input input, #page-input textarea, #page-input select');
    const isSaveButton = field && field.id === 'btnSaveInput';
    if(!field || (!isFormField && !isSaveButton)) return;

    const content = getKeyboardContent();
    if(!content) return;

    const mobile = window.matchMedia
      ? window.matchMedia('(max-width: 768px)').matches
      : true;
    if(!mobile) return;

    try{
      const vv = window.visualViewport;
      const viewportTop = vv ? vv.offsetTop : 0;
      const viewportHeight = vv ? vv.height : window.innerHeight;
      const viewportBottom = viewportTop + viewportHeight;

      // Jarak target: 33px antara field tujuan dan bagian atas keyboard.
      const GAP = 33;

      const keyboardHeight = Math.max(0, window.innerHeight - viewportHeight);

      if(keyboardHeight > 80 && keyboardOriginalPadding === null){
        keyboardOriginalPadding = content.style.paddingBottom || '';
      }

      // Ruang tambahan agar field tujuan yang berada di bawah
      // tetap dapat digeser sampai 33px di atas keyboard.
      if(keyboardHeight > 80){
        const currentPadding = parseFloat(
          getComputedStyle(content).paddingBottom || '0'
        ) || 0;
        const requiredPadding = Math.max(
          currentPadding,
          keyboardHeight + GAP + 80
        );
        content.style.paddingBottom = requiredPadding + 'px';
      }

      // JANGAN memanggil scrollIntoView().
      // Android Chrome sendiri sudah melakukan native auto-scroll saat
      // keyboard/focus berubah. scrollIntoView() di sini akan menjadi scroll
      // kedua sebelum content.scrollTo() dan menyebabkan form meloncat.
      // Kita hanya membaca posisi AKHIR target lalu melakukan satu koreksi
      // pada .content.
      const rect = field.getBoundingClientRect();

      // Untuk field biasa gunakan jarak 33px dari keyboard seperti sebelumnya.
      // TINDAKAN sedikit berbeda: setelah keyboard terbuka, Android sering
      // sudah membuat Tindakan terlihat tetapi terlalu dekat dengan keyboard.
      // Karena itu Tindakan diarahkan ke posisi yang lebih nyaman (120px dari
      // batas keyboard), sehingga tetap ada ruang untuk mengetik.
      const safeTop = viewportTop + 20;

      // TINDAKAN mengikuti posisi visual seperti desain yang diinginkan:
      // bagian atas textarea berada sekitar 450px dari atas viewport.
      // Dari pengujian perangkat, posisi ini menghasilkan tampilan seperti
      // Gambar 2: Tindakan berada di area tengah-atas dan field setelahnya
      // ikut terlihat. Ini sengaja hanya berlaku untuk Tindakan.
      // Posisi khusus hanya berlaku saat TINDAKAN benar-benar sedang difokuskan.
      // Saat Masalah/Kegiatan fokus, Tindakan tetap diperlakukan sebagai
      // next-field biasa agar perilaku checkpoint Ruang -> Masalah -> Tindakan
      // tidak berubah.
      const tindakanIsActive = keyboardFocusedField && keyboardFocusedField.id === 'Tindakan';
      // Screenshot pengguna diukur dalam pixel fisik, sedangkan getBoundingClientRect()
      // memakai CSS pixel. Gunakan ~46.992% tinggi visual viewport agar target tetap
      // setara secara visual di perangkat DPR tinggi; batasi maksimum 450 CSS px.
      const TINDAKAN_TARGET_TOP = viewportTop + Math.min(450, Math.round(viewportHeight * 0.53));

      let delta;
      if(tindakanIsActive){
        // Hanya naik. Jika Tindakan sudah berada pada/di atas posisi target,
        // jangan menggeser form kembali ke bawah.
        delta = rect.top - TINDAKAN_TARGET_TOP;
        if(delta <= 2) return;

        // Jangan pernah menarik viewport melewati batas aman atas.
        if(rect.top - delta < safeTop){
          delta = rect.top - safeTop;
        }
      }else{
        // Field lain tetap memakai aturan lama: bagian bawah target
        // diposisikan 33px di atas keyboard.
        const targetBottom = viewportBottom - GAP;
        delta = rect.bottom - targetBottom;
      }

      // Jangan menarik field ke bawah melewati batas aman atas viewport.
      if(rect.top - delta < safeTop){
        delta = rect.top - safeTop;
      }

      if(Math.abs(delta) < 2) return;

      const maxScroll = Math.max(
        0,
        content.scrollHeight - content.clientHeight
      );

      const nextTop = Math.max(
        0,
        Math.min(content.scrollTop + delta, maxScroll)
      );

      if(Math.abs(nextTop - content.scrollTop) < 2) return;

      content.scrollTo({
        top: nextTop,
        // Tindakan aktif harus berpindah deterministik setelah keyboard terbuka;
        // field berikutnya dari Masalah/Kegiatan tetap memakai perilaku normal.
        behavior: tindakanIsActive ? 'auto' : (behavior || 'smooth')
      });
    }catch(err){
      console.warn('Keyboard smart scroll:', err);
    }
  }

})();
