/*
 * Modul FORM INPUT: posisi field di atas keyboard, tombol Simpan, inisialisasi bagian SPMU, modal tambah kategori.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.openTambahKategoriModal = openTambahKategoriModal;
  window.closeTambahKategoriModal = closeTambahKategoriModal;
  window.simpanKategoriBaru = simpanKategoriBaru;
  // ============================================================
  // POSISI SELECT BAWAH FORM
  // Area Kerja + Item tetap memakai target tombol Simpan.
  // KATEGORI sengaja DIPISAH: setelah dipilih, posisi Kategori harus tetap
  // dekat posisi semula agar label "KATEGORI" tetap terlihat di HP.
  // ============================================================

  // Khusus Kategori: jangan memaksa scroll ke tombol Simpan.
  // Jika Kategori sudah terlihat, tidak ada scroll tambahan.
  // Jika browser Android menaruhnya terlalu dekat/di bawah batas viewport,
  // cukup koreksi seperlunya dengan jarak atas yang aman.
  function positionKategoriField(){
    const content = getKeyboardContent();
    const field = document.getElementById('KategoriModalTrigger');

    // KATEGORI memakai tombol picker yang terlihat; #Kategori adalah
    // <select> native yang sengaja disembunyikan 1x1px. Jangan pernah
    // menghitung posisi scroll dari select tersembunyi tersebut.
    if(!content || !field) return;

    const mobile = window.matchMedia
      ? window.matchMedia('(max-width: 768px)').matches
      : true;
    if(!mobile) return;

    try{
      const vv = window.visualViewport;
      const viewportTop = vv ? vv.offsetTop : 0;
      const viewportHeight = vv ? vv.height : window.innerHeight;
      const viewportBottom = viewportTop + viewportHeight;
      const GAP = 33;

      const rect = field.getBoundingClientRect();

      // Jika Kategori sudah terlihat utuh di area viewport, PERTAHANKAN
      // posisi sekarang. Ini penting setelah Tindakan: Kategori sudah
      // terlihat seperti screenshot pengguna dan tidak boleh meloncat.
      const visibleTop = viewportTop + 20;
      const visibleBottom = viewportBottom - GAP;
      if(rect.top >= visibleTop && rect.bottom <= visibleBottom) return;

      // Hanya koreksi seperlunya jika Kategori benar-benar keluar viewport.
      let delta = 0;
      if(rect.bottom > visibleBottom){
        delta = rect.bottom - visibleBottom;
      }else if(rect.top < visibleTop){
        delta = rect.top - visibleTop;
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

      content.scrollTo({top:nextTop, behavior:'auto'});
    }catch(err){
      console.warn('Kategori smart scroll:', err);
    }
  }
  // Setelah Area Kerja / Item dipilih, tombol Simpan Laporan
  // tetap menjadi target agar bagian bawah form dapat langsung digunakan.
  // .content adalah scroll container utama, jadi posisi dihitung terhadap
  // visual viewport Android (termasuk saat keyboard masih terbuka).
  function positionInputSaveButton(){
    const content = getKeyboardContent();
    const button = document.getElementById('btnSaveInput');
    if(!content || !button) return;

    const mobile = window.matchMedia
      ? window.matchMedia('(max-width: 768px)').matches
      : true;
    if(!mobile) return;

    try{
      const vv = window.visualViewport;
      const viewportTop = vv ? vv.offsetTop : 0;
      const viewportHeight = vv ? vv.height : window.innerHeight;
      const viewportBottom = viewportTop + viewportHeight;
      const GAP = 16;
      const keyboardHeight = Math.max(0, window.innerHeight - viewportHeight);

      // Saat keyboard masih terbuka, beri ruang agar tombol benar-benar dapat
      // dinaikkan sampai di atas keyboard, bukan berhenti di maxScroll lama.
      if(keyboardHeight > 80){
        if(keyboardOriginalPadding === null){
          keyboardOriginalPadding = content.style.paddingBottom || '';
        }
        const currentPadding = parseFloat(
          getComputedStyle(content).paddingBottom || '0'
        ) || 0;
        // Batasi spacer agar tidak membuat area kosong besar di bawah form.
        // Spacer hanya memberi tambahan ruang scroll, bukan menggantikan
        // tinggi keyboard.
        const viewportBasedSpace = Math.round(viewportHeight * 0.35);
        const requiredPadding = Math.max(
          currentPadding,
          280,
          viewportBasedSpace
        );
        if(currentPadding < requiredPadding){
          content.style.paddingBottom = requiredPadding + 'px';
        }
      }

      const rect = button.getBoundingClientRect();
      const desiredBottom = viewportBottom - GAP;
      const delta = rect.bottom - desiredBottom;

      // Jika tombol sudah terlihat di atas keyboard/viewport, jangan geser.
      if(delta <= 2 && rect.top >= viewportTop + 8) return;

      let nextTop = content.scrollTop + delta;
      const maxScroll = Math.max(0, content.scrollHeight - content.clientHeight);
      nextTop = Math.max(0, Math.min(nextTop, maxScroll));

      content.scrollTo({top: nextTop, behavior:'auto'});
    }catch(err){
      console.warn('Save button positioning:', err);
    }
  }

  function scheduleInputSaveButtonPosition(){
    if(!window.matchMedia || !window.matchMedia('(max-width: 768px)').matches) return;
    [60, 180, 360, 600].forEach(function(delay){
      keyboardMoveTimers.push(setTimeout(function(){
        positionInputSaveButton();
      }, delay));
    });
  }

  // VISUAL COMPLETION FIELD: setelah Ruangan terisi dan user berpindah
  // ke field berikutnya, kotak Ruangan diberi tanda hijau muda.
  // Hanya visual; tidak mengubah nilai, validasi, atau payload laporan.
  function syncRuanganCompletedState_(){
    const el = document.getElementById('Ruang');
    if(!el) return;

    const filled = String(el.value || '').trim().length > 0;
    el.classList.toggle('ipsrs-field-complete', filled);

    // Inline style memastikan indikator tetap konsisten walaupun ada
    // style form/focus lain yang berubah. Saat kosong, kembali ke style normal.
    if(filled){
      el.style.backgroundColor = '#e8f5e9';
      el.style.borderColor = '#81c784';
    }else{
      el.style.backgroundColor = '';
      el.style.borderColor = '';
    }
  }

  function initMasalahKegiatanAutoScroll(){
    if(document.documentElement.dataset.keyboardSmartScrollBound === '1') return;
    document.documentElement.dataset.keyboardSmartScrollBound = '1';

    document.addEventListener('focusin', function(event){
      const field = event.target;
      if(!isKeyboardFieldVisible(field)) return;

      if(field.id === 'MasalahKegiatan'){
        syncRuanganCompletedState_();
      }

      clearKeyboardMoveTimers();

      // Kategori sengaja tidak memakai target tombol Simpan.
      // Tujuannya agar setelah memilih kategori, label KATEGORI tetap terlihat.
      if(field.id === 'Kategori'){
        keyboardFocusedField = field;
        keyboardScrollTarget = field;
        [60, 180, 360].forEach(function(delay){
          keyboardMoveTimers.push(setTimeout(function(){
            positionKategoriField();
          }, delay));
        });
        return;
      }

      // Area Kerja dan Item tetap memakai target tombol Simpan.
      if(field.id === 'AreaKerja' || field.id === 'Item'){
        keyboardFocusedField = field;
        keyboardScrollTarget = document.getElementById('btnSaveInput') || field;

        // Pastikan tersedia ruang scroll tambahan saat keyboard Android terbuka.
        extendKeyboardBottomSpace();
        scheduleInputSaveButtonPosition();
        return;
      }

      keyboardFocusedField = field;

      // TINDAKAN adalah field terakhir dari rangkaian input utama.
      // Jangan meneruskan target ke Keterangan: pada Android native
      // auto-scroll dapat sudah memindahkan viewport, lalu koreksi terhadap
      // Keterangan menghasilkan delta negatif dan content.scrollTo() dapat
      // ter-clamp ke scrollTop 0 (form meloncat ke paling atas).
      // Karena itu saat Tindakan difokuskan, target tetap Tindakan sendiri.
      if(field.id === 'Tindakan'){
        keyboardScrollTarget = field;
      }else{
        // Field normal selalu menargetkan SATU FIELD DI BAWAHNYA.
        // Contoh: Ruang -> Masalah/Kegiatan -> Tindakan.
        keyboardScrollTarget = getNextKeyboardField(field);
      }

      const content = getKeyboardContent();
      if(content && keyboardOriginalPadding === null){
        keyboardOriginalPadding = content.style.paddingBottom || '';
      }

      // Beri Android waktu menyelesaikan native auto-scroll + resize
      // keyboard. Setelah itu hanya SATU koreksi proporsional.
      keyboardMoveTimers.push(setTimeout(function(){
        moveActiveFieldAboveKeyboard('auto');
      }, 220));
    });

    document.addEventListener('change', function(event){
      // Restore draft otomatis bukan pilihan petugas: jangan auto-scroll.
      if(event && event.__ipsrsDraftRestore) return;
      // Android dapat mengubah nilai <select> tanpa memindahkan fokus secara
      // konsisten. Kategori diperlakukan khusus agar tidak melompat terlalu
      // jauh ke atas setelah pilihan dibuat.
      if(event.target && event.target.id === 'Kategori'){
        keyboardFocusedField = event.target;
        keyboardScrollTarget = event.target;
        clearKeyboardMoveTimers();
        [60, 180, 360].forEach(function(delay){
          keyboardMoveTimers.push(setTimeout(function(){
            positionKategoriField();
          }, delay));
        });
        return;
      }

      // Area Kerja dan Item tetap menggunakan target tombol Simpan.
      if(event.target && (
        event.target.id === 'AreaKerja' ||
        event.target.id === 'Item'
      )){
        keyboardFocusedField = event.target;
        keyboardScrollTarget = document.getElementById('btnSaveInput') || event.target;
        clearKeyboardMoveTimers();

        // Tambahkan ruang bawah sebelum menghitung posisi. Ini penting saat
        // keyboard Android masih terbuka sehingga tombol tidak berhenti
        // sebagian di bawah batas viewport.
        extendKeyboardBottomSpace();
        scheduleInputSaveButtonPosition();
      }
    });

    document.addEventListener('focusout', function(event){
      if(event.target !== keyboardFocusedField) return;

      clearKeyboardMoveTimers();

      keyboardFocusedField = null;
      keyboardScrollTarget = null;

      setTimeout(function(){
        if(!keyboardFocusedField) restoreKeyboardSpacer();
      }, 250);
    });

    function keyboardViewportResize(){
      if(!keyboardFocusedField) return;

      clearTimeout(keyboardResizeTimer);
      keyboardResizeTimer = setTimeout(function(){
        // KATEGORI HARUS mengikuti aturan khususnya sendiri.
        // Jangan pernah menjalankan moveActiveFieldAboveKeyboard() untuk
        // Kategori karena fungsi tersebut dapat menarik form terlalu jauh
        // ke atas dan membuat label KATEGORI hilang.
        if(keyboardFocusedField.id === 'Kategori'){
          positionKategoriField();
          return;
        }

        moveActiveFieldAboveKeyboard('smooth');
      }, 50);
    }

    if(window.visualViewport){
      // Hanya resize yang digunakan untuk mendeteksi perubahan ukuran akibat
      // keyboard. JANGAN re-trigger scroll pada setiap visualViewport.scroll:
      // content.scrollTo() e Android native scroll sama-sama dapat disparar
      // event tersebut dan menciptakan loop/double-scroll.
      window.visualViewport.addEventListener(
        'resize',
        keyboardViewportResize,
        {passive:true}
      );
    }

    window.addEventListener('resize', keyboardViewportResize, {passive:true});
  }

  function initSparePartSection(){
    const ruang = document.getElementById('Ruang');
    if(ruang){
      ruang.addEventListener('input', syncRuanganCompletedState_);
      ruang.addEventListener('change', syncRuanganCompletedState_);
      ruang.addEventListener('blur', syncRuanganCompletedState_);
      syncRuanganCompletedState_();
    }

    const fields = ['SparePartUnit','Type','Jumlah'];
    fields.forEach(id => {
      const el = document.getElementById(id);
      if(el) el.addEventListener('input', updateSparePartToggleStatus);
    });
    syncSparePartSection();
  }
  // KOMPUTER (layar lebih dari 768 px): setelah Item dipilih atau Status diklik, halaman digeser
  // sekali sampai tombol Simpan Laporan terlihat, tanpa membuat kolom Item hilang dari layar.
  // Tidak memakai saat klik Item karena dropdown bawaan browser dapat tertutup bila halaman bergerak.
  // Permintaan KA IPSRS 07-12-2026. Tampilan HP tetap memakai geser otomatis di atas keyboard.
  function isDesktopInput_(){
    return !!(window.matchMedia && window.matchMedia('(min-width: 769px)').matches);
  }
  function scrollDesktopToSave_(){
    if(!isDesktopInput_()) return;
    const content = getKeyboardContent();
    const save = document.getElementById('btnSaveInput');
    const item = document.getElementById('Item');
    if(!content || !save || !item) return;
    const page = document.getElementById('page-input');
    if(page && page.classList.contains('hidden')) return;
    const area = content.getBoundingClientRect();
    const saveRect = save.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const MARGIN = 16;
    // Jarak yang perlu digeser agar tombol Simpan terlihat utuh di bawah.
    let delta = saveRect.bottom - (area.bottom - MARGIN);
    if(delta <= 0) return;
    // Batasi agar kolom Item tetap terlihat di bagian atas area isi.
    const maxDelta = itemRect.top - (area.top + MARGIN);
    if(maxDelta <= 0) return;
    delta = Math.min(delta, maxDelta);
    try{ content.scrollBy({ top: delta, behavior: 'smooth' }); }
    catch(_e){ content.scrollTop += delta; }
  }
  function initDesktopSaveAutoScroll_(){
    if(document.documentElement.dataset.desktopSaveScrollBound === '1') return;
    document.documentElement.dataset.desktopSaveScrollBound = '1';
    document.addEventListener('change', function(event){
      const t = event.target;
      if(t && t.id === 'Item' && t.value) setTimeout(scrollDesktopToSave_, 80);
    });
    document.addEventListener('click', function(event){
      const btn = event.target && event.target.closest ? event.target.closest('#page-input [onclick^="selectInputStatus"]') : null;
      if(btn) setTimeout(scrollDesktopToSave_, 80);
    });
  }

  // Inisialisasi UI Spare Part/Unit setelah DOM form tersedia.
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){
      initSparePartSection();
      initMasalahKegiatanAutoScroll();
      initDesktopSaveAutoScroll_();
    });
  }else{
    initSparePartSection();
    initMasalahKegiatanAutoScroll();
    initDesktopSaveAutoScroll_();
  }

  function openTambahKategoriModal(){
    setMsg('kategoriBaruMsg', 'Kategori baku sudah dikunci. Penambahan kategori baru tidak diizinkan.', true);
    return false;
  }
  function closeTambahKategoriModal(){
    document.getElementById('kategoriModalBg').classList.remove('show');
    // Batal -> pastikan select tetap/kembali ke kosong (sesuai spesifikasi).
    const sel = document.getElementById('Kategori');
    if(sel.value === ADD_NEW_VALUE) sel.value = '';
  }
  async function simpanKategoriBaru(){
    const nama = document.getElementById('kategoriBaruInput').value.trim();
    if(!nama){ setMsg('kategoriBaruMsg', 'Nama kategori wajib diisi.', true); return; }
    setMsg('kategoriBaruMsg', 'Menyimpan...');
    try{
      const json = await authRun('apiTambahKategori', nama, MASTER_KATEGORI);
      if(json && json.ok){
        if(!MASTER_KATEGORI.some(x => String(x).trim().toLowerCase() === String(json.kategori).trim().toLowerCase())){
          MASTER_KATEGORI.push(json.kategori);
        }
        appendKategoriOption(json.kategori);
        document.getElementById('Kategori').value = json.kategori;
        closeTambahKategoriModal();
        setMsg('msgInput', 'Kategori "' + json.kategori + '" ditambahkan & dipilih.');
      } else {
        setMsg('kategoriBaruMsg', (json && json.msg) ? json.msg : 'Gagal menambah kategori.', true);
      }
    }catch(err){
      setMsg('kategoriBaruMsg', 'Error: ' + (err && err.message ? err.message : err), true);
    }
  }

})();
