/*
 * Modul CEK LIST UTILITAS (11-12-2026, permintaan KA IPSRS). Modul uji coba pertama (MASTER_PROJECT Bagian 6.4):
 * hanya tampil untuk akun yang diizinkan saklar modul uji (Uji KA 11-12-2026; dibuka untuk petugas shift 12-12-2026 sesudah audit).
 * Form Input tetap tampil seperti biasa. Di jendela Tanggal & Jam, setelah memilih tanggal lalu jam, tombol OK
 * diganti dua pilihan: kiri "OK [Cek List]" (teks dan garis biru), kanan "OK [LHI]" (teks dan garis hijau); Batal bergaris kuning.
 * - OK LHI: tanggal dan jam dipasang, Form Input biasa.
 * - OK Cek List: tanggal dan jam dipasang, Form Input berlatar biru; Kategori, Area Kerja, dan Item terisi
 *   otomatis dan dikunci. Untuk kembali ke LHI biasa: tombol "Kembali ke LHI" di kanan judul, atau buka lagi
 *   Tanggal & Jam lalu tekan OK [LHI].
 * Laporan tetap disimpan lewat Form Input (apiCreateReport), jadi tetap terhitung sebagai LHI.
 * Isian cek list (permintaan KA IPSRS 12-12-2026): di mode Cek List kolom Pelapor / No LK diganti kolom
 * "Cek List Utilitas". Jendelanya berisi daftar cek list yang dicentang; yang dicentang memunculkan angka pokok
 * (rincian lengkap tetap di logbook manual). Aktif: LVMDP, Chiller. Gardu PLN, Meteran Air, Oksigen Central
 * baru tampil namanya (belum aktif). Ruang, Masalah / Kegiatan, dan Tindakan terisi otomatis dari cek list yang
 * dicentang lalu dikunci (12-12-2026); catatan atau temuan tambahan ditulis di Keterangan.
 * Edit laporan cek list (12-12-2026): laporan berformat baku dibuka kembali sebagai form Cek List (biru, judul
 * "Edit Cek List") dengan jendela cek list berisi angka lama; Kembali ke LHI menjadikannya LHI biasa.
 * Penjaga agar ronde tidak tercatat lewat form LHI (keputusan KA IPSRS 12-12-2026):
 * - Lapis 1: Area Kerja "Cek List Utilitas" tidak bisa dipilih di form LHI, hanya lewat OK [Cek List].
 * - Lapis 2: di form LHI, item yang biasa dipakai ronde dengan kata seperti ceklis / cek rutin memunculkan
 *   pilihan pindah ke form Cek List sebelum disimpan.
 * - Lapis 3: minimal 1 cek list (area Cek List Utilitas) per shift (apiCekListShift). Selama shift berjalan
 *   belum ada cek list: jendela peringatan saat login (sekali per shift di perangkat ini) dan peringatan di atas
 *   Form Input. KA IPSRS melihat daftar shift tanpa cek list 7 hari terakhir.
 */
