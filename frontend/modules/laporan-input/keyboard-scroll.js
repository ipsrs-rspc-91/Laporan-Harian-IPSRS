/*
 * Modul FORM INPUT: gulir otomatis Form Input.
 *  1. HP (lebar 768 px ke bawah): field yang sedang diketik, Kategori, dan tombol Simpan tetap terlihat di atas keyboard.
 *  2. Komputer (lebih dari 768 px): setelah Item dipilih atau Status diklik, halaman digeser sampai tombol Simpan terlihat.
 * Dikumpulkan 09-12-2026 dari form-input-ui.js (keadaan dan fungsi bantu) dan form-input-layout.js (penanganan kejadian);
 * isi logika tidak diubah. Satu-satunya fungsi yang dipakai modul lain: getKeyboardContent (gulir bagian Unit/Spare Part).
 */
(function(){
  window.getKeyboardContent = getKeyboardContent;

  function isMobileInput_(){
    return window.matchMedia ? window.matchMedia('(max-width: 768px)').matches : true;
  }

  // Keadaan gulir keyboard: milik modul ini saja (dulu variabel umum yang dibagi dua file).
  let keyboardFocusedField = null;
  let keyboardScrollTarget = null;
  let keyboardMoveTimers = [];
  let keyboardResizeTimer = null;
  let keyboardOriginalPadding = null;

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

  function positionKategoriField(){
    const content = getKeyboardContent();
    const field = document.getElementById('KategoriModalTrigger');

    // KATEGORI memakai tombol picker yang terlihat; #Kategori adalah
    // <select> native yang sengaja disembunyikan 1x1px. Jangan pernah
    // menghitung posisi scroll dari select tersembunyi tersebut.
    if(!content || !field) return;

    if(!isMobileInput_()) return;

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

    if(!isMobileInput_()) return;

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
    if(!window.matchMedia || !isMobileInput_()) return;
    [60, 180, 360, 600].forEach(function(delay){
      keyboardMoveTimers.push(setTimeout(function(){
        positionInputSaveButton();
      }, delay));
    });
  }

  // Kategori: tetap dekat posisi semula agar label KATEGORI terlihat (tidak menuju tombol Simpan).
  function focusKategoriField_(field){
    keyboardFocusedField = field;
    keyboardScrollTarget = field;
    [60, 180, 360].forEach(function(delay){
      keyboardMoveTimers.push(setTimeout(positionKategoriField, delay));
    });
  }

  // Area Kerja dan Item: targetnya tombol Simpan. Ruang bawah ditambah dulu agar tombol
  // tidak berhenti sebagian di bawah keyboard Android.
  function focusAreaOrItemField_(field){
    keyboardFocusedField = field;
    keyboardScrollTarget = document.getElementById('btnSaveInput') || field;
    extendKeyboardBottomSpace();
    scheduleInputSaveButtonPosition();
  }

  function initKeyboardSmartScroll_(){
    if(document.documentElement.dataset.keyboardSmartScrollBound === '1') return;
    document.documentElement.dataset.keyboardSmartScrollBound = '1';

    document.addEventListener('focusin', function(event){
      const field = event.target;
      if(!isKeyboardFieldVisible(field)) return;

      clearKeyboardMoveTimers();

      // Kategori sengaja tidak memakai target tombol Simpan.
      // Tujuannya agar setelah memilih kategori, label KATEGORI tetap terlihat.
      if(field.id === 'Kategori'){
        focusKategoriField_(field);
        return;
      }

      // Area Kerja dan Item tetap memakai target tombol Simpan.
      if(field.id === 'AreaKerja' || field.id === 'Item'){
        focusAreaOrItemField_(field);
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
        clearKeyboardMoveTimers();
        focusKategoriField_(event.target);
        return;
      }

      // Area Kerja dan Item tetap menggunakan target tombol Simpan.
      if(event.target && (
        event.target.id === 'AreaKerja' ||
        event.target.id === 'Item'
      )){
        clearKeyboardMoveTimers();
        focusAreaOrItemField_(event.target);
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
      // content.scrollTo() dan gulir bawaan Android sama-sama dapat memicu
      // kejadian tersebut dan menciptakan loop/double-scroll.
      window.visualViewport.addEventListener(
        'resize',
        keyboardViewportResize,
        {passive:true}
      );
    }

    window.addEventListener('resize', keyboardViewportResize, {passive:true});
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

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){
      initKeyboardSmartScroll_();
      initDesktopSaveAutoScroll_();
    });
  }else{
    initKeyboardSmartScroll_();
    initDesktopSaveAutoScroll_();
  }
})();
