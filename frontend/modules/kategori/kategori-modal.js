/* ============================================================
   Modul KATEGORI: jendela pemilih kategori bertahap di Form Input.
   Daftar kategori induk dibaca dari data master database (MASTER_KATEGORI), bukan ditulis di sini.
   Gaya: modules/kategori/kategori.css. Tidak mengubah data laporan lama.
   ============================================================ */
(function(){
  'use strict';

  const BASE = 'PEMELIHARAAN';
  const REPAIR = 'PERBAIKAN';
  const FINAL = {
    terjadwal_tanpa: 'PEMELIHARAAN RUTIN SESUAI JADWAL',
    terjadwal_dengan: 'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
    luar_tanpa: 'PEMELIHARAAN DILUAR JADWAL RUTIN',
    luar_dengan: 'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT',
    perbaikan_tanpa: 'PERBAIKAN SAJA',
    perbaikan_dengan: 'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT'
  };

  // Daftar kategori induk dari data master database (dimuat area-kategori-picker.js setelah login).
  function kategoriIndukList_(){
    return (typeof MASTER_KATEGORI !== 'undefined' && Array.isArray(MASTER_KATEGORI)) ? MASTER_KATEGORI : [];
  }

  function injectModal(id, title, subtitle, bodyHtml){
    if(document.getElementById(id)) return;
    const bg = document.createElement('div');
    bg.id = id;
    bg.setAttribute('role','dialog');
    bg.setAttribute('aria-modal','true');
    bg.innerHTML = `
      <div class="ipsrs-kat-modal">
        <div class="ipsrs-kat-head">
          <div>
            <div class="ipsrs-kat-title">${escapeHtml(title)}</div>
            <div class="ipsrs-kat-sub">${escapeHtml(subtitle)}</div>
          </div>
          <button type="button" class="ipsrs-kat-close" aria-label="Tutup" data-kat-close>×</button>
        </div>
        <div class="ipsrs-kat-body">${bodyHtml}</div>
      </div>`;
    bg.addEventListener('click', function(e){
      if(e.target === bg || e.target.closest('[data-kat-close]')) cancelKategoriFlow();
    });
    document.body.appendChild(bg);
  }

  function buildModals(){
    injectModal(
      'ipsrsKategoriModalRoot',
      'KATEGORI',
      'Pilih kategori pekerjaan',
      `
        <div class="ipsrs-kat-layout" data-kat-root-list></div>`
    );

    injectModal(
      'ipsrsKategoriModal1',
      'PEMELIHARAAN',
      'Pilih jenis pemeliharaan',
      `
        <div class="ipsrs-kat-layout">
          <div class="ipsrs-kat-block green">
            <button type="button" class="ipsrs-kat-choice" data-kat-direct="terjadwal-tanpa">
              <span class="ipsrs-kat-choice-title">PEMELIHARAAN SAJA</span>
            </button>
            <button type="button" class="ipsrs-kat-choice" data-kat-direct="terjadwal-dengan">
              <span class="ipsrs-kat-choice-title">DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT</span>
            </button>
          </div>

          <div class="ipsrs-kat-block yellow">
            <button type="button" class="ipsrs-kat-choice" data-kat-direct="luar-tanpa">
              <span class="ipsrs-kat-choice-title">PEMELIHARAAN SAJA</span>
            </button>
            <button type="button" class="ipsrs-kat-choice" data-kat-direct="luar-dengan">
              <span class="ipsrs-kat-choice-title">DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT</span>
            </button>
          </div>
        </div>`
    );

    injectModal(
      'ipsrsKategoriModal3',
      'PERBAIKAN',
      '',
      `
        <button type="button" class="ipsrs-kat-choice" data-kat-repair="tanpa">
          <span class="ipsrs-kat-choice-title">PERBAIKAN SAJA</span>
        </button>
        <button type="button" class="ipsrs-kat-choice" data-kat-repair="dengan">
          <span class="ipsrs-kat-choice-title">PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT</span>
        </button>`
    );

    const rootList = document.querySelector('[data-kat-root-list]');
    if(rootList && !rootList.__ipsrsBound){
      rootList.__ipsrsBound = true;
      rootList.addEventListener('click', function(event){
        const btn = event.target.closest('[data-kat-root]');
        if(!btn) return;
        const value = btn.dataset.katRoot || '';
        const root = document.getElementById('ipsrsKategoriModalRoot');
        if(root) root.classList.remove('show');
        if(value === BASE){ openScheduleModal(); return; }
        if(value === REPAIR){
          const repair = document.getElementById('ipsrsKategoriModal3');
          if(repair) repair.classList.add('show');
          return;
        }
        finishKategori(value);
      });
    }

    document.querySelectorAll('[data-kat-direct]').forEach(btn => {
      btn.addEventListener('click', function(){
        const map = {
          'terjadwal-tanpa': FINAL.terjadwal_tanpa,
          'terjadwal-dengan': FINAL.terjadwal_dengan,
          'luar-tanpa': FINAL.luar_tanpa,
          'luar-dengan': FINAL.luar_dengan
        };
        const value = map[this.dataset.katDirect];
        if(value) finishKategori(value);
      });
    });

    document.querySelectorAll('[data-kat-repair]').forEach(btn => {
      btn.addEventListener('click', function(){
        const value = this.dataset.katRepair === 'dengan' ? FINAL.perbaikan_dengan : FINAL.perbaikan_tanpa;
        finishKategori(value);
      });
    });

  }

  function openScheduleModal(){
    buildModals();
    document.getElementById('ipsrsKategoriModal3').classList.remove('show');
    document.getElementById('ipsrsKategoriModal1').classList.add('show');
  }

  function cancelKategoriFlow(){
    ['ipsrsKategoriModalRoot','ipsrsKategoriModal1','ipsrsKategoriModal3'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.classList.remove('show');
    });
    const sel = document.getElementById('Kategori');
    if(sel) sel.value = '';
  }

  function finishKategori(value){
    ['ipsrsKategoriModal1','ipsrsKategoriModal3'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.classList.remove('show');
    });
    const sel = document.getElementById('Kategori');
    if(!sel) return;
    let opt = Array.from(sel.options).find(o => o.value === value);
    if(!opt){
      opt = document.createElement('option');
      opt.value = value;
      opt.innerText = value;
      sel.appendChild(opt);
    }
    sel.value = value;
    if(typeof window.syncSparePartSection === 'function') window.syncSparePartSection();
    sel.dispatchEvent(new Event('input',{bubbles:true}));
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    syncKategoriModalTrigger();
  }

  function syncKategoriModalTrigger(){
    const sel = document.getElementById('Kategori');
    const btn = document.getElementById('KategoriModalTrigger');
    const txt = document.getElementById('KategoriModalTriggerText');
    if(!sel || !btn || !txt) return;
    const value = String(sel.value || '').trim();
    txt.textContent = value || 'Pilih kategori…';
    btn.setAttribute('aria-expanded','false');
    btn.classList.toggle('ipsrs-required-field', !value && sel.classList.contains('ipsrs-required-field'));
  }

  // Tombol kategori induk dibentuk ulang setiap jendela dibuka agar selalu sama dengan data master.
  function renderRootChoices_(){
    const list = document.querySelector('[data-kat-root-list]');
    if(!list) return;
    const kategori = kategoriIndukList_();
    list.innerHTML = kategori.length
      ? kategori.map(name => '<button type="button" class="ipsrs-kat-choice" data-kat-root="'+escapeHtml(name)+'"><span class="ipsrs-kat-choice-title">'+escapeHtml(name)+'</span></button>').join('')
      : '<div class="ipsrs-kat-info">Daftar kategori sedang dimuat. Tutup lalu coba lagi sebentar.</div>';
  }

  function openKategoriRootModal(){
    buildModals();
    renderRootChoices_();
    const root = document.getElementById('ipsrsKategoriModalRoot');
    if(root) root.classList.add('show');
  }

  function kategoriModalInstall(){
    const sel = document.getElementById('Kategori');
    const btn = document.getElementById('KategoriModalTrigger');
    if(!sel || !btn) return false;

    buildModals();
    syncKategoriModalTrigger();

    if(!btn.__ipsrsKategoriModalClick){
      btn.addEventListener('click', function(){
        openKategoriRootModal();
      });
      btn.__ipsrsKategoriModalClick = true;
    }

    if(!sel.__ipsrsKategoriModalCapture){
      const modalChangeHandler = function(event){
        const currentSel = document.getElementById('Kategori');
        if(!currentSel) return;

        const value = String(currentSel.value || '').trim();
        if(value === BASE){
          event.preventDefault();
          event.stopImmediatePropagation();
          currentSel.value = '';
          openScheduleModal();
          return;
        }

        if(value === REPAIR){
          event.preventDefault();
          event.stopImmediatePropagation();
          currentSel.value = '';
          buildModals();
          const scheduleModal = document.getElementById('ipsrsKategoriModal1');
          if(scheduleModal) scheduleModal.classList.remove('show');
          const repairModal = document.getElementById('ipsrsKategoriModal3');
          if(repairModal) repairModal.classList.add('show');
        }
      };

      sel.addEventListener('change', modalChangeHandler, true);
      sel.__ipsrsKategoriModalCapture = modalChangeHandler;
    }

    return true;
  }

  function kategoriModalBoot(){
    let tries = 0;
    const timer = setInterval(function(){
      tries++;
      if(kategoriModalInstall() || tries >= 60) clearInterval(timer);
    }, 100);
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kategoriModalBoot, {once:true});
  else kategoriModalBoot();

  // Expose the opener globally so the Form Input trigger remains clickable
  // even if the deferred installer is delayed by another startup script.
  window.__ipsrsOpenKategoriModal = function(){
    openKategoriRootModal();
  };
  window.__ipsrsSyncKategoriModalTrigger = syncKategoriModalTrigger;
})();