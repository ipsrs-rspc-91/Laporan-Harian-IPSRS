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
/*
 * Modul FORM INPUT: Pelapor/No LK, jendela dan menu aksi Unit/Spare Part (SPMU).
 * Gulir otomatis (keyboard HP dan tombol Simpan) ada di keyboard-scroll.js.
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
    // Temuan S14 (09-12-2026): tanda wajib mengikuti semua kategori penggantian, termasuk
    // PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT, sama dengan validasi simpan. Dulu hanya kategori spare part.
    const wajibSpmu=isPenggantianCategory_(kategoriValue);
    if(group){
      group.classList.toggle('has-value',unitHas || spareHas);
      group.classList.toggle('has-unit-value',unitHas);
      group.classList.toggle('has-spare-value',spareHas);
      group.classList.toggle('has-both-value',unitHas && spareHas);
      // Kategori penggantian menjadikan SPMU field wajib.
      // Border wajib tetap merah sebelum dan sesudah data lengkap;
      // status missing hanya dipakai untuk validasi aksesibilitas.
      group.classList.toggle('spmu-category-spare',wajibSpmu);
      group.classList.toggle('spmu-required-missing',wajibSpmu && !(unitHas || spareHas));
      group.setAttribute('aria-required',wajibSpmu ? 'true' : 'false');
      group.setAttribute('aria-invalid',wajibSpmu && !(unitHas || spareHas) ? 'true' : 'false');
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

  // 09-12-2026: tanda hijau kolom Ruangan (gaya langsung) dihapus. Kolom Ruangan selalu wajib isi dan
  // garis merah wajib isi memakai !important, sehingga tanda itu tidak pernah terlihat. Warna kolom
  // terisi sudah ditangani satu sistem di required-fields-ui.js.
  function initFormInputFields_(){
    const fields = ['SparePartUnit','Type','Jumlah'];
    fields.forEach(id => {
      const el = document.getElementById(id);
      if(el) el.addEventListener('input', updateSparePartToggleStatus);
    });
    syncSparePartSection();
  }
  // Inisialisasi setelah DOM form tersedia (dulu di form-input-layout.js).
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFormInputFields_);
  else initFormInputFields_();
})();