(function(){
  const KODE = 'cek-list-utilitas';
  // Isian otomatis mode Cek List (keputusan KA IPSRS 11-12-2026): memakai Area Kerja dan Item yang sudah ada
  // di data master, sehingga menyatu dengan laporan ceklis sebelumnya dan muncul di saringan Laporan.
  const ISIAN = { Kategori: 'PEMERIKSAAN / INSPEKSI', AreaKerja: 'Cek List Utilitas', Item: 'Cek List LVMDP + Gardu PLN + Chiller' };
  const DIKUNCI = ['KategoriModalTrigger', 'areaKerjaPicker', 'Item'];
  let mode = '';   // '' (LHI biasa) atau 'CEK_LIST'
  let modeEdit = false;   // sedang mengedit laporan yang dikenali sebagai laporan cek list

  function halaman(){ return document.getElementById('page-input'); }
  // Tanda mode dipasang di kartu form, bukan di #page-input: perubahan class #page-input dipakai modul draf
  // otomatis sebagai tanda halaman dibuka lalu memulihkan draf (temuan uji 11-12-2026).
  function kartu(){ const p = halaman(); return p ? p.querySelector('.card') : null; }
  function sedangEdit(){ const p = halaman(); return !!(p && p.classList.contains('edit-mode')); }
  function boleh(){
    const p = halaman();
    return !!(p && typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE) && (!p.classList.contains('edit-mode') || modeEdit));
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

  // Tombol "Kembali ke LHI" di kanan judul Input Laporan (permintaan KA IPSRS 11-12-2026):
  // kembali ke form LHI biasa sekali tekan; tanggal, jam, dan isian lain tetap.
  function pasangTombolKembali(){
    const kepala = document.querySelector('#page-input .page-header');
    if(!kepala) return null;
    let t = document.getElementById('cekListKembali');
    if(!t){
      t = document.createElement('button');
      t.type = 'button';
      t.id = 'cekListKembali';
      t.className = 'btn';
      t.textContent = 'Kembali ke LHI';
      t.addEventListener('click', kembaliKeLhi);
      // Di layar lebar tombol berdiri di samping penanda nama (rata bawah); di HP di kanan atas judul (lewat CSS).
      kepala.insertBefore(t, document.getElementById('inputIdentityPill'));
    }
    return t;
  }
  function kembaliKeLhi(){
    if(mode !== 'CEK_LIST') return;
    mode = '';
    kosongkanIsian();
    terapkan();
  }

  // Judul halaman mengikuti mode (permintaan KA IPSRS 12-12-2026): "Input Cek List" saat mode Cek List.
  // Judul hanya dikembalikan bila masih berisi judul Cek List, sehingga judul mode edit tidak terganggu.
  const JUDUL = { cekList: 'Input Cek List', cekListDesc: 'Isi cek list utilitas pada shift ini',
    lhi: 'Input Laporan', lhiDesc: 'Isi laporan kegiatan / perbaikan harian ini ' };
  let judulEditAsli = null;   // judul dan keterangan mode edit sebelum diganti "Edit Cek List"
  function aturJudul(cekList){
    const judul = document.getElementById('inputPageTitle');
    const desc = document.getElementById('inputPageDesc');
    if(!judul) return;
    const edit = sedangEdit();
    if(cekList){
      if(edit){
        if(!judulEditAsli) judulEditAsli = { judul: judul.innerText, desc: desc ? desc.innerText : '' };
        judul.innerText = 'Edit Cek List';
      } else {
        judul.innerText = JUDUL.cekList;
        if(desc) desc.innerText = JUDUL.cekListDesc;
      }
    } else if(judul.innerText.trim() === JUDUL.cekList){
      judul.innerText = JUDUL.lhi;
      if(desc) desc.innerText = JUDUL.lhiDesc;
    } else if(judul.innerText.trim() === 'Edit Cek List' && judulEditAsli){
      judul.innerText = judulEditAsli.judul;
      if(desc) desc.innerText = judulEditAsli.desc;
      judulEditAsli = null;
    }
  }

  // ---------- Isian cek list: daftar cek list dan angka pokoknya ----------
  const DAFTAR_CEK = [
    { kode: 'LVMDP', nama: 'Cek List LVMDP', ruang: 'Ruang Panel LVMDP', aktif: true, isian: [
      { kode: 'suhuTrafo', nama: 'Suhu Trafo', satuan: '°C' },
      { kode: 'suhuRuangan', nama: 'Suhu Ruangan', satuan: '°C' },
      { kode: 'ampereTertinggi', nama: 'Ampere Tertinggi', satuan: 'A' } ] },
    { kode: 'GARDU', nama: 'Cek List Gardu PLN', aktif: false, isian: [] },
    { kode: 'AIR', nama: 'Cek List Meteran Air', aktif: false, isian: [] },
    { kode: 'OKSIGEN', nama: 'Cek List Oksigen Central', aktif: false, isian: [] },
    { kode: 'CHILLER', nama: 'Cek List Chiller', ruang: 'Area Chiller', aktif: true, isian: [
      { kode: 'suhuIn', nama: 'Suhu In', satuan: '°C' },
      { kode: 'suhuOut', nama: 'Suhu Out', satuan: '°C' },
      { kode: 'tekananPompa', nama: 'Tekanan Pompa', satuan: 'bar' },   // bar (keputusan KA IPSRS 12-12-2026)
      { kode: 'discharge', nama: 'Discharge', satuan: 'psi' },
      { kode: 'suction', nama: 'Suction', satuan: 'psi' } ] }
  ];
  let isianCek = null;          // { dicentang: ['LVMDP',...], nilai: { 'LVMDP.suhuTrafo': '45', ... } } setelah disimpan
  let teksOtomatis = { ruang: '', masalah: '', tindakan: '' };
  let isianAwal = null;         // angka lama dari laporan yang diedit, untuk mengisi jendela bila belum lengkap
  // Penulisan angka cara Indonesia (temuan cek ulang 12-12-2026): koma untuk desimal, titik hanya pemisah ribuan.
  // "1.100" berarti 1100 (bukan 1,1); "26,5" sah; "1.5" ditolak agar tidak salah baca.
  function angkaBaku(v){
    let t = String(v == null ? '' : v).trim().replace(/\s+/g, '');
    if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
    return /^-?\d+(,\d+)?$/.test(t) ? t : null;
  }

  function ringkasanTindakan(data){
    return DAFTAR_CEK.filter(function(c){ return data.dicentang.indexOf(c.kode) >= 0; }).map(function(c){
      return c.nama.replace('Cek List ', '') + ': ' + c.isian.map(function(f){
        return f.nama + ' ' + String(data.nilai[c.kode + '.' + f.kode] == null ? '' : data.nilai[c.kode + '.' + f.kode]) + ' ' + f.satuan;
      }).join('; ') + '.';
    }).join(' ');
  }
  function ringkasanRuang(data){
    return DAFTAR_CEK.filter(function(c){ return data.dicentang.indexOf(c.kode) >= 0 && c.ruang; })
      .map(function(c){ return c.ruang; }).join(', ');
  }
  function ringkasanMasalah(data){
    return 'Cek list utilitas: ' + DAFTAR_CEK.filter(function(c){ return data.dicentang.indexOf(c.kode) >= 0; })
      .map(function(c){ return c.nama.replace('Cek List ', ''); }).join(', ');
  }

  // Baca angka dari Tindakan berformat baku (sama dengan pembaca di server apiCekListData).
  function bacaTindakan(teks){
    const t = String(teks || ''), dicentang = [], nilai = {};
    DAFTAR_CEK.filter(function(c){ return c.aktif && c.isian.length; }).forEach(function(c){
      const label = c.nama.replace('Cek List ', '');
      const bagian = new RegExp('(?:^|[.\\s])' + label + ':\\s*([^.]*)', 'i').exec(t);
      if(!bagian) return;
      let ada = false;
      c.isian.forEach(function(f){
        const m = new RegExp(f.nama + '\\s+(-?\\d+(?:,\\d+)?)', 'i').exec(bagian[1]);
        if(m){ nilai[c.kode + '.' + f.kode] = m[1]; ada = true; }
      });
      if(ada) dicentang.push(c.kode);
    });
    return dicentang.length ? { dicentang: dicentang, nilai: nilai } : null;
  }

  // Laporan yang dibuka untuk diedit: bila berformat cek list baku, buka sebagai form Cek List.
  function kenaliEdit(info){
    const izin = typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE);
    const area = (document.getElementById('AreaKerja') || {}).value;
    const data = bacaTindakan((document.getElementById('Tindakan') || {}).value);
    if(!izin || !info || !info.bisaDiedit || !sedangEdit() || area !== ISIAN.AreaKerja || !data) return;
    modeEdit = true;
    mode = 'CEK_LIST';
    isiOtomatis();
    pasangAngkaLama(data);
    terapkan();
  }

  // Angka lama (laporan yang diedit atau draf yang dipulihkan). Lengkap: langsung dipakai. Belum lengkap: jendela
  // terisi angka lama dan wajib dilengkapi sebelum simpan. Satu fungsi untuk edit dan draf (audit ulang 12-12-2026).
  function pasangAngkaLama(data){
    const lengkap = !!data && data.dicentang.every(function(kode){
      const c = DAFTAR_CEK.find(function(x){ return x.kode === kode; });
      return c.isian.every(function(f){ return data.nilai[kode + '.' + f.kode] != null; });
    });
    isianAwal = data;
    isianCek = lengkap ? data : null;
    if(lengkap) terapkanIsianKeForm();
    else teksOtomatis = { ruang: '', masalah: '', tindakan: '' };
  }

  function pasangKolomCekList(){
    let kolom = document.getElementById('cekListIsian');
    if(kolom) return kolom;
    const pelapor = document.getElementById('pelaporLkSection');
    if(!pelapor) return null;
    kolom = document.createElement('div');
    kolom.id = 'cekListIsian';
    kolom.className = 'form-lipat';
    kolom.innerHTML = '<button type="button" class="form-lipat-tombol" id="cekListIsianTombol">' +
      '<span class="form-lipat-isi"><span class="form-lipat-judul">Cek List Utilitas</span>' +
      '<span class="form-lipat-status" id="cekListIsianStatus">Belum diisi</span></span>' +
      '<span class="form-lipat-ikon" aria-hidden="true">＋</span></button>';
    pelapor.insertAdjacentElement('afterend', kolom);
    kolom.querySelector('button').addEventListener('click', function(){ bukaJendelaCek(''); });
    return kolom;
  }
  function gambarStatusKolom(){
    const st = document.getElementById('cekListIsianStatus');
    if(!st) return;
    st.textContent = isianCek ? ringkasanMasalah(isianCek).replace('Cek list utilitas: ', '') + ' (sudah diisi)' : 'Belum diisi';
    const kolom = document.getElementById('cekListIsian');
    if(kolom) kolom.classList.toggle('cek-list-isian-terisi', !!isianCek);
  }

  function bukaJendelaCek(pesan){
    let bg = document.getElementById('cekListJendelaBg');
    if(!bg){
      bg = document.createElement('div');
      bg.id = 'cekListJendelaBg';
      document.body.appendChild(bg);
      bg.addEventListener('click', function(e){
        if(e.target === bg){ bg.hidden = true; return; }
        const t = e.target.closest('[data-jendela-cek]');
        if(t && t.dataset.jendelaCek === 'BATAL') bg.hidden = true;
        if(t && t.dataset.jendelaCek === 'SIMPAN') simpanJendelaCek();
      });
      bg.addEventListener('input', function(e){ if(e.target.classList) e.target.classList.remove('cek-list-salah'); });
      bg.addEventListener('change', function(e){
        const cb = e.target.closest('input[type="checkbox"][data-cek]');
        if(!cb) return;
        const isi = bg.querySelector('[data-isian-untuk="' + cb.dataset.cek + '"]');
        if(isi) isi.hidden = !cb.checked;
      });
    }
    const data = isianCek || isianAwal || { dicentang: [], nilai: {} };
    bg.innerHTML = '<div class="cek-list-jendela" role="dialog" aria-modal="true" aria-labelledby="cekListJendelaJudul">' +
      '<div class="cek-list-jendela-kepala"><div id="cekListJendelaJudul">Cek List Utilitas</div>' +
      '<button type="button" class="cek-list-jendela-tutup" data-jendela-cek="BATAL" aria-label="Tutup">×</button></div>' +
      '<div class="cek-list-jendela-isi"><p class="cek-list-jendela-catatan">Centang cek list yang dikerjakan, lalu isi angka pokoknya. Ruang, Masalah / Kegiatan, dan Tindakan terisi otomatis. Rincian lengkap tetap dicatat di logbook; temuan tambahan ditulis di Keterangan.</p>' +
      DAFTAR_CEK.map(function(c){
        const dicentang = data.dicentang.indexOf(c.kode) >= 0;
        return '<div class="cek-list-baris' + (c.aktif ? '' : ' cek-list-baris-nonaktif') + '">' +
          '<label class="cek-list-centang"><input type="checkbox" data-cek="' + c.kode + '"' + (dicentang ? ' checked' : '') + (c.aktif ? '' : ' disabled') + '> ' +
          '<span>' + escapeHtml(c.nama) + '</span>' + (c.aktif ? '' : ' <small>(belum aktif)</small>') + '</label>' +
          (c.isian.length ? '<div class="cek-list-angka" data-isian-untuk="' + c.kode + '"' + (dicentang ? '' : ' hidden') + '>' +
            c.isian.map(function(f){
              const v = data.nilai[c.kode + '.' + f.kode] || '';
              return '<label><span>' + escapeHtml(f.nama) + '</span><span class="cek-list-angka-masuk">' +
                '<input type="text" inputmode="decimal" data-nilai="' + c.kode + '.' + f.kode + '" value="' + escapeHtml(v) + '">' +
                '<em>' + escapeHtml(f.satuan) + '</em></span></label>';
            }).join('') + '</div>' : '') +
        '</div>';
      }).join('') +
      '<div class="cek-list-jendela-pesan" id="cekListJendelaPesan">' + escapeHtml(pesan || '') + '</div></div>' +
      '<div class="cek-list-jendela-kaki"><button type="button" class="btn" data-jendela-cek="BATAL">Batal</button>' +
      '<button type="button" class="btn" data-jendela-cek="SIMPAN">Simpan cek list</button></div></div>';
    bg.hidden = false;
  }

  function simpanJendelaCek(){
    const bg = document.getElementById('cekListJendelaBg');
    const pesan = document.getElementById('cekListJendelaPesan');
    const dicentang = Array.from(bg.querySelectorAll('input[data-cek]:checked')).map(function(x){ return x.dataset.cek; });
    if(!dicentang.length){ pesan.textContent = 'Centang minimal satu cek list.'; return; }
    const nilai = {}, kurang = [];
    dicentang.forEach(function(kode){
      const c = DAFTAR_CEK.find(function(x){ return x.kode === kode; });
      c.isian.forEach(function(f){
        const el = bg.querySelector('[data-nilai="' + kode + '.' + f.kode + '"]');
        const v = angkaBaku(el ? el.value : '');
        el && el.classList.toggle('cek-list-salah', v === null);
        if(v === null) kurang.push(c.nama.replace('Cek List ', '') + ' ' + f.nama);
        else nilai[kode + '.' + f.kode] = v;
      });
    });
    if(kurang.length){ pesan.textContent = 'Isi dengan angka (desimal pakai koma, contoh 26,5): ' + kurang.join(', ') + '.'; return; }
    isianCek = { dicentang: dicentang, nilai: nilai };
    terapkanIsianKeForm();
    bg.hidden = true;
  }

  // Ruang, Masalah / Kegiatan, dan Tindakan diisi dari cek list yang dicentang lalu dikunci; diubah lewat jendela cek list.
  const KOLOM_OTOMATIS = { ruang: 'Ruang', masalah: 'MasalahKegiatan', tindakan: 'Tindakan' };
  function terapkanIsianKeForm(){
    if(isianCek){
      const isi = { ruang: ringkasanRuang(isianCek), masalah: ringkasanMasalah(isianCek), tindakan: ringkasanTindakan(isianCek) };
      Object.keys(KOLOM_OTOMATIS).forEach(function(k){
        const el = document.getElementById(KOLOM_OTOMATIS[k]);
        if(!el) return;
        el.value = isi[k];
        el.readOnly = true;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      teksOtomatis = isi;
    }
    gambarStatusKolom();
    if(typeof window.updateRequiredFieldVisuals === 'function') window.updateRequiredFieldVisuals();
  }
  // Keluar dari mode Cek List: isian otomatis dihapus, Tindakan dibuka lagi.
  function lepasIsianCek(){
    Object.keys(KOLOM_OTOMATIS).forEach(function(k){
      const el = document.getElementById(KOLOM_OTOMATIS[k]);
      if(!el) return;
      el.readOnly = false;
      if(teksOtomatis[k] && el.value === teksOtomatis[k]) el.value = '';
    });
    isianCek = null;
    teksOtomatis = { ruang: '', masalah: '', tindakan: '' };
    gambarStatusKolom();
  }

  function bukaKunciKolom(){
    Object.keys(KOLOM_OTOMATIS).forEach(function(k){ const el = document.getElementById(KOLOM_OTOMATIS[k]); if(el) el.readOnly = false; });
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
    aturAreaCekList(false);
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

  // Draf otomatis yang dipulihkan (audit ulang 12-12-2026): dulu laporan Cek List yang belum disimpan kembali
  // sebagai form LHI putih dengan Ruang, Masalah, dan Tindakan bisa diubah. Di form LHI, Area Kerja Cek List
  // Utilitas tidak bisa dipilih (Lapis 1), jadi area itu di luar mode edit berarti isian Cek List: form Cek List
  // dibuka lagi dan angka dibaca dari Tindakan berformat baku.
  // Dipanggil hanya saat draf dipulihkan dan saat daftar modul uji selesai dimuat (draf bisa pulih lebih dulu).
  function pulihkanModeDraf(){
    if(!boleh() || mode === 'CEK_LIST' || sedangEdit()) return false;
    if((document.getElementById('AreaKerja') || {}).value !== ISIAN.AreaKerja) return false;
    mode = 'CEK_LIST';
    isiOtomatis();
    pasangAngkaLama(bacaTindakan((document.getElementById('Tindakan') || {}).value));
    return true;
  }
  document.addEventListener('change', function(e){
    if(e.__ipsrsDraftRestore && e.target && e.target.id === 'AreaKerja') setTimeout(function(){ pulihkanModeDraf(); terapkan(); }, 0);
  });

  function terapkan(){
    const kaki = document.getElementById('datetimeFooterTime');
    const k = kartu();
    if(!boleh()){
      aturAreaCekList(false);
      aturJudul(false);
      if(isianCek || teksOtomatis.tindakan) lepasIsianCek();
      const ps = document.getElementById('cekListShift'); if(ps) ps.hidden = true;
      if(kaki) kaki.classList.remove('cek-list-dua-tombol');
      if(k) k.classList.remove('cek-list-aktif');
      const tk = document.getElementById('cekListKembali'); if(tk) tk.hidden = true;
      const kepala = document.querySelector('#page-input .page-header'); if(kepala) kepala.classList.remove('cek-list-kepala');
      kunci(false);
      return;
    }
    const kakiSiap = pasangTombol();
    if(kakiSiap) kakiSiap.classList.add('cek-list-dua-tombol');
    if(k) k.classList.toggle('cek-list-aktif', mode === 'CEK_LIST');
    const tk = pasangTombolKembali(); if(tk) tk.hidden = mode !== 'CEK_LIST';
    const kepala = document.querySelector('#page-input .page-header'); if(kepala) kepala.classList.toggle('cek-list-kepala', mode === 'CEK_LIST');
    kunci(mode === 'CEK_LIST');
    aturJudul(mode === 'CEK_LIST');
    if(mode === 'CEK_LIST'){ pasangKolomCekList(); gambarStatusKolom(); }
    else if(isianCek || teksOtomatis.tindakan) lepasIsianCek();
    else if(boleh() && mode !== 'CEK_LIST') bukaKunciKolom();
    // Lapis 1: di form LHI area Cek List Utilitas dinonaktifkan (pemilih area melewati pilihan nonaktif).
    aturAreaCekList(mode !== 'CEK_LIST');
    muatStatusShift();
  }

  // ---------- Lapis 1: Area Kerja ronde hanya lewat form Cek List ----------
  function aturAreaCekList(kunciArea){
    const sel = document.getElementById('AreaKerja');
    if(!sel) return;
    Array.from(sel.options).forEach(function(o){
      if(o.value === ISIAN.AreaKerja){
        o.disabled = !!kunciArea && sel.value !== ISIAN.AreaKerja;
        if(o.disabled) o.title = 'Ronde cek list diisi lewat tombol OK [Cek List] di jendela Tanggal & Jam.'; else o.removeAttribute('title');
      }
    });
  }

  // ---------- Lapis 2: kenali kebiasaan lama sebelum disimpan sebagai LHI ----------
  const ITEM_RONDE = ['lvmdp', 'gardu pln', 'panel lvmdp - chiller - garfu pln - pompa dw',
    'ruang panel lvmdv, meteran gardu pln dan chiller', 'panel lvmdp gedung a', ISIAN.Item.toLowerCase()];
  const KATA_RONDE = /ce[ck]\s*-?\s*lis|ceklis|check\s*-?\s*list|cek\s+rutin|pengecekan\s+rutin|rutinitas|ronde/i;
  let lewatiPeriksa = false;
  function rapikan(v){ return String(v || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function miripRonde(){
    const item = rapikan((document.getElementById('Item') || {}).value);
    const ruang = rapikan((document.getElementById('Ruang') || {}).value);
    const teks = [(document.getElementById('MasalahKegiatan') || {}).value, (document.getElementById('Tindakan') || {}).value].join(' ');
    const objekRonde = ITEM_RONDE.indexOf(item) >= 0 || /lvmd|gardu|chiller/.test(ruang);
    return objekRonde && KATA_RONDE.test(teks);
  }
  function tampilkanSaranPindah(){
    let bg = document.getElementById('cekListSaranBg');
    if(!bg){
      bg = document.createElement('div');
      bg.id = 'cekListSaranBg';
      bg.innerHTML = '<div class="cek-list-saran" role="dialog" aria-modal="true" aria-labelledby="cekListSaranJudul">' +
        '<div class="cek-list-saran-judul" id="cekListSaranJudul">Ini terlihat seperti ronde cek list</div>' +
        '<p>Ronde LVMDP, Gardu PLN, dan Chiller dicatat lewat form Cek List agar terhitung pada cek list per shift.</p>' +
        '<div class="cek-list-saran-tombol">' +
          '<button type="button" class="btn" data-saran="PINDAH">Pindah ke form Cek List</button>' +
          '<button type="button" class="btn" data-saran="LHI">Tetap simpan sebagai LHI</button>' +
        '</div></div>';
      document.body.appendChild(bg);
      bg.addEventListener('click', function(e){
        const t = e.target.closest('[data-saran]');
        if(e.target === bg){ bg.hidden = true; return; }
        if(!t) return;
        bg.hidden = true;
        if(t.dataset.saran === 'PINDAH'){ mode = 'CEK_LIST'; isiOtomatis(); terapkan(); return; }
        lewatiPeriksa = true;
        try{ if(typeof window.saveData === 'function') window.saveData(); } finally { lewatiPeriksa = false; }
      });
    }
    bg.hidden = false;
  }
  document.addEventListener('click', function(e){
    if(!e.target.closest || !e.target.closest('#btnSaveInput')) return;
    if(lewatiPeriksa || !boleh()) return;
    if(mode === 'CEK_LIST'){
      if(isianCek) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      bukaJendelaCek('Isi cek list utilitas terlebih dahulu sebelum menyimpan.');
      return;
    }
    if(!miripRonde()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    tampilkanSaranPindah();
  }, true);

  // ---------- Lapis 3: minimal 1 cek list per shift ----------
  let muatShiftBerjalan = null, muatShiftTerakhir = 0;
  function muatStatusShift(paksa, saatLogin){
    const izin = typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE);
    if(!izin || muatShiftBerjalan || typeof window.authRun !== 'function') return;
    if(!paksa && Date.now() - muatShiftTerakhir < 60000) return;
    muatShiftTerakhir = Date.now();
    muatShiftBerjalan = Promise.resolve().then(function(){ return window.authRun('apiCekListShift', {}); })
      .then(function(r){ gambarShift(r); if(saatLogin) tampilkanPeringatanLogin(r); }, function(){ gambarShift(null); })
      .then(function(){ muatShiftBerjalan = null; }, function(){ muatShiftBerjalan = null; });
  }
  function stafKini(){ try{ const s = typeof window.getSession === 'function' ? window.getSession() : null; return String(s && s.staff_id || ''); }catch(_e){ return ''; } }
  function teksPeringatan(sh){ return 'Shift ' + sh.nama + ' (' + sh.dinas + ') belum ada cek list utilitas.'; }
  function teksSisa(menit){ const m = Number(menit) || 0; return m >= 60 ? Math.floor(m / 60) + ' jam ' + (m % 60) + ' menit' : m + ' menit'; }

  // Jendela peringatan saat login: sekali per shift di perangkat ini, selama shift itu belum ada cek list.
  function tampilkanPeringatanLogin(r){
    const sh = r && r.ok && r.shift;
    if(!sh || !sh.peringatan) return;
    // Kunci per petugas (temuan audit 12-12-2026): perangkat dipakai bergantian, petugas berikutnya tetap melihat peringatan.
    const staf = stafKini();
    const kunciSesi = 'ipsrs_ceklist_peringatan_' + staf + '_' + sh.tanggal + '_' + sh.kode;
    try{ if(sessionStorage.getItem(kunciSesi)) return; }catch(_e){}
    // Tampil bergantian dengan pengingat lain sesudah login (antrean jendela core/hooks.js, 12-12-2026).
    IPSRS.hooks.antreJendela('cekListLoginBg', 20, function(){
      // Saat gilirannya tiba, akun masih sama dan modul masih boleh dipakai.
      if(stafKini() !== staf || !(typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE))) return;
      try{ sessionStorage.setItem(kunciSesi, '1'); }catch(_e){}
      bukaPeringatanLogin(sh);
    }, 'cek-list-utilitas');
  }
  function bukaPeringatanLogin(sh){
    let bg = document.getElementById('cekListLoginBg');
    if(!bg){
      bg = document.createElement('div');
      bg.id = 'cekListLoginBg';
      document.body.appendChild(bg);
      bg.addEventListener('click', function(e){
        const t = e.target.closest('[data-login-ceklis]');
        if(e.target !== bg && !t) return;
        bg.hidden = true;
        if(t && t.dataset.loginCeklis === 'ISI'){
          if(typeof window.goPage === 'function') window.goPage('input');
          setTimeout(function(){ if(typeof window.openDateTimePicker === 'function') window.openDateTimePicker(); }, 400);
        }
      });
    }
    bg.innerHTML = '<div class="cek-list-saran" role="alertdialog" aria-modal="true" aria-labelledby="cekListLoginJudul">' +
      '<div class="cek-list-saran-judul" id="cekListLoginJudul">Peringatan cek list utilitas</div>' +
      '<p>' + escapeHtml(teksPeringatan(sh)) + ' Sisa waktu shift ' + escapeHtml(teksSisa(sh.sisa_menit)) + '.</p>' +
      '<div class="cek-list-saran-tombol">' +
        '<button type="button" class="btn" data-login-ceklis="ISI">Isi Cek List sekarang</button>' +
        '<button type="button" class="btn" data-login-ceklis="NANTI">Nanti</button>' +
      '</div></div>';
    bg.hidden = false;
  }

  function teksTanggal(iso){ const p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
  function gambarShift(r){
    const k = kartu();
    let el = document.getElementById('cekListShift');
    if(!k || !boleh() || sedangEdit() || !r || !r.ok){ if(el) el.hidden = true; return; }
    if(!el){
      el = document.createElement('div');
      el.id = 'cekListShift';
      const grid = k.querySelector('.form-grid');
      if(grid) k.insertBefore(el, grid); else k.prepend(el);
    }
    const isKa = typeof window.isKaIpsrs === 'function' && window.isKaIpsrs();
    const sh = r.shift || {};
    let html = '';
    if(sh.peringatan){
      html += '<div class="cek-list-shift-peringatan"><b>' + escapeHtml(teksPeringatan(sh)) + '</b> ' +
        'Sisa waktu shift ' + escapeHtml(teksSisa(sh.sisa_menit)) + '. Isi lewat Tanggal &amp; Jam lalu tekan OK [Cek List].</div>';
    }
    const terlewat = Array.isArray(r.terlewat) ? r.terlewat : [];
    if(isKa && terlewat.length){
      html += '<details class="cek-list-shift-riwayat"><summary>Shift tanpa cek list ' + Number(r.hari_riwayat) + ' hari terakhir: <b>' + terlewat.length + ' shift</b></summary>' +
        '<ul>' + terlewat.map(function(x){ return '<li>' + escapeHtml(teksTanggal(x.tanggal)) + ', shift ' + escapeHtml(x.shift) + ' (' + escapeHtml(x.dinas) + ')</li>'; }).join('') + '</ul></details>';
    }
    el.innerHTML = html;
    el.hidden = !html;
  }
  // Tombol Esc menutup jendela modul yang sedang terbuka (temuan audit 12-12-2026).
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    ['cekListJendelaBg', 'cekListSaranBg', 'cekListLoginBg'].forEach(function(id){ const bg = document.getElementById(id); if(bg && !bg.hidden) bg.hidden = true; });
  });
  setInterval(function(){ if(document.visibilityState === 'visible') muatStatusShift(true); }, 5 * 60000);

  // Sesudah login: status shift dimuat lebih dulu sebagai pemuatan saat login (memunculkan jendela peringatan).
  // Akun berganti tanpa muat ulang halaman (temuan audit 12-12-2026): keadaan form akun sebelumnya dibuang.
  let stafTerakhir = null;
  function resetKeadaan(){
    mode = ''; modeEdit = false; judulEditAsli = null; isianAwal = null;
    isianCek = null; teksOtomatis = { ruang: '', masalah: '', tindakan: '' };
    bukaKunciKolom(); gambarStatusKolom();
  }
  IPSRS.hooks.on('modulUji:berubah', function(){
    const kini = stafKini();
    if(stafTerakhir !== null && kini !== stafTerakhir){ resetKeadaan(); muatShiftTerakhir = 0; }
    stafTerakhir = kini;
    muatStatusShift(true, true); pulihkanModeDraf(); terapkan();
  }, 'cek-list-utilitas');
  // Sesudah simpan (atau mulai laporan baru) status shift dimuat ulang karena mungkin ada cek list baru.
  IPSRS.hooks.on('forminput:terisi', kenaliEdit, 'cek-list-utilitas');
  IPSRS.hooks.on('forminput:direset', function(info){
    resetKeadaan();
    terapkan();
    if(info && info.mode === 'CREATE') muatStatusShift(true);
  }, 'cek-list-utilitas');
  // Data master dimuat ulang (pilihan Kategori, Area Kerja, Item dibangun ulang): isian otomatis dipasang lagi.
  IPSRS.hooks.on('masterdata:berubah', function(){
    if(!boleh()) return;
    if(mode === 'CEK_LIST') isiOtomatis();
    aturAreaCekList(mode !== 'CEK_LIST');
  }, 'cek-list-utilitas');
  terapkan();
})();
