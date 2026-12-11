/*
 * Modul CEK LIST UTILITAS (11-12-2026, permintaan KA IPSRS). Modul uji coba pertama (MASTER_PROJECT Bagian 6.4):
 * hanya tampil untuk akun yang diizinkan saklar modul uji (tahap awal: hanya KA IPSRS).
 * Form Input tetap tampil seperti biasa. Di jendela Tanggal & Jam, setelah memilih tanggal lalu jam, tombol OK
 * diganti dua pilihan: kiri "OK [Cek List]" (teks dan garis biru), kanan "OK [LHI]" (teks dan garis hijau); Batal bergaris kuning.
 * - OK LHI: tanggal dan jam dipasang, Form Input biasa.
 * - OK Cek List: tanggal dan jam dipasang, Form Input berlatar biru; Kategori, Area Kerja, dan Item terisi
 *   otomatis dan dikunci. Untuk kembali ke LHI biasa: tombol "Kembali ke LHI" di kanan judul, atau buka lagi
 *   Tanggal & Jam lalu tekan OK [LHI].
 * Laporan tetap disimpan lewat Form Input (apiCreateReport), jadi tetap terhitung sebagai LHI.
 */
(function(){
  const KODE = 'cek-list-utilitas';
  // Isian otomatis mode Cek List (keputusan KA IPSRS 11-12-2026): memakai Area Kerja dan Item yang sudah ada
  // di data master, sehingga menyatu dengan laporan ceklis sebelumnya dan muncul di saringan Laporan.
  const ISIAN = { Kategori: 'PEMERIKSAAN / INSPEKSI', AreaKerja: 'Cek List Utilitas', Item: 'Cek List LVMDP + Gardu PLN + Chiller' };
  const DIKUNCI = ['KategoriModalTrigger', 'areaKerjaPicker', 'Item'];
  let mode = '';   // '' (LHI biasa) atau 'CEK_LIST'

  function halaman(){ return document.getElementById('page-input'); }
  // Tanda mode dipasang di kartu form, bukan di #page-input: perubahan class #page-input dipakai modul draf
  // otomatis sebagai tanda halaman dibuka lalu memulihkan draf (temuan uji 11-12-2026).
  function kartu(){ const p = halaman(); return p ? p.querySelector('.card') : null; }
  function boleh(){
    const p = halaman();
    return !!(p && typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE) && !p.classList.contains('edit-mode'));
  }

  // Dua tombol pilihan di kaki jendela jam (kiri OK Cek List, kanan OK LHI); tombol OK asli disembunyikan.
  function pasangTombol(){
    const kaki = document.getElementById('datetimeFooterTime');
    if(!kaki) return null;
    if(!document.getElementById('cekListTombolPilihan')){
      const grup = document.createElement('div');
      grup.id = 'cekListTombolPilihan';
      grup.innerHTML =
        '<button type="button" class="btn cek-list-btn-ceklis" data-cek-list="CEK_LIST">OK [Cek List]</button>' +
        '<button type="button" class="btn cek-list-btn-lhi" data-cek-list="LHI">OK [LHI]</button>';
      grup.addEventListener('click', function(e){
        const t = e.target.closest('[data-cek-list]');
        if(t) pilih(t.dataset.cekList);
      });
      kaki.appendChild(grup);
    }
    return kaki;
  }

  function pasangBanner(k){
    let b = document.getElementById('cekListBanner');
    if(!b && k){
      b = document.createElement('div');
      b.id = 'cekListBanner';
      b.innerHTML = '<b>Mode Cek List Utilitas.</b> Kategori, Area Kerja, dan Item terisi otomatis. ' +
        'Untuk kembali ke LHI biasa, tekan tombol Kembali ke LHI di kanan atas, atau buka Tanggal &amp; Jam lalu tekan OK [LHI].';
      const grid = k.querySelector('.form-grid');
      if(grid) k.insertBefore(b, grid); else k.prepend(b);
    }
    return b;
  }

  // Tombol "Kembali ke LHI" di kanan judul Input Laporan (permintaan KA IPSRS 11-12-2026):
  // kembali ke form LHI biasa sekali tekan; tanggal, jam, dan isian lain tetap.
  function pasangTombolKembali(){
    const judul = document.getElementById('inputPageTitle');
    if(!judul || !judul.parentElement) return null;
    let t = document.getElementById('cekListKembali');
    if(!t){
      t = document.createElement('button');
      t.type = 'button';
      t.id = 'cekListKembali';
      t.className = 'btn';
      t.textContent = 'Kembali ke LHI';
      t.addEventListener('click', kembaliKeLhi);
      judul.parentElement.insertBefore(t, judul);
    }
    return t;
  }
  function kembaliKeLhi(){
    if(mode !== 'CEK_LIST') return;
    mode = '';
    kosongkanIsian();
    terapkan();
  }

  function kunci(aktif){
    DIKUNCI.forEach(function(id){
      const el = document.getElementById(id);
      if(!el) return;
      if(aktif){ el.setAttribute('aria-disabled', 'true'); el.setAttribute('tabindex', '-1'); }
      else { el.removeAttribute('aria-disabled'); el.removeAttribute('tabindex'); }
    });
  }

  function setNilai(id, nilai){
    if(typeof window.setInputSelectValue === 'function') window.setInputSelectValue(id, nilai);
  }
  function samakanTampilan(){
    if(typeof window.__ipsrsSyncKategoriModalTrigger === 'function') window.__ipsrsSyncKategoriModalTrigger();
    if(typeof window.syncAreaKerjaPicker_ === 'function') window.syncAreaKerjaPicker_();
  }
  // Urutan sama dengan saat Form Input diisi untuk mengedit laporan.
  function isiOtomatis(){
    setNilai('Kategori', ISIAN.Kategori);
    setNilai('AreaKerja', ISIAN.AreaKerja);
    samakanTampilan();
    if(typeof window.refreshItemOptions === 'function') window.refreshItemOptions();
    setNilai('Item', ISIAN.Item);
    if(typeof window.updateRequiredFieldVisuals === 'function') window.updateRequiredFieldVisuals();
  }
  function kosongkanIsian(){
    ['Kategori', 'AreaKerja'].forEach(function(id){ const el = document.getElementById(id); if(el) el.value = ''; });
    samakanTampilan();
    if(typeof window.refreshItemOptions === 'function') window.refreshItemOptions();
    if(typeof window.updateRequiredFieldVisuals === 'function') window.updateRequiredFieldVisuals();
  }

  function pilih(jenis){
    // Tanggal dan jam dipasang oleh fungsi milik Form Input; bila belum lengkap, jendela tetap terbuka.
    if(typeof window.applyDateTimePicker !== 'function') return;
    window.applyDateTimePicker();
    const latar = document.getElementById('datetimePickerBackdrop');
    if(latar && !latar.classList.contains('hidden')) return;
    const sebelumnya = mode;
    mode = jenis === 'CEK_LIST' ? 'CEK_LIST' : '';
    if(mode === 'CEK_LIST') isiOtomatis();
    else if(sebelumnya === 'CEK_LIST') kosongkanIsian();
    terapkan();
  }

  function terapkan(){
    const kaki = document.getElementById('datetimeFooterTime');
    const k = kartu();
    if(!boleh()){
      if(kaki) kaki.classList.remove('cek-list-dua-tombol');
      if(k) k.classList.remove('cek-list-aktif');
      const b = document.getElementById('cekListBanner'); if(b) b.hidden = true;
      const tk = document.getElementById('cekListKembali'); if(tk) tk.hidden = true;
      const kepala = document.querySelector('#page-input .page-header'); if(kepala) kepala.classList.remove('cek-list-kepala');
      kunci(false);
      return;
    }
    const kakiSiap = pasangTombol();
    if(kakiSiap) kakiSiap.classList.add('cek-list-dua-tombol');
    if(k) k.classList.toggle('cek-list-aktif', mode === 'CEK_LIST');
    const b = pasangBanner(k); if(b) b.hidden = mode !== 'CEK_LIST';
    const tk = pasangTombolKembali(); if(tk) tk.hidden = mode !== 'CEK_LIST';
    const kepala = document.querySelector('#page-input .page-header'); if(kepala) kepala.classList.toggle('cek-list-kepala', mode === 'CEK_LIST');
    kunci(mode === 'CEK_LIST');
  }

  IPSRS.hooks.on('modulUji:berubah', terapkan, 'cek-list-utilitas');
  IPSRS.hooks.on('forminput:direset', function(){ mode = ''; terapkan(); }, 'cek-list-utilitas');
  // Data master dimuat ulang (pilihan Kategori, Area Kerja, Item dibangun ulang): isian otomatis dipasang lagi.
  IPSRS.hooks.on('masterdata:berubah', function(){ if(mode === 'CEK_LIST' && boleh()) isiOtomatis(); }, 'cek-list-utilitas');
  terapkan();
})();
