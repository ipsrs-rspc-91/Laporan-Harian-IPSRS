/*
 * Jalur resmi antar modul LHI (dimuat sebelum app.js).
 *
 * Aturan: modul TIDAK BOLEH menimpa fungsi global milik modul lain
 * (contoh lama: `const original = window.goPage; window.goPage = ...`).
 * Gunakan salah satu jalur berikut:
 *
 * 1. Titik perluasan (extension point) untuk mengubah alur sebuah fungsi inti:
 *      IPSRS.hooks.extend('goPage', function(next, name, preserve){ ...; return next(name, preserve); }, 'dashboard');
 *    Fungsi inti di app.js memanggil IPSRS.hooks.invoke(...). Perluasan yang didaftarkan
 *    belakangan membungkus yang lebih awal (urutan sama dengan urutan modul di manifest).
 *    Daftar titik perluasan yang sah ada di POINTS.
 *
 * 2. Peristiwa (event) untuk bereaksi setelah sesuatu terjadi:
 *      IPSRS.hooks.on('login:success', function(payload){ ... }, 'laporan');
 *    Daftar peristiwa yang sah ada di EVENTS.
 *
 * 3. Antrean jendela pengingat (12-12-2026, permintaan KA IPSRS): jendela yang muncul sendiri sesudah login
 *    ditampilkan bergantian, satu per satu, tidak bertumpuk:
 *      IPSRS.hooks.antreJendela('idJendela', urutan, function(){ ...buat jendela... }, 'modul');
 *    Jendela berikutnya tampil setelah jendela sebelumnya ditutup (dihapus, disembunyikan, atau tidak tampil).
 *    Urutan bila menunggu bersamaan (permintaan KA IPSRS 13-12-2026, Laporan lama paling awal):
 *      10 Laporan Belum Selesai 25 hari, 20 Disiplin LHI, 30 Cek List per shift, 40 Cadangan data.
 *    Modul yang masih memeriksa ke server menahan gilirannya agar jendela berurutan lebih belakang tidak mendahului:
 *      IPSRS.hooks.tahanJendela('idJendela', urutan, 'modul');   // saat mulai memeriksa
 *      IPSRS.hooks.lepasJendela('idJendela');                     // selesai memeriksa (tampil atau tidak)
 *    Tahanan habis sendiri setelah BATAS_TAHAN (atau batas lain yang diberikan, argumen keempat) agar server yang
 *    lambat tidak menahan pengingat lain terlalu lama.
 */
