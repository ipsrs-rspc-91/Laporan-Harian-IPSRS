/*
 * Modul CEK LIST UTILITAS, bagian Grafik Cek List (12-12-2026, keputusan KA IPSRS).
 * Sub-tab "Grafik Cek List" di halaman Laporan (hanya untuk akun yang diizinkan saklar modul uji):
 * - grafik garis per angka cek list (LVMDP dan Chiller) dengan garis batas maksimal; titik di atas batas merah;
 * - unduhan Excel satu baris per cek list, satu kolom per angka, dengan kolom "Melewati batas".
 * Data dari aksi server apiCekListData (angka dibaca dari Tindakan berformat baku laporan Cek List).
 */
(function(){
  const KODE = 'cek-list-utilitas';
  const SUBTAB = 'ceklis';
  let dataTerakhir = null;

  function izin(){ return typeof window.modulUjiAktif === 'function' && window.modulUjiAktif(KODE); }
  function esc(v){ return typeof window.escapeHtml === 'function' ? window.escapeHtml(v) : String(v == null ? '' : v); }
  function hariIni(){ return typeof window.todayLocalISO === 'function' ? window.todayLocalISO() : new Date().toISOString().slice(0, 10); }
  function geserHari(iso, n){ const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function teksTanggal(iso){ const p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso || ''); }
  function angka(v){ return String(v).replace('.', ','); }

  // ---------- Sub-tab dan panel ditambahkan ke halaman Laporan ----------
  function pasangSubTab(){
    const deret = document.querySelector('#page-laporan .sub-tabs');
    if(!deret) return;
    let tombol = deret.querySelector('[data-subtab="' + SUBTAB + '"]');
    let panel = document.getElementById('subtab-' + SUBTAB);
    if(!izin()){
      if(tombol) tombol.hidden = true;
      if(panel && !panel.classList.contains('hidden') && typeof window.goLaporanSubTab === 'function') window.goLaporanSubTab('saya');
      return;
    }
    if(!tombol){
      tombol = document.createElement('button');
      tombol.type = 'button';
      tombol.className = 'sub-tab';
      tombol.dataset.subtab = SUBTAB;
      tombol.textContent = 'Grafik Cek List';
      tombol.addEventListener('click', bukaSubTab);
      deret.appendChild(tombol);
    }
    tombol.hidden = false;
    if(!panel){
      panel = document.createElement('div');
      panel.id = 'subtab-' + SUBTAB;
      panel.className = 'sub-tab-panel hidden';
      const sampai = hariIni(), dari = geserHari(sampai, -29);
      panel.innerHTML = '<div class="card">' +
        '<div class="cek-grafik-saring">' +
          '<label>Dari<input type="date" id="cekGrafikDari" value="' + dari + '"></label>' +
          '<label>Sampai<input type="date" id="cekGrafikSampai" value="' + sampai + '"></label>' +
          '<label>Shift<select id="cekGrafikShift"><option value="">Semua shift</option><option>Pagi</option><option>Siang</option><option>Malam</option></select></label>' +
          '<button type="button" class="btn" id="cekGrafikTampil">Tampilkan</button>' +
          '<button type="button" class="btn" id="cekGrafikUnduh">Unduh Excel</button>' +
        '</div><div class="cek-grafik-info" id="cekGrafikInfo"></div>' +
        '<div class="cek-grafik-daftar" id="cekGrafikDaftar"></div></div>';
      const sesudah = Array.from(document.querySelectorAll('#page-laporan .sub-tab-panel')).pop();
      if(sesudah) sesudah.insertAdjacentElement('afterend', panel); else deret.insertAdjacentElement('afterend', panel);
      panel.querySelector('#cekGrafikTampil').addEventListener('click', muat);
      panel.querySelector('#cekGrafikUnduh').addEventListener('click', unduh);
      panel.querySelector('#cekGrafikShift').addEventListener('change', function(){ if(dataTerakhir) gambar(dataTerakhir); });
    }
  }

  function bukaSubTab(){
    if(typeof window.goLaporanSubTab === 'function') window.goLaporanSubTab(SUBTAB);
    muat();
  }

  async function muat(){
    const info = document.getElementById('cekGrafikInfo');
    const dari = document.getElementById('cekGrafikDari').value, sampai = document.getElementById('cekGrafikSampai').value;
    if(info) info.textContent = 'Memuat data cek list...';
    try{
      const r = await window.authRun('apiCekListData', { dari: dari, sampai: sampai });
      if(!r || !r.ok) throw new Error((r && r.msg) || 'Gagal memuat data cek list.');
      dataTerakhir = r;
      gambar(r);
    }catch(e){
      dataTerakhir = null;
      if(info) info.textContent = String(e && e.message || e);
      const daftar = document.getElementById('cekGrafikDaftar'); if(daftar) daftar.innerHTML = '';
    }
  }

  function dataTersaring(r){
    const shift = (document.getElementById('cekGrafikShift') || {}).value || '';
    return (r.data || []).filter(function(x){ return !shift || x.shift === shift; });
  }
  function lewatBatas(baris, parameter){
    return parameter.filter(function(p){ const v = baris.nilai[p.cek + '.' + p.kode]; return p.batas != null && v != null && v > p.batas; })
      .map(function(p){ return p.label + ' ' + p.nama + ' ' + angka(baris.nilai[p.cek + '.' + p.kode]) + ' ' + p.satuan + ' (batas ' + p.batas + ')'; });
  }

  // ---------- Grafik garis SVG (tanpa pustaka luar) ----------
  function grafik(p, baris){
    const titik = baris.map(function(b){ return { b: b, v: b.nilai[p.cek + '.' + p.kode], t: Date.parse(b.tanggal + 'T' + (b.pukul || '00:00') + ':00+07:00') }; })
      .filter(function(x){ return x.v != null && isFinite(x.t); });
    const kepala = '<div class="cek-grafik-judul"><b>' + esc(p.label + ' ' + p.nama) + '</b> <span>(' + esc(p.satuan) + ')</span>' +
      (p.batas != null ? ' <span class="cek-grafik-batas">batas maks ' + esc(angka(p.batas)) + ' ' + esc(p.satuan) + '</span>' : ' <span class="cek-grafik-tanpa-batas">belum ada batas</span>') + '</div>';
    if(!titik.length) return '<div class="cek-grafik-kartu" data-parameter="' + p.cek + '.' + p.kode + '">' + kepala + '<div class="cek-grafik-kosong">Belum ada data.</div></div>';
    const L = 640, T = 220, kiri = 52, kanan = 14, atas = 14, bawah = 30;
    const tMin = titik[0].t, tMaks = titik[titik.length - 1].t;
    let vMin = Math.min.apply(null, titik.map(function(x){ return x.v; }));
    let vMaks = Math.max.apply(null, titik.map(function(x){ return x.v; }).concat(p.batas != null ? [p.batas] : []));
    vMin = Math.min(0, vMin); if(vMaks === vMin) vMaks = vMin + 1;
    vMaks = vMaks + (vMaks - vMin) * 0.1;
    const x = function(t){ return tMaks === tMin ? (kiri + (L - kiri - kanan) / 2) : kiri + (t - tMin) / (tMaks - tMin) * (L - kiri - kanan); };
    const y = function(v){ return atas + (vMaks - v) / (vMaks - vMin) * (T - atas - bawah); };
    let svg = '<svg viewBox="0 0 ' + L + ' ' + T + '" role="img" aria-label="' + esc(p.label + ' ' + p.nama) + '">';
    for(let i = 0; i <= 4; i++){
      const v = vMin + (vMaks - vMin) * i / 4, yy = y(v);
      svg += '<line class="cek-grafik-kisi" x1="' + kiri + '" x2="' + (L - kanan) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="cek-grafik-sumbu" x="' + (kiri - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + esc(angka(Math.round(v * 10) / 10)) + '</text>';
    }
    if(p.batas != null) svg += '<line class="cek-grafik-garis-batas" x1="' + kiri + '" x2="' + (L - kanan) + '" y1="' + y(p.batas) + '" y2="' + y(p.batas) + '"/>';
    svg += '<polyline class="cek-grafik-garis" points="' + titik.map(function(z){ return x(z.t) + ',' + y(z.v); }).join(' ') + '"/>';
    titik.forEach(function(z){
      const lewat = p.batas != null && z.v > p.batas;
      svg += '<circle class="cek-grafik-titik' + (lewat ? ' cek-grafik-titik-lewat' : '') + '" cx="' + x(z.t) + '" cy="' + y(z.v) + '" r="' + (lewat ? 5 : 3.5) + '"><title>' +
        esc(teksTanggal(z.b.tanggal) + ' ' + z.b.pukul + ', shift ' + z.b.shift + ', ' + z.b.petugas + ': ' + angka(z.v) + ' ' + p.satuan) + '</title></circle>';
    });
    svg += '<text class="cek-grafik-sumbu" x="' + kiri + '" y="' + (T - 8) + '">' + esc(teksTanggal(titik[0].b.tanggal)) + '</text>' +
      '<text class="cek-grafik-sumbu" x="' + (L - kanan) + '" y="' + (T - 8) + '" text-anchor="end">' + esc(teksTanggal(titik[titik.length - 1].b.tanggal)) + '</text></svg>';
    const nLewat = titik.filter(function(z){ return p.batas != null && z.v > p.batas; }).length;
    const akhir = titik[titik.length - 1];
    return '<div class="cek-grafik-kartu" data-parameter="' + p.cek + '.' + p.kode + '">' + kepala + svg +
      '<div class="cek-grafik-ringkas">Terakhir ' + esc(angka(akhir.v) + ' ' + p.satuan) + ' (' + esc(teksTanggal(akhir.b.tanggal) + ' ' + akhir.b.pukul) + '), ' +
      'tertinggi ' + esc(angka(Math.max.apply(null, titik.map(function(z){ return z.v; }))) + ' ' + p.satuan) +
      (nLewat ? ', <b class="cek-grafik-lewat">' + nLewat + ' kali melewati batas</b>' : '') + '</div></div>';
  }

  function gambar(r){
    const daftar = document.getElementById('cekGrafikDaftar'), info = document.getElementById('cekGrafikInfo');
    const baris = dataTersaring(r);
    if(info) info.textContent = baris.length + ' cek list dari ' + teksTanggal(r.dari) + ' sampai ' + teksTanggal(r.sampai) + '.' +
      (r.tanpa_angka ? ' ' + r.tanpa_angka + ' laporan Cek List Utilitas lama tanpa angka baku tidak ikut ditampilkan.' : '');
    if(!daftar) return;
    const kelompok = [['LVMDP', 'Cek List LVMDP'], ['CHILLER', 'Cek List Chiller']];
    daftar.innerHTML = kelompok.map(function(k){
      return '<h3 class="cek-grafik-kelompok">' + esc(k[1]) + '</h3><div class="cek-grafik-kisi-kartu">' +
        r.parameter.filter(function(p){ return p.cek === k[0]; }).map(function(p){ return grafik(p, baris); }).join('') + '</div>';
    }).join('');
  }

  // ---------- Unduhan Excel: satu baris per cek list, satu kolom per angka ----------
  async function unduh(){
    // Tanggal diubah tanpa menekan Tampilkan: data dimuat ulang agar unduhan sesuai saringan (temuan audit 12-12-2026).
    const dari = (document.getElementById('cekGrafikDari') || {}).value, sampai = (document.getElementById('cekGrafikSampai') || {}).value;
    if(!dataTerakhir || dataTerakhir.dari !== dari || dataTerakhir.sampai !== sampai) await muat();
    const r = dataTerakhir;
    if(!r) return;
    const baris = dataTersaring(r);
    if(!baris.length){ alert('Belum ada data cek list pada periode ini.'); return; }
    let XLSX;
    try{ XLSX = await window.muatPustakaExcel(); }catch(e){ alert(String(e && e.message || e)); return; }
    const kepala = ['No', 'Tanggal', 'Pukul', 'Shift', 'Petugas'].concat(r.parameter.map(function(p){ return p.label + ' ' + p.nama + ' (' + p.satuan + ')'; }))
      .concat(['Melewati batas', 'Status', 'Keterangan']);
    const isi = [kepala].concat(baris.map(function(b, i){
      return [i + 1, teksTanggal(b.tanggal), b.pukul, b.shift, b.petugas]
        .concat(r.parameter.map(function(p){ const v = b.nilai[p.cek + '.' + p.kode]; return v == null ? '' : v; }))
        .concat([lewatBatas(b, r.parameter).join('; '), b.status, b.keterangan]);
    }));
    const batas = [['Angka', 'Satuan', 'Batas maksimal']].concat(r.parameter.map(function(p){ return [p.label + ' ' + p.nama, p.satuan, p.batas == null ? 'Belum ada' : p.batas]; }));
    const buku = XLSX.utils.book_new();
    const lembar = XLSX.utils.aoa_to_sheet(isi);
    lembar['!cols'] = kepala.map(function(h){ return { wch: Math.max(10, Math.min(40, String(h).length + 2)) }; });
    XLSX.utils.book_append_sheet(buku, lembar, 'Data Cek List');
    XLSX.utils.book_append_sheet(buku, XLSX.utils.aoa_to_sheet(batas), 'Batas Normal');
    XLSX.writeFile(buku, 'Cek_List_Utilitas_' + r.dari + '_sd_' + r.sampai + '.xlsx', { compression: true });
  }

  IPSRS.hooks.on('modulUji:berubah', pasangSubTab, 'cek-list-utilitas');
  (function tungguHalaman(n){
    const siap = window.__ipsrsPageReady && window.__ipsrsPageReady.laporan;
    if(siap){ siap.then(pasangSubTab).catch(function(){}); return; }
    if(n < 100) setTimeout(function(){ tungguHalaman(n + 1); }, 100);
  })(0);
})();
