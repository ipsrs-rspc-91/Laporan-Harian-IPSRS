/*
 * Modul MODUL UJI (10-12-2026, keputusan KA IPSRS, MASTER_PROJECT Bagian 6.4).
 * Saklar modul baru: Uji KA (sementara, hanya akun KA IPSRS), Bertahap (petugas terpilih), Semua petugas
 * (pemantauan 30 hari tanpa error), lalu Tetap (masuk aplikasi utama dan hilang dari daftar uji).
 * - Kartu "Modul Uji Coba" di panel Hak Akses (khusus KA IPSRS), lewat peristiwa hakakses:dirender.
 * - modulUjiAktif('kode') dipakai modul baru untuk memutuskan tampil atau tidak; bawaannya tidak tampil.
 * - Error modul uji di perangkat dikirim ke server sebagai dasar hitungan 30 hari lancar.
 */
(function(){
  window.modulUjiAktif = modulUjiAktif;
  window.laporErrorModul = laporErrorModul;

  const KARTU_ID = 'modulUjiKartu';
  let aktif = {};          // kode modul yang boleh dipakai akun ini beserta tahapnya
  let terkirim = {};       // pesan error yang sudah dikirim pada sesi ini (agar tidak berulang)
  let staf = [];

  // Bawaan aman: selama daftar belum dimuat atau gagal dimuat, modul uji tidak tampil.
  // Temuan audit 12-12-2026: sesudah keluar, daftar lama tidak boleh tetap berlaku (pengatur waktu modul lalu memanggil
  // server tanpa sesi dan menimpa layar login). Tanpa sesi, semua modul uji dianggap tidak aktif.
  function adaSesi(){ try{ return typeof window.getSession !== 'function' || !!window.getSession(); }catch(_e){ return false; } }
  function modulUjiAktif(kode){ return adaSesi() && Object.prototype.hasOwnProperty.call(aktif, String(kode || '')); }

  async function muatDaftarSaya(){
    try{
      const r = await authRun('apiModulUjiSaya', {});
      const baru = {};
      if(r && r.ok && Array.isArray(r.modul)) r.modul.forEach(m => { baru[m.kode] = m.tahap; });
      aktif = baru;
    }catch(_e){ aktif = {}; }
    IPSRS.hooks.emit('modulUji:berubah', { modul: Object.keys(aktif) });
    kirimKegagalanTercatat();
  }

  // Error modul uji (bukan modul tetap) dikirim ke server, sekali per pesan per sesi.
  function laporErrorModul(kode, pesan){
    kode = String(kode || ''); pesan = String(pesan || '').slice(0, 500);
    if(!kode || !pesan || !modulUjiAktif(kode) || aktif[kode] === 'TETAP') return;
    const kunci = kode + '|' + pesan;
    if(terkirim[kunci]) return;
    terkirim[kunci] = true;
    try{ authRun('apiCatatErrorModul', { kode: kode, pesan: pesan }).catch(() => {}); }catch(_e){}
  }
  function kirimKegagalanTercatat(){
    (IPSRS.modulGagal || []).forEach(x => laporErrorModul(x.modul, 'Gagal dimuat: ' + x.alasan));
    (IPSRS.perluasanGagal || []).forEach(x => laporErrorModul(x.modul, 'Perluasan ' + x.titik + ' error: ' + x.alasan));
  }
  window.addEventListener('error', function(e){
    const m = /\/modules\/([a-z0-9-]+)\//.exec(String(e && e.filename || ''));
    if(m) laporErrorModul(m[1], String(e.message || 'Error') + ' (baris ' + (e.lineno || '-') + ')');
  });

  // ---------- Kartu Modul Uji Coba di panel Hak Akses (khusus KA IPSRS) ----------
  function tanggal(iso){ return formatWaktuWib(iso, true) || '-'; }
  function namaStaf(id){ const x = staf.find(s => s.staff_id === id); return x ? x.nama : id; }

  async function gambarKartu(info){
    const wadah = info && info.wadah;
    if(!wadah || !isKaIpsrs()) return;
    let kartu = document.getElementById(KARTU_ID);
    if(!kartu){
      kartu = document.createElement('div');
      kartu.id = KARTU_ID;
      kartu.className = 'access-card';
      const akhir = wadah.querySelector('.access-actions');
      if(akhir) wadah.insertBefore(kartu, akhir); else wadah.appendChild(kartu);
    }
    kartu.innerHTML = '<h3>Modul Uji Coba</h3><div class="access-muted">Memuat...</div>';
    try{
      const [r, st] = await Promise.all([authRun('apiGetModulUji', {}), authRun('apiListStaff')]);
      staf = (st && st.ok ? st.data : []).filter(x => x.status !== 'Nonaktif' && String(x.role || '').toUpperCase() !== 'KA_IPSRS');
      if(!r || !r.ok) throw new Error((r && r.msg) || 'Gagal memuat modul uji coba.');
      kartu.innerHTML = '<h3>Modul Uji Coba</h3>' +
        '<div class="access-muted">Modul baru diuji di akun KA IPSRS dulu (Sementara), lalu dibuka bertahap, lalu untuk semua petugas. ' +
        'Setelah ' + Number(r.hari_target || 30) + ' hari berturut-turut tanpa error, modul dapat dimasukkan ke aplikasi utama dan hilang dari daftar ini.</div>' +
        (r.data.length ? r.data.map(barisModul).join('') : '<div class="modul-uji-kosong">Belum ada modul yang sedang diuji.</div>');
      kartu.querySelectorAll('[data-modul-aksi]').forEach(b => b.addEventListener('click', () => jalankan(b.dataset.modulAksi, b.dataset.kode)));
    }catch(e){
      kartu.innerHTML = '<h3>Modul Uji Coba</h3><div class="access-muted">' + escapeHtml(e && e.message || e) + '</div>';
    }
  }

  function barisModul(m){
    const kode = escapeHtml(m.kode);
    const tombol = [];
    if(m.tahap === 'UJI_KA') tombol.push(['bertahap', 'Buka bertahap']);
    if(m.tahap === 'BERTAHAP'){ tombol.push(['pilih', 'Ubah petugas']); tombol.push(['semua', 'Buka untuk semua']); }
    if(m.tahap === 'SEMUA'){ if(m.siap_tetap) tombol.push(['tetap', 'Masukkan ke aplikasi utama']); tombol.push(['ulang', 'Ulang hitungan']); }
    if(m.tahap !== 'UJI_KA') tombol.push(['kembali', 'Kembali ke Uji KA']);
    let rincian = '';
    if(m.tahap === 'UJI_KA') rincian = 'Hanya terlihat di akun KA IPSRS.';
    if(m.tahap === 'BERTAHAP') rincian = 'Petugas terpilih: ' + escapeHtml((m.petugas_terpilih || []).map(namaStaf).join(', ') || '-');
    if(m.tahap === 'SEMUA') rincian = 'Pemantauan sejak ' + escapeHtml(tanggal(m.mulai_pantau_at)) + '. Hari lancar: <b>' + Number(m.hari_lancar) + ' dari ' + Number(m.hari_target) + '</b>' +
      (m.siap_tetap ? ' <span class="modul-uji-siap">Siap dimasukkan ke aplikasi utama</span>' : '');
    return '<div class="modul-uji-baris">' +
      '<div class="modul-uji-kepala"><b>' + escapeHtml(m.nama) + '</b> <span class="modul-uji-tahap modul-uji-' + kode.replace(/[^a-z0-9-]/g, '') + ' modul-uji-tahap-' + escapeHtml(m.tahap.toLowerCase()) + '">' +
        escapeHtml(m.tahap === 'UJI_KA' ? 'Sementara' : m.nama_tahap) + '</span></div>' +
      (m.keterangan ? '<div class="access-muted">' + escapeHtml(m.keterangan) + '</div>' : '') +
      '<div class="access-muted">' + rincian + '</div>' +
      '<div class="access-muted">Error 7 hari terakhir: ' + Number(m.error_7_hari) + (m.error_terakhir_at ? ' (terakhir ' + escapeHtml(tanggal(m.error_terakhir_at)) + ': ' + escapeHtml(m.error_terakhir) + ')' : '') + '</div>' +
      '<div class="modul-uji-tombol">' + tombol.map(t => '<button type="button" class="access-btn-secondary" data-modul-aksi="' + t[0] + '" data-kode="' + kode + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="modul-uji-pilih" data-pilih-untuk="' + kode + '" hidden></div>' +
    '</div>';
  }

  function tampilkanPilihan(kode, lanjut){
    const kotak = document.querySelector('[data-pilih-untuk="' + kode + '"]');
    if(!kotak) return;
    kotak.hidden = false;
    kotak.innerHTML = '<div class="access-muted">Pilih petugas yang ikut memakai modul ini:</div>' +
      '<div class="modul-uji-daftar-staf">' + staf.map(s => '<label><input type="checkbox" value="' + escapeHtml(s.staff_id) + '"> ' + escapeHtml(s.nama) + '</label>').join('') + '</div>' +
      '<button type="button" class="access-btn-primary" data-simpan-pilih>Simpan</button>';
    kotak.querySelector('[data-simpan-pilih]').addEventListener('click', () => {
      const dipilih = Array.from(kotak.querySelectorAll('input:checked')).map(i => i.value);
      if(!dipilih.length){ alert('Pilih minimal satu petugas.'); return; }
      lanjut(dipilih);
    });
  }

  async function kirim(data){
    try{
      const r = await authRun('apiSetModulUji', data);
      if(!r || !r.ok) alert((r && r.msg) || 'Gagal mengubah modul uji coba.');
    }catch(e){ alert('Gagal mengubah modul uji coba. ' + String(e && e.message || e)); }
    const wadah = document.getElementById('accessContent');
    await gambarKartu({ wadah: wadah });
    muatDaftarSaya();
  }

  function jalankan(aksi, kode){
    if(aksi === 'bertahap'){
      if(!confirm('Data uji coba modul ini sudah dibersihkan? Setelah dibuka bertahap, petugas terpilih ikut memakai modul ini.')) return;
      tampilkanPilihan(kode, dipilih => kirim({ kode: kode, tahap: 'BERTAHAP', petugasTerpilih: dipilih }));
    }
    if(aksi === 'pilih') tampilkanPilihan(kode, dipilih => kirim({ kode: kode, petugasTerpilih: dipilih }));
    if(aksi === 'semua' && confirm('Buka modul ini untuk semua petugas? Hitungan pemantauan 30 hari dimulai hari ini.')) kirim({ kode: kode, tahap: 'SEMUA' });
    if(aksi === 'ulang' && confirm('Ulang hitungan pemantauan dari hari ke-1? Gunakan setelah perbaikan besar.')) kirim({ kode: kode, ulangHitungan: true });
    if(aksi === 'kembali' && confirm('Kembalikan modul ini ke Uji KA? Modul langsung hilang dari akun petugas dan hitungan pemantauan diulang.')) kirim({ kode: kode, tahap: 'UJI_KA' });
    if(aksi === 'tetap' && confirm('Masukkan modul ini ke aplikasi utama? Modul hilang dari daftar uji coba dan tidak bisa lagi dimatikan dengan sekali klik.')) kirim({ kode: kode, tahap: 'TETAP' });
  }

  IPSRS.hooks.on('login:success', muatDaftarSaya, 'modul-uji');
  IPSRS.hooks.on('hakakses:dirender', gambarKartu, 'modul-uji');
})();