(function(){
  const IPSRS = window.IPSRS = window.IPSRS || {};
  if(IPSRS.hooks) return;

  const POINTS = ['performLogin','goPage','authRun','canEditReport','applyFilters','renderReportTable','loadReportsBySelectedMonth','loadStaffMonitoring','loadMonthlyRecap'];
  // masterdata:berubah (10-12-2026): data master (kategori, area, item) selesai dimuat, dikosongkan, atau ditambah;
  // setiap modul mengisi pilihan saringannya sendiri dari MASTER_KATEGORI, MASTER_AREA, dan BIDANG_LIST.
  // hakakses:dirender (10-12-2026): panel Hak Akses selesai digambar ulang; payload { wadah } untuk modul yang
  // menumpang kartu di panel itu (contoh: Modul Uji Coba). modulUji:berubah: daftar modul uji yang boleh dipakai
  // akun ini selesai dimuat atau berubah (MASTER_PROJECT Bagian 6.4).
  // forminput:direset (11-12-2026): Form Input selesai dikosongkan untuk laporan baru ({ mode: 'CREATE' }) atau mulai
  // dipakai mengedit laporan ({ mode: 'EDIT' }); dipakai modul yang menambah bagian di Form Input (Cek List Utilitas).
  // forminput:terisi (12-12-2026): isian laporan yang diedit selesai dipasang di Form Input ({ mode: 'EDIT', bisaDiedit }).
  const EVENTS = ['login:success', 'masterdata:berubah', 'hakakses:dirender', 'modulUji:berubah', 'forminput:direset', 'forminput:terisi'];
  const extensions = {};
  const listeners = {};

  function assertKnown(list, name, kind){
    if(list.indexOf(name) === -1) throw new Error('[IPSRS_HOOKS] '+kind+' tidak dikenal: '+name);
  }

  IPSRS.perluasanGagal = IPSRS.perluasanGagal || [];

  function jagaPerluasan(point, item, next){
    return function(){
      const self = this, args = Array.prototype.slice.call(arguments);
      let nextDipanggil = false, hasilNext, errorNext = null;
      function lanjut(){
        nextDipanggil = true;
        try{ hasilNext = next.apply(self, arguments); }
        catch(e){ errorNext = e; throw e; }
        return hasilNext;
      }
      function catat(error){
        IPSRS.perluasanGagal.push({ titik: point, modul: item.owner, alasan: String(error && error.message || error) });
        console.error('[IPSRS_HOOKS] Perluasan '+point+' milik modul '+item.owner+' error; alur inti tetap dijalankan:', error);
      }
      function pulihkan(error){
        if(error === errorNext) throw error;
        catat(error);
        return nextDipanggil ? hasilNext : next.apply(self, args);
      }
      let hasil;
      try{ hasil = item.wrapper.apply(self, [lanjut].concat(args)); }
      catch(error){ return pulihkan(error); }
      if(hasil && typeof hasil.then === 'function'){
        return hasil.then(undefined, function(error){
          if(error === errorNext) throw error;
          // Alur inti sudah berjalan: hasilnya dipakai. Bila alur inti sendiri gagal, kegagalannya tetap diteruskan.
          if(nextDipanggil && hasilNext && typeof hasilNext.then === 'function') return hasilNext.then(function(v){ catat(error); return v; });
          return pulihkan(error);
        });
      }
      return hasil;
    };
  }

  // ---------- Antrean jendela pengingat ----------
  const JEDA_KUMPUL = 800;   // jendela pertama menunggu sebentar agar pengingat lain yang menyusul ikut diurutkan
  const JEDA_ANTARA = 350;   // jeda antar jendela agar pergantiannya tidak berkedip
  const BATAS_TAHAN = 8000;  // tahanan giliran paling lama 8 detik
  const antrean = [];
  const tahanan = new Map();   // id -> { urutan, sampai, owner }
  function adaTahananSebelum(urutan){
    const kini = Date.now();
    let ada = false;
    tahanan.forEach(function(t, id){
      if(t.sampai <= kini){ tahanan.delete(id); return; }
      if(t.urutan < urutan) ada = true;
    });
    return ada;
  }
  let jendelaAktif = null, nomorAntre = 0, pemeriksa = null, siapSejak = 0;
  function jendelaTerbuka(id){
    const el = document.getElementById(id);
    if(!el || !el.isConnected || el.hidden) return false;
    try{ return getComputedStyle(el).display !== 'none'; }catch(_e){ return true; }
  }
  function adaSesiJendela(){ try{ return typeof window.getSession !== 'function' || !!window.getSession(); }catch(_e){ return false; } }
  function periksaAntrean(){
    if(jendelaAktif){
      if(jendelaTerbuka(jendelaAktif.id)) return;
      jendelaAktif = null;
      siapSejak = Date.now() + JEDA_ANTARA;
    }
    if(!antrean.length){ clearInterval(pemeriksa); pemeriksa = null; return; }
    if(Date.now() < siapSejak) return;
    antrean.sort(function(a, b){ return a.urutan - b.urutan || a.nomor - b.nomor; });
    if(adaTahananSebelum(antrean[0].urutan)) return;   // modul berurutan lebih awal masih memeriksa ke server
    const x = antrean.shift();
    if(!adaSesiJendela()) return;   // sudah keluar: pengingat akun sebelumnya dibuang
    jendelaAktif = x;
    try{ x.tampilkan(); }
    catch(error){ console.warn('[IPSRS_HOOKS] Jendela '+x.id+' milik modul '+x.owner+' gagal ditampilkan:', error); }
    if(!jendelaTerbuka(x.id)){ jendelaAktif = null; }
  }
  function antreJendela(id, urutan, tampilkan, owner){
    if(typeof tampilkan !== 'function') throw new Error('[IPSRS_HOOKS] tampilkan wajib berupa fungsi: '+id);
    for(let i = antrean.length - 1; i >= 0; i--) if(antrean[i].id === id) antrean.splice(i, 1);
    tahanan.delete(String(id));
    if(!jendelaAktif && !antrean.length && !pemeriksa) siapSejak = Math.max(siapSejak, Date.now() + JEDA_KUMPUL);
    antrean.push({ id: String(id), urutan: Number(urutan) || 99, tampilkan: tampilkan, owner: owner || 'tanpa-nama', nomor: nomorAntre++ });
    if(!pemeriksa) pemeriksa = setInterval(periksaAntrean, 150);
  }

  IPSRS.hooks = {
    points: POINTS.slice(),
    antreJendela: antreJendela,
    tahanJendela: function(id, urutan, owner, batasMs){
      const batas = Number(batasMs) > 0 ? Number(batasMs) : BATAS_TAHAN;
      tahanan.set(String(id), { urutan: Number(urutan) || 99, sampai: Date.now() + batas, owner: owner || 'tanpa-nama' });
    },
    lepasJendela: function(id){ tahanan.delete(String(id)); },
    events: EVENTS.slice(),

    extend: function(point, wrapper, owner){
      assertKnown(POINTS, point, 'Titik perluasan');
      if(typeof wrapper !== 'function') throw new Error('[IPSRS_HOOKS] wrapper wajib berupa fungsi: '+point);
      (extensions[point] = extensions[point] || []).push({ wrapper: wrapper, owner: owner || 'tanpa-nama' });
    },

    // Pagar kegagalan (10-12-2026): bila perluasan sebuah modul error, error itu dicatat atas nama modulnya
    // lalu alur inti tetap dijalankan, sehingga modul lain tidak ikut macet. Error dari alur inti sendiri
    // (bukan dari modul) tetap diteruskan apa adanya.
    invoke: function(point, base, self, args){
      const list = extensions[point] || [];
      let chain = base;
      for(let i = 0; i < list.length; i++){
        chain = jagaPerluasan(point, list[i], chain);
      }
      return chain.apply(self, args);
    },

    on: function(event, listener, owner){
      assertKnown(EVENTS, event, 'Peristiwa');
      if(typeof listener !== 'function') throw new Error('[IPSRS_HOOKS] listener wajib berupa fungsi: '+event);
      (listeners[event] = listeners[event] || []).push({ listener: listener, owner: owner || 'tanpa-nama' });
    },

    emit: function(event, payload){
      assertKnown(EVENTS, event, 'Peristiwa');
      (listeners[event] || []).forEach(function(item){
        try{ item.listener(payload); }
        catch(error){ console.warn('[IPSRS_HOOKS] '+event+' gagal di modul '+item.owner+':', error); }
      });
    },

    // Untuk pemeriksaan: siapa saja yang memperluas / mendengar.
    describe: function(){
      const out = { extensions: {}, events: {} };
      Object.keys(extensions).forEach(function(k){ out.extensions[k] = extensions[k].map(function(x){ return x.owner; }); });
      Object.keys(listeners).forEach(function(k){ out.events[k] = listeners[k].map(function(x){ return x.owner; }); });
      return out;
    }
  };
})();
