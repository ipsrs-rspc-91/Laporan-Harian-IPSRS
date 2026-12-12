/* ============================================================
   Modul KATEGORI: jendela pemilih kategori bertahap di Form Input.
   Daftar kategori induk dibaca dari data master database (MASTER_KATEGORI), bukan ditulis di sini.
   Gaya: modules/kategori/kategori.css. Tidak mengubah data laporan lama.
   ============================================================ */
(function(){
  'use strict';

  // Daftar resmi 12 kategori (keputusan KA IPSRS 10-12-2026). PEMELIHARAAN dan PERBAIKAN punya pertanyaan lanjutan
  // "saja" atau "dengan penggantian spare part / material / unit"; jawabannya disimpan di #KategoriPenggantian,
  // kategorinya tetap salah satu dari 12 (nama kategori lama tidak dipakai lagi).
  const BASE = 'PEMELIHARAAN';
  const REPAIR = 'PERBAIKAN';
  const TEKS_PENGGANTIAN = 'DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT';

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
            <button type="button" class="ipsrs-kat-choice" data-kat-direct="tanpa">
              <span class="ipsrs-kat-choice-title">PEMELIHARAAN SAJA</span>
            </button>
            <button type="button" class="ipsrs-kat-choice" data-kat-direct="dengan">
              <span class="ipsrs-kat-choice-title">PEMELIHARAAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT</span>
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
        finishKategori(value, false);
      });
    }

    // Audit ulang 12-12-2026: buildModals dipanggil setiap jendela dibuka, sehingga dulu setiap pembukaan menambah
    // pemasang klik baru dan satu klik "PEMELIHARAAN SAJA" menjalankan finishKategori berkali-kali. Kini sekali saja.
    document.querySelectorAll('[data-kat-direct]').forEach(btn => {
      if(btn.dataset.katBound) return;
      btn.dataset.katBound = '1';
      btn.addEventListener('click', function(){
        finishKategori(BASE, this.dataset.katDirect === 'dengan');
      });
    });

    document.querySelectorAll('[data-kat-repair]').forEach(btn => {
      if(btn.dataset.katBound) return;
      btn.dataset.katBound = '1';
      btn.addEventListener('click', function(){
        finishKategori(REPAIR, this.dataset.katRepair === 'dengan');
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
    aturPenggantian_(false);
  }

  function aturPenggantian_(dengan){
    const tanda = document.getElementById('KategoriPenggantian');
    if(tanda) tanda.value = dengan ? '1' : '';
  }

  function finishKategori(value, denganPenggantian){
    ['ipsrsKategoriModal1','ipsrsKategoriModal3'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.classList.remove('show');
    });
    const sel = document.getElementById('Kategori');
    if(!sel) return;
    aturPenggantian_(denganPenggantian === true && (value === BASE || value === REPAIR));
    let opt = Array.from(sel.options).find(o => o.value === value);
    if(!opt){
      opt = document.createElement('option');
      opt.value = value;
      opt.innerText = value;
      sel.appendChild(opt);
    }
    sel.value = value;
    if(typeof window.syncSparePartSection === 'function') window.syncSparePartSection();
    // Ditandai agar penangkap perubahan di bawah tidak membuka pertanyaan lanjutan lagi untuk pilihan yang sudah selesai.
    const ubah = new Event('change',{bubbles:true});
    ubah.__ipsrsKategoriSelesai = true;
    sel.dispatchEvent(new Event('input',{bubbles:true}));
    sel.dispatchEvent(ubah);
    syncKategoriModalTrigger();
  }

  function syncKategoriModalTrigger(){
    const sel = document.getElementById('Kategori');
    const btn = document.getElementById('KategoriModalTrigger');
    const txt = document.getElementById('KategoriModalTriggerText');
    if(!sel || !btn || !txt) return;
    const value = String(sel.value || '').trim();
    const tanda = document.getElementById('KategoriPenggantian');
    const dengan = !!value && !!tanda && tanda.value === '1' && (value === BASE || value === REPAIR);
    txt.textContent = value ? (dengan ? value + ' ' + TEKS_PENGGANTIAN : value) : 'Pilih kategori…';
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
        // Pilihan yang sudah selesai di jendela ini, atau draf yang dipulihkan, tidak ditanya ulang.
        if(event && (event.__ipsrsKategoriSelesai || event.__ipsrsDraftRestore)) return;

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