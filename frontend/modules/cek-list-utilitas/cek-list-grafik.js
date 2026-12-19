/*
 * Modul CEK LIST UTILITAS, bagian Grafik Cek List (12-12-2026, keputusan KA IPSRS).
 * Sub-tab "Grafik Cek List" di halaman Laporan, untuk semua petugas yang login (keputusan KA IPSRS 19-12-2026,
 * agar bisa memantau bersama dan memberi saran; dulu hanya akun yang diizinkan saklar modul uji). Form Input
 * Cek List tetap mengikuti saklar modul uji (cek-list-utilitas.js).
 * - Monitoring LVMDP (sejak 14-12-2026): angka maksimum hari ini dan grafik mingguan suhu serta ampere tertinggi;
 * - grafik garis per angka Chiller dengan garis batas maksimal; titik di atas batas merah;
 * - unduhan Excel satu baris per cek list, satu kolom per angka, dengan kolom "Melewati batas".
 * Data dari aksi server apiCekListData (angka dibaca dari Tindakan berformat baku laporan Cek List).
 */
(function(){
  const SUBTAB = 'ceklis';
  let dataTerakhir = null;

  // Tanpa sesi (sesudah keluar) sub-tab disembunyikan. Daftar modul uji tetap dipakai sebagai pemicu tampil ulang
  // (event modulUji:berubah dikirim untuk setiap akun sesudah login), bukan sebagai syarat.
  function izin(){ try{ return typeof window.getSession === 'function' && !!window.getSession(); }catch(_e){ return false; } }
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
      const sampai = hariIni(), dari = geserHari(sampai, -89);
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
    const L = lebarGambar('chiller', 640), T = 220, kiri = 52, kanan = 14, atas = 14, bawah = 30;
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
        '<text class="cek-grafik-sumbu" x="' + (kiri - 6) + '" y="' + (yy + 5) + '" text-anchor="end">' + esc(angka(Math.round(v * 10) / 10)) + '</text>';
    }
    if(p.batas != null) svg += '<line class="cek-grafik-garis-batas" x1="' + kiri + '" x2="' + (L - kanan) + '" y1="' + y(p.batas) + '" y2="' + y(p.batas) + '"/>';
    svg += '<polyline class="cek-grafik-garis" points="' + titik.map(function(z){ return x(z.t) + ',' + y(z.v); }).join(' ') + '"/>';
    titik.forEach(function(z){
      const lewat = p.batas != null && z.v > p.batas;
      svg += '<circle class="cek-grafik-titik' + (lewat ? ' cek-grafik-titik-lewat' : '') + '" cx="' + x(z.t) + '" cy="' + y(z.v) + '" r="' + (lewat ? 5 : 3.5) + '"><title>' +
        esc(teksTanggal(z.b.tanggal) + ' ' + z.b.pukul + ', shift ' + z.b.shift + ', ' + z.b.petugas + ': ' + angka(z.v) + ' ' + p.satuan) + '</title></circle>';
    });
    svg += '<text class="cek-grafik-tanggal" x="' + kiri + '" y="' + (T - 8) + '">' + esc(teksTanggal(titik[0].b.tanggal)) + '</text>' +
      '<text class="cek-grafik-tanggal" x="' + (L - kanan) + '" y="' + (T - 8) + '" text-anchor="end">' + esc(teksTanggal(titik[titik.length - 1].b.tanggal)) + '</text></svg>';
    const nLewat = titik.filter(function(z){ return p.batas != null && z.v > p.batas; }).length;
    const akhir = titik[titik.length - 1];
    return '<div class="cek-grafik-kartu" data-parameter="' + p.cek + '.' + p.kode + '">' + kepala + svg +
      '<div class="cek-grafik-ringkas">Terakhir ' + esc(angka(akhir.v) + ' ' + p.satuan) + ' (' + esc(teksTanggal(akhir.b.tanggal) + ' ' + akhir.b.pukul) + '), ' +
      'tertinggi ' + esc(angka(Math.max.apply(null, titik.map(function(z){ return z.v; }))) + ' ' + p.satuan) +
      (nLewat ? ', <b class="cek-grafik-lewat">' + nLewat + ' kali melewati batas</b>' : '') + '</div></div>';
  }

  // ---------- Grafik monitoring LVMDP: agregasi mingguan (rancangan KA IPSRS 14-12-2026) ----------
  // Sumber angka: laporan Cek List berangka baku (r.data) dan catatan lama dari tabel lvmdp_pengukuran
  // (r.lvmdp_pengukuran, hanya untuk laporan lama tanpa angka baku; dipilah server, audit 16-12-2026).
  // Audit 16-12-2026: lebar gambar mengikuti lebar layar (ukuran tulisan tetap terbaca di HP), garis batas arus
  // ditampilkan, label puncak tidak terpotong, tanggal bawah memakai tanggal pengukuran asli, dan ringkasan
  // arus terendah/tertinggi memakai angka pengukuran asli (bukan nilai mingguan).
  const lebarTerukur = { lvmdp: 0, chiller: 0 };
  function lebarGambar(kelompok, bawaan){ const w = lebarTerukur[kelompok]; return w >= 260 ? Math.round(w) : bawaan; }
  function bulat(v, n){ const f = Math.pow(10, n == null ? 2 : n); return Math.round(Number(v) * f) / f; }
  function awalMinggu(iso){
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return d.toISOString().slice(0, 10);
  }
  function angkaSah(v){ return v != null && v !== '' && isFinite(Number(v)); }
  function rentangTeks(awal, akhir){
    const hari = Math.floor((Date.parse(akhir + 'T00:00:00Z') - Date.parse(awal + 'T00:00:00Z')) / 86400000) + 1;
    return teksTanggal(awal) + ' - ' + teksTanggal(akhir) + ' (<strong>±</strong> ' + Math.max(1, Math.ceil(hari / 7)) + ' minggu, ' +
      '<strong>±</strong> ' + Math.max(1, Math.round(hari / 30)) + ' bulan)';
  }
  // Label teks di dalam gambar: rata kiri, tengah, atau kanan sesuai letak titik agar tidak keluar dari gambar.
  function labelTitik(px, py, L, kiri, kanan, teks, perkiraanLebar){
    const setengah = perkiraanLebar / 2;
    const jangkar = px + setengah > L - kanan ? 'end' : (px - setengah < kiri ? 'start' : 'middle');
    const tx = jangkar === 'end' ? Math.min(px + 8, L - kanan) : (jangkar === 'start' ? Math.max(px - 8, kiri) : px);
    const ty = py - 14 < 14 ? py + 24 : py - 14;
    return '<text class="cek-grafik-label-puncak" x="' + tx + '" y="' + ty + '" text-anchor="' + jangkar + '">' + esc(teks) + '</text>';
  }
  // Skala sumbu dengan angka bulat (1, 2, 2,5, atau 5 kali 10 pangkat n), sekitar 4 sela.
  function skala(min, maks){
    if(maks <= min) maks = min + 1;
    const kasar = (maks - min) / 4, p10 = Math.pow(10, Math.floor(Math.log10(kasar)));
    const langkah = [1, 2, 2.5, 5, 10].map(function(k){ return k * p10; }).find(function(l){ return l >= kasar; });
    const bawah = Math.floor(min / langkah) * langkah;
    return { vMin: Math.max(0, bawah), vMaks: Math.ceil(maks / langkah) * langkah, langkah: langkah };
  }
  function kisiSumbu(L, kiri, kanan, sk, y){
    let svg = '';
    for(let v = sk.vMin; v <= sk.vMaks + sk.langkah / 1000; v += sk.langkah){
      const yy = y(v);
      svg += '<line class="cek-grafik-kisi" x1="' + kiri + '" x2="' + (L - kanan) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="cek-grafik-sumbu" x="' + (kiri - 7) + '" y="' + (yy + 5) + '" text-anchor="end">' + esc(angka(bulat(v, 1))) + '</text>';
    }
    return svg;
  }
  function tanggalBawah(L, kiri, kanan, T, awal, akhir){
    return '<text class="cek-grafik-tanggal" x="' + kiri + '" y="' + (T - 9) + '">' + esc(teksTanggal(awal)) + '</text>' +
      '<text class="cek-grafik-tanggal" x="' + (L - kanan) + '" y="' + (T - 9) + '" text-anchor="end">' + esc(teksTanggal(akhir)) + '</text>';
  }
  function grafikArus(data, p){
    const batas = p && p.batas != null ? Number(p.batas) : null;
    const kepala = '<div class="cek-grafik-judul"><b>Ampere Tertinggi</b> <span>(A)</span> <span class="cek-grafik-ket">Agregasi mingguan, nilai maksimum</span>' +
      (batas != null ? ' <span class="cek-grafik-batas">Batas ' + esc(angka(batas)) + ' A</span>' : '') + '</div>';
    const catatan = (data || []).filter(function(z){ return angkaSah(z.ampere_tertinggi_a) && /^\d{4}-\d{2}-\d{2}$/.test(z.tanggal || ''); })
      .map(function(z){ return { tanggal: z.tanggal, pukul: z.pukul || '', v: Number(z.ampere_tertinggi_a) }; });
    if(!catatan.length) return '<div class="cek-grafik-kartu" data-grafik="lvmdp-arus">' + kepala + '<div class="cek-grafik-kosong">Belum ada data pada periode ini.</div></div>';
    const minggu = {};
    catatan.forEach(function(z){ const k = awalMinggu(z.tanggal); (minggu[k] || (minggu[k] = [])).push(z.v); });
    const titik = Object.keys(minggu).sort().map(function(k){ return { minggu: k, nilai: Math.max.apply(null, minggu[k]), jumlah: minggu[k].length }; });
    const urut = catatan.slice().sort(function(a, b){ return (a.tanggal + ' ' + a.pukul).localeCompare(b.tanggal + ' ' + b.pukul); });
    const puncak = urut.reduce(function(m, z){ return z.v > m.v ? z : m; }, urut[0]);
    const terendah = urut.reduce(function(m, z){ return z.v < m.v ? z : m; }, urut[0]);
    const L = lebarGambar('lvmdp', 680), T = 230, kiri = 64, kanan = 14, atas = 18, bawah = 34;
    const nMin = Math.min.apply(null, titik.map(function(z){ return z.nilai; }));
    const nMaks = Math.max.apply(null, titik.map(function(z){ return z.nilai; }).concat(batas != null ? [batas] : []));
    const sela = Math.max(1, (nMaks - nMin) * 0.1);
    const sk = skala(Math.max(0, nMin - sela), nMaks + sela), vMin = sk.vMin, vMaks = sk.vMaks;
    const x = function(i){ return titik.length === 1 ? (L - kiri - kanan) / 2 + kiri : kiri + i / (titik.length - 1) * (L - kiri - kanan); };
    const y = function(v){ return atas + (vMaks - v) / (vMaks - vMin) * (T - atas - bawah); };
    let svg = '<svg viewBox="0 0 ' + L + ' ' + T + '" role="img" aria-label="Ampere tertinggi mingguan LVMDP">' + kisiSumbu(L, kiri, kanan, sk, y);
    if(batas != null) svg += '<line class="cek-grafik-garis-batas" x1="' + kiri + '" x2="' + (L - kanan) + '" y1="' + y(batas) + '" y2="' + y(batas) + '"/>';
    svg += '<polyline class="cek-grafik-garis" points="' + titik.map(function(z, i){ return x(i) + ',' + y(z.nilai); }).join(' ') + '"/>';
    titik.forEach(function(z, i){
      const lewat = batas != null && z.nilai > batas;
      svg += '<circle class="cek-grafik-titik' + (lewat ? ' cek-grafik-titik-lewat' : '') + '" cx="' + x(i) + '" cy="' + y(z.nilai) + '" r="' + (lewat ? 5 : 4) + '"><title>' +
        esc('Minggu mulai ' + teksTanggal(z.minggu) + ': maksimum ' + angka(bulat(z.nilai)) + ' A (' + z.jumlah + ' catatan)' + (lewat ? ', melewati batas ' + angka(batas) + ' A' : '')) + '</title></circle>';
    });
    const iPuncak = titik.findIndex(function(z){ return z.minggu === awalMinggu(puncak.tanggal); });
    const teksPuncak = teksTanggal(puncak.tanggal) + ' | (' + angka(bulat(puncak.v)) + ' A)';
    svg += '<circle class="cek-grafik-titik-puncak" cx="' + x(iPuncak) + '" cy="' + y(puncak.v) + '" r="7"><title>Arus tertinggi ' + esc(teksPuncak) + '</title></circle>' +
      labelTitik(x(iPuncak), y(puncak.v), L, kiri, kanan, teksPuncak, teksPuncak.length * 8.4) +
      tanggalBawah(L, kiri, kanan, T, urut[0].tanggal, urut[urut.length - 1].tanggal) + '</svg>';
    const nLewat = batas != null ? catatan.filter(function(z){ return z.v > batas; }).length : 0;
    return '<div class="cek-grafik-kartu" data-grafik="lvmdp-arus">' + kepala + svg + '<div class="cek-grafik-ringkas">Data tercatat ' +
      rentangTeks(urut[0].tanggal, urut[urut.length - 1].tanggal) + ' | Arus terendah ' + esc(angka(bulat(terendah.v)) + ' A (' + teksTanggal(terendah.tanggal) + ')') +
      ' - Arus tertinggi <strong class="cek-grafik-lewat">' + esc(angka(bulat(puncak.v)) + ' A') + '</strong> (' + esc(teksTanggal(puncak.tanggal)) + ')' +
      (nLewat ? ', <b class="cek-grafik-lewat">' + nLewat + ' kali melewati batas</b>' : '') + '</div></div>';
  }
  function grafikSuhu(data, parameter){
    const cari = function(kode){ return (parameter || []).find(function(p){ return p.cek === 'LVMDP' && p.kode === kode; }); };
    const pRuang = cari('suhuRuangan'), pTrafo = cari('suhuTrafo');
    const batasRuang = pRuang && pRuang.batas != null ? Number(pRuang.batas) : null;
    const batasTrafo = pTrafo && pTrafo.batas != null ? Number(pTrafo.batas) : null;
    const kepala = '<div class="cek-grafik-judul"><b>Tren Suhu Ruang LVMDP dan Suhu Trafo</b> <span>(°C)</span> <span class="cek-grafik-ket">Agregasi mingguan, rata-rata</span>' +
      (batasRuang != null || batasTrafo != null ? ' <span class="cek-grafik-batas">' + [batasRuang != null ? 'Batas ruang ' + angka(batasRuang) + ' °C' : '',
        batasTrafo != null ? 'batas trafo ' + angka(batasTrafo) + ' °C' : ''].filter(Boolean).map(esc).join(', ') + '</span>' : '') + '</div>';
    const ruang = {}, trafo = {}, tanggal = [];
    (data || []).forEach(function(z){
      const k = awalMinggu(z.tanggal); let ada = false;
      if(angkaSah(z.suhu_ruangan_c)){ (ruang[k] || (ruang[k] = [])).push(Number(z.suhu_ruangan_c)); ada = true; }
      if(angkaSah(z.suhu_trafo_c)){ (trafo[k] || (trafo[k] = [])).push(Number(z.suhu_trafo_c)); ada = true; }
      if(ada) tanggal.push(z.tanggal);
    });
    if(!tanggal.length) return '<div class="cek-grafik-kartu cek-lvmdp-grafik" data-grafik="lvmdp-suhu">' + kepala + '<div class="cek-grafik-kosong">Belum ada data suhu.</div></div>';
    tanggal.sort();
    const rata = function(a){ return a && a.length ? a.reduce(function(s, v){ return s + v; }, 0) / a.length : null; };
    const titik = Array.from(new Set(Object.keys(ruang).concat(Object.keys(trafo)))).sort()
      .map(function(k){ return { minggu: k, ruang: rata(ruang[k]), trafo: rata(trafo[k]) }; });
    const L = lebarGambar('lvmdp', 680), T = 250, kiri = 58, kanan = 14, atas = 16, bawah = 38;
    const vals = [];
    titik.forEach(function(z){ if(z.ruang != null) vals.push(z.ruang); if(z.trafo != null) vals.push(z.trafo); });
    if(batasRuang != null) vals.push(batasRuang); if(batasTrafo != null) vals.push(batasTrafo);
    const sk = skala(Math.max(0, Math.min.apply(null, vals) - 3), Math.max.apply(null, vals) + 3), vMin = sk.vMin, vMaks = sk.vMaks;
    const x = function(i){ return titik.length === 1 ? (L - kiri - kanan) / 2 + kiri : kiri + i / (titik.length - 1) * (L - kiri - kanan); };
    const y = function(v){ return atas + (vMaks - v) / (vMaks - vMin) * (T - atas - bawah); };
    let svg = '<svg viewBox="0 0 ' + L + ' ' + T + '" role="img" aria-label="Tren suhu ruang LVMDP dan suhu trafo">' + kisiSumbu(L, kiri, kanan, sk, y);
    function garis(kolom, kelas, batas, mentah){
      let seg = [];
      titik.forEach(function(z, i){
        if(z[kolom] == null){ if(seg.length){ svg += '<polyline class="' + kelas + '" points="' + seg.join(' ') + '"/>'; seg = []; } return; }
        seg.push(x(i) + ',' + y(z[kolom]));
      });
      if(seg.length) svg += '<polyline class="' + kelas + '" points="' + seg.join(' ') + '"/>';
      titik.forEach(function(z, i){
        if(z[kolom] == null) return;
        // Titik mingguan merah bila ada pengukuran harian minggu itu yang melewati batas.
        const lewat = batas != null && (mentah[z.minggu] || []).some(function(v){ return v > batas; });
        svg += '<circle class="' + kelas + '-titik' + (lewat ? ' cek-grafik-titik-lewat' : '') + '" cx="' + x(i) + '" cy="' + y(z[kolom]) + '" r="' + (lewat ? 5 : 4) + '"><title>' +
          esc('Minggu mulai ' + teksTanggal(z.minggu) + ': rata-rata ' + angka(bulat(z[kolom], 1)) + ' °C' + (lewat ? ', ada pengukuran harian melewati batas ' + angka(batas) + ' °C' : '')) + '</title></circle>';
      });
      if(batas != null) svg += '<line class="cek-grafik-garis-batas" x1="' + kiri + '" x2="' + (L - kanan) + '" y1="' + y(batas) + '" y2="' + y(batas) + '"/>';
    }
    garis('ruang', 'cek-grafik-suhu-ruang', batasRuang, ruang);
    garis('trafo', 'cek-grafik-suhu-trafo', batasTrafo, trafo);
    svg += tanggalBawah(L, kiri, kanan, T, tanggal[0], tanggal[tanggal.length - 1]) + '</svg>';
    return '<div class="cek-grafik-kartu cek-lvmdp-grafik" data-grafik="lvmdp-suhu">' + kepala +
      '<div class="cek-lvmdp-legenda"><span><i class="ruang"></i>Suhu Ruang</span><span><i class="trafo"></i>Suhu Trafo</span></div>' + svg +
      '<div class="cek-grafik-ringkas">Data tercatat ' + rentangTeks(tanggal[0], tanggal[tanggal.length - 1]) + '. Pengukuran yang tidak ada tidak diisi angka pengganti.</div></div>';
  }
  // Kartu angka: nilai maksimum pada tanggal hari ini (WIB).
  function maksHariIni(data, kolom){
    const hari = hariIni();
    const ada = (data || []).filter(function(z){ return z.tanggal === hari && angkaSah(z[kolom]); }).map(function(z){ return Number(z[kolom]); });
    return ada.length ? Math.max.apply(null, ada) : null;
  }
  function kartuAngka(judul, nilai, satuan, warna){
    return '<div class="cek-lvmdp-stat"><span>' + esc(judul) + '</span><strong style="color:' + warna + '">' +
      (nilai == null ? '-' : esc(angka(bulat(nilai)) + ' ' + satuan)) + '</strong><small>' +
      (nilai == null ? 'Belum ada pengukuran hari ini' : 'Maksimum hari ini') + '</small></div>';
  }
  function gabungDataLvmdp(dataTabel, baris){
    const hasil = (dataTabel || []).map(function(z){
      return { tanggal: z.tanggal, pukul: z.pukul || '', suhu_trafo_c: z.suhu_trafo_c, suhu_ruangan_c: null,
        ampere_tertinggi_a: z.klasifikasi_arus === 'arus_tertinggi' ? z.ampere_tertinggi_a : null };
    });
    (baris || []).forEach(function(z){
      const n = z.nilai || {};
      hasil.push({ tanggal: z.tanggal, pukul: z.pukul || '', suhu_trafo_c: n['LVMDP.suhuTrafo'], suhu_ruangan_c: n['LVMDP.suhuRuangan'],
        ampere_tertinggi_a: n['LVMDP.ampereTertinggi'] });
    });
    return hasil.filter(function(z){ return angkaSah(z.suhu_trafo_c) || angkaSah(z.suhu_ruangan_c) || angkaSah(z.ampere_tertinggi_a); });
  }
  function susun(r){
    const daftar = document.getElementById('cekGrafikDaftar');
    const shift = (document.getElementById('cekGrafikShift') || {}).value || '';
    const baris = dataTersaring(r);
    const tabel = (r.lvmdp_pengukuran || []).filter(function(z){ return !shift || z.shift === shift; });
    const data = gabungDataLvmdp(tabel, baris);
    const pArus = (r.parameter || []).find(function(p){ return p.cek === 'LVMDP' && p.kode === 'ampereTertinggi'; });
    const stat = '<div class="cek-lvmdp-stat-grid">' +
      kartuAngka('Suhu Ruang', maksHariIni(data, 'suhu_ruangan_c'), '°C', '#2563eb') +
      kartuAngka('Suhu Trafo', maksHariIni(data, 'suhu_trafo_c'), '°C', '#d97706') +
      kartuAngka('Arus Tertinggi', maksHariIni(data, 'ampere_tertinggi_a'), 'A', '#0d9488') + '</div>';
    daftar.innerHTML = '<section class="cek-lvmdp-card"><div class="cek-lvmdp-kepala"><div><h3>MONITORING LVMDP</h3><p>Pemantauan suhu dan arus listrik</p></div><span>Monitoring</span></div>' +
      stat + '<h4>Grafik Temperatur</h4>' + grafikSuhu(data, r.parameter) + '<h4>Grafik Arus Tertinggi</h4>' + grafikArus(data, pArus) + '</section>' +
      '<h3 class="cek-grafik-kelompok">Cek List Chiller</h3><div class="cek-grafik-kisi-kartu">' +
      (r.parameter || []).filter(function(p){ return p.cek === 'CHILLER'; }).map(function(p){ return grafik(p, baris); }).join('') + '</div>';
    return { baris: baris, tabel: tabel };
  }
  function ukurLebar(){
    const a = document.querySelector('#cekGrafikDaftar .cek-lvmdp-card svg');
    const b = document.querySelector('#cekGrafikDaftar .cek-grafik-kisi-kartu svg');
    const baru = { lvmdp: a ? a.clientWidth : 0, chiller: b ? b.clientWidth : 0 };
    let beda = false;
    ['lvmdp', 'chiller'].forEach(function(k){ if(baru[k] >= 260 && Math.abs(baru[k] - lebarTerukur[k]) > 4){ lebarTerukur[k] = baru[k]; beda = true; } });
    return beda;
  }
  function gambar(r){
    const daftar = document.getElementById('cekGrafikDaftar'), info = document.getElementById('cekGrafikInfo');
    if(!daftar) return;
    let hasil = susun(r);
    // Gambar digambar ulang sekali dengan lebar sebenarnya agar ukuran tulisan sama dengan ukuran di layar.
    if(ukurLebar()) hasil = susun(r);
    if(info) info.textContent = 'Periode ' + teksTanggal(r.dari) + ' sampai ' + teksTanggal(r.sampai) + '. ' +
      hasil.baris.length + ' laporan cek list' + (hasil.tabel.length ? ' dan ' + hasil.tabel.length + ' catatan LVMDP dari laporan lama' : '') + '.' +
      (r.tanpa_angka ? ' ' + r.tanpa_angka + ' laporan Cek List Utilitas lama tanpa angka baku tidak ikut ditampilkan.' : '');
  }
  let tundaUkur = null;
  window.addEventListener('resize', function(){
    clearTimeout(tundaUkur);
    tundaUkur = setTimeout(function(){
      const panel = document.getElementById('subtab-' + SUBTAB);
      if(dataTerakhir && panel && !panel.classList.contains('hidden') && ukurLebar()) gambar(dataTerakhir);
    }, 200);
  });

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
