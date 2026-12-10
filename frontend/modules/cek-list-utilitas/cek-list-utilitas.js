/*
 * Modul CEK LIST UTILITAS (11-12-2026, permintaan KA IPSRS). Modul uji coba pertama (MASTER_PROJECT Bagian 6.4):
 * hanya tampil untuk akun yang diizinkan saklar modul uji (tahap awal: hanya KA IPSRS).
 * Setelah tanggal dan jam diisi, petugas memilih: kiri "OK Cek List" atau kanan "OK LHI".
 * - OK LHI: Form Input biasa.
 * - OK Cek List: Form Input yang sama berlatar biru; Kategori, Area Kerja, dan Item terisi otomatis dan dikunci.
 * Laporan tetap disimpan lewat Form Input (apiCreateReport), jadi tetap terhitung sebagai LHI.
 */
(function(){
  const KODE = 'cek-list-utilitas';
  // Isian otomatis mode Cek List (keputusan KA IPSRS 11-12-2026; ejaan baku LVMDP).
  const ISIAN = { Kategori: 'PEMERIKSAAN / INSPEKSI', AreaKerja: 'LVMDP', Item: 'LVMDP' };
  const DIKUNCI = ['KategoriModalTrigger', 'areaKerjaPicker', 'Item'];
  let mode = '';   // '' belum dipilih, 'LHI', atau 'CEK_LIST'

  function halaman(){ return document.getElementById('page-input'); }
  // Tanda mode dipasang di kartu form, bukan di #page-input: perubahan class #page-input dipakai modul draf
  // otomatis sebagai tanda halaman dibuka lalu memulihkan draf (temuan uji 11-12-2026).
  function kartu(){ const p = halaman(); return p ? p.querySelector('.card') : null; }
  function boleh(){
    const p = halaman();
    return !!(p && typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE) && !p.classList.contains('edit-mode'));
  }

  function pasangBlok(){
    let blok = document.getElementById('cekListPilihan');
    if(blok) return blok;
    const pukul = document.getElementById('Pukul');
    if(!pukul || !pukul.parentElement) return null;
    let sesudah = pukul;
    while(sesudah.nextElementSibling && sesudah.nextElementSibling.classList.contains('smallnote')) sesudah = sesudah.nextElementSibling;
    blok = document.createElement('div');
    blok.id = 'cekListPilihan';
    sesudah.insertAdjacentElement('afterend', blok);
    blok.addEventListener('click', function(e){
      const t = e.target.closest('[data-cek-list]');
      if(t) pilih(t.dataset.cekList);
    });
    return blok;
  }

  function gambarBlok(blok){
    if(!mode){
      blok.innerHTML = '<div class="cek-list-judul">Pilih jenis input</div>' +
        '<div class="cek-list-tombol">' +
          '<button type="button" class="btn cek-list-btn-ceklis" data-cek-list="CEK_LIST">OK Cek List</button>' +
          '<button type="button" class="btn btn-primary cek-list-btn-lhi" data-cek-list="LHI">OK LHI</button>' +
        '</div><div class="cek-list-pesan" id="cekListPesan"></div>';
    } else {
      blok.innerHTML = '<div class="cek-list-terpilih">' +
        '<span>' + (mode === 'CEK_LIST' ? '<b>Mode Cek List Utilitas.</b> Kategori, Area Kerja, dan Item terisi otomatis.' : '<b>Mode LHI</b>') + '</span>' +
        '<button type="button" class="btn cek-list-ganti" data-cek-list="GANTI">Ganti pilihan</button></div>';
    }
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
    if(jenis === 'GANTI'){
      if(mode === 'CEK_LIST') kosongkanIsian();
      mode = '';
      return terapkan();
    }
    const tgl = document.getElementById('Tanggal'), jam = document.getElementById('Pukul');
    if(!tgl || !jam || !tgl.value || !jam.value){
      const pesan = document.getElementById('cekListPesan');
      if(pesan) pesan.textContent = 'Isi tanggal dan jam terlebih dahulu.';
      return;
    }
    mode = jenis === 'CEK_LIST' ? 'CEK_LIST' : 'LHI';
    if(mode === 'CEK_LIST') isiOtomatis();
    terapkan();
  }

  function terapkan(){
    const p = halaman();
    if(!p) return;
    const blokLama = document.getElementById('cekListPilihan');
    const k = kartu();
    if(!boleh()){
      if(blokLama) blokLama.hidden = true;
      if(k) k.classList.remove('cek-list-menunggu', 'cek-list-aktif');
      kunci(false);
      return;
    }
    const blok = pasangBlok();
    if(!blok) return;
    blok.hidden = false;
    gambarBlok(blok);
    if(k){
      k.classList.toggle('cek-list-menunggu', !mode);
      k.classList.toggle('cek-list-aktif', mode === 'CEK_LIST');
    }
    kunci(mode === 'CEK_LIST');
  }

  IPSRS.hooks.on('modulUji:berubah', terapkan, 'cek-list-utilitas');
  IPSRS.hooks.on('forminput:direset', function(){ mode = ''; terapkan(); }, 'cek-list-utilitas');
  // Data master dimuat ulang (pilihan Kategori, Area Kerja, Item dibangun ulang): isian otomatis dipasang lagi.
  IPSRS.hooks.on('masterdata:berubah', function(){ if(mode === 'CEK_LIST' && boleh()) isiOtomatis(); }, 'cek-list-utilitas');
  terapkan();
})();
