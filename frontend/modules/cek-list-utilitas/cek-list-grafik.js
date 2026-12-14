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

  // ---------- Grafik monitoring LVMDP: agregasi mingguan dari tabel lvmdp_pengukuran ----------
  function awalMinggu(iso){
    const d = new Date(iso + 'T00:00:00Z');
    const hari = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - hari);
    return d.toISOString().slice(0, 10);
  }
  function grafikLvmdp(judul, satuan, data, kolom, mode){
    const kelompok = {};
    (data || []).forEach(function(z){
      const v = z[kolom];
      if(v == null || !isFinite(Number(v))) return;
      const k = awalMinggu(z.tanggal);
      if(!kelompok[k]) kelompok[k] = [];
      kelompok[k].push(Number(v));
    });
    const titik = Object.keys(kelompok).sort().map(function(k){
      const vals = kelompok[k];
      const nilai = mode === 'rata' ? vals.reduce(function(s,v){ return s+v; },0)/vals.length : Math.max.apply(null, vals);
      return { tanggal:k, nilai:nilai, jumlah:vals.length };
    });
    const catatanRentang=(data||[]).filter(function(z){return z[kolom]!=null&&isFinite(Number(z[kolom]))&&/^\d{4}-\d{2}-\d{2}$/.test(z.tanggal||'');});
    const tanggalAwal=catatanRentang.map(function(z){return z.tanggal;}).sort()[0];
    const tanggalAkhir=catatanRentang.map(function(z){return z.tanggal;}).sort().slice(-1)[0];
    const kepala = '<div class="cek-grafik-judul"><b>' + esc(judul) + '</b> <span>(' + esc(satuan) + ')</span><span class="cek-grafik-batas">Agregasi mingguan · ' + (mode === 'rata' ? 'rata-rata' : 'nilai maksimum') + '</span></div>';
    if(!titik.length) return '<div class="cek-grafik-kartu">' + kepala + '<div class="cek-grafik-kosong">Belum ada data pada periode ini.</div></div>';
    const L=680,T=220,kiri=82,kanan=16,atas=16,bawah=34;
    let vMin=Math.min.apply(null,titik.map(function(z){return z.nilai;}));
    let vMaks=Math.max.apply(null,titik.map(function(z){return z.nilai;}));
    if(vMin===vMaks){vMin=Math.max(0,vMin-1);vMaks=vMaks+1;}
    const rentang=vMaks-vMin; vMin=Math.max(0,vMin-rentang*0.15); vMaks=vMaks+rentang*0.15;
    const x=function(i){return titik.length===1?(L-kiri-kanan)/2+kiri:kiri+i/(titik.length-1)*(L-kiri-kanan);};
    const y=function(v){return atas+(vMaks-v)/(vMaks-vMin)*(T-atas-bawah);};
    let svg='<svg viewBox="0 0 '+L+' '+T+'" role="img" aria-label="'+esc(judul)+'">';
    for(let i=0;i<=4;i++){
      const v=vMin+(vMaks-vMin)*i/4, yy=y(v);
      svg+='<line class="cek-grafik-kisi" x1="'+kiri+'" x2="'+(L-kanan)+'" y1="'+yy+'" y2="'+yy+'"/><text class="cek-grafik-sumbu" x="'+(kiri-7)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(angka(Math.round(v*10)/10))+'</text>';
    }
    svg+='<polyline class="cek-grafik-garis" points="'+titik.map(function(z,i){return x(i)+','+y(z.nilai);}).join(' ')+'"/>';
    titik.forEach(function(z,i){svg+='<circle class="cek-grafik-titik" cx="'+x(i)+'" cy="'+y(z.nilai)+'" r="4"><title>Minggu mulai '+esc(teksTanggal(z.tanggal))+': '+esc(angka(Math.round(z.nilai*100)/100))+' '+esc(satuan)+' ('+z.jumlah+' catatan)</title></circle>';});
    // Tandai nilai arus harian tertinggi pada seluruh periode grafik, lengkap dengan angka dan tanggal pengukuran.
    if(kolom==='ampere_tertinggi_a'){
      const catatan=(data||[]).filter(function(z){return z[kolom]!=null&&isFinite(Number(z[kolom]));});
      if(catatan.length){
        const maksimum=Math.max.apply(null,catatan.map(function(z){return Number(z[kolom]);}));
        const puncak=catatan.filter(function(z){return Number(z[kolom])===maksimum;})
          .sort(function(a,b){return (a.tanggal+' '+(a.pukul||'')).localeCompare(b.tanggal+' '+(b.pukul||''));})[0];
        const indeks=titik.findIndex(function(z){return z.tanggal===awalMinggu(puncak.tanggal);});
        if(indeks>=0){
          const px=x(indeks), py=y(maksimum);
          const jangkar='middle';
          const tx=px;
          const ty=py-14;
          const label=teksTanggal(puncak.tanggal)+' | ('+angka(Math.round(maksimum*100)/100)+' A)';
          svg+='<circle cx="'+px+'" cy="'+py+'" r="7" fill="#dc2626" stroke="#ffffff" stroke-width="2.5"><title>Arus tertinggi '+esc(label)+'</title></circle>'+
            '<text x="'+tx+'" y="'+ty+'" text-anchor="'+jangkar+'" fill="#dc2626" font-size="14" font-weight="700" stroke="#ffffff" stroke-width="3" paint-order="stroke">'+esc(label)+'</text>';
        }
      }
    }
    svg+='<text class="cek-grafik-tanggal" x="'+kiri+'" y="'+(T-9)+'">'+esc(teksTanggal(tanggalAwal||titik[0].tanggal))+'</text><text class="cek-grafik-tanggal" x="'+(L-kanan)+'" y="'+(T-9)+'" text-anchor="end">'+esc(teksTanggal(tanggalAkhir||titik[titik.length-1].tanggal))+'</text></svg>';
    const vals=titik.map(function(z){return z.nilai;});
    const hariRentang=tanggalAwal&&tanggalAkhir?Math.floor((Date.parse(tanggalAkhir+'T00:00:00Z')-Date.parse(tanggalAwal+'T00:00:00Z'))/86400000)+1:0;
    const mingguRentang=hariRentang?Math.ceil(hariRentang/7):titik.length;
    const bulanRentang=tanggalAwal&&tanggalAkhir?Math.max(1,(Number(tanggalAkhir.slice(0,4))-Number(tanggalAwal.slice(0,4)))*12+Number(tanggalAkhir.slice(5,7))-Number(tanggalAwal.slice(5,7))):0;
    const nilaiTerendah=Math.round(Math.min.apply(null,vals)*100)/100;
    const nilaiTertinggi=Math.round(Math.max.apply(null,vals)*100)/100;
    const ringkasanRentang=tanggalAwal&&tanggalAkhir?'Data tercatat '+teksTanggal(tanggalAwal)+' - '+teksTanggal(tanggalAkhir)+' (± '+mingguRentang+' Minggu/ '+bulanRentang+' bulan)':'Data tercatat pada '+titik.length+' minggu';
    const ringkasanArus='Arus Terendah '+angka(nilaiTerendah)+' '+satuan+' - Arus Tertinggi ';
    const rentangTampil=esc(ringkasanRentang).replace('(± ','(<strong>±</strong> ');
    return '<div class="cek-grafik-kartu">'+kepala+svg+'<div class="cek-grafik-ringkas">'+rentangTampil+' | '+esc(ringkasanArus)+'<strong style="color:#dc2626">'+esc(angka(nilaiTertinggi)+' '+satuan)+'</strong></div></div>';
  }

  // Kartu monitoring selalu memakai nilai maksimum pada tanggal hari ini.
  // Grafik garis tetap memakai seluruh riwayat dalam rentang maksimal 90 hari.
  function nilaiMaksHariIni(data, kolom){
    const hari = hariIni();
    const baca=function(z){return z.nilai ? z.nilai[kolom] : z[kolom];};
    const ada=(data||[]).filter(function(z){
      return z.tanggal===hari && baca(z)!=null && isFinite(Number(baca(z)));
    });
    return ada.length ? Math.max.apply(null, ada.map(function(z){return Number(baca(z));})) : null;
  }
  function kartuAngka(judul, nilai, satuan, warna, catatan){
    return '<div class="cek-lvmdp-stat"><span>'+esc(judul)+'</span><strong style="color:'+warna+'">'+
      (nilai==null?'—':esc(angka(Math.round(Number(nilai)*100)/100)))+' '+esc(satuan)+'</strong><small>'+esc(catatan)+'</small></div>';
  }
  function gabungDataLvmdp(dataTabel, baris){
    const hasil=(dataTabel||[]).map(function(z){return {tanggal:z.tanggal,pukul:z.pukul||'00:00',
      suhu_trafo_c:z.suhu_trafo_c, suhu_ruangan_c:null, ampere_tertinggi_a:z.ampere_tertinggi_a,
      klasifikasi_arus:z.klasifikasi_arus||'arus_tertinggi', sumber:'tabel'};});
    (baris||[]).forEach(function(z){
      const n=z.nilai||{};
      hasil.push({tanggal:z.tanggal,pukul:z.pukul||'00:00',
        suhu_trafo_c:n['LVMDP.suhuTrafo'],suhu_ruangan_c:n['LVMDP.suhuRuangan'],
        ampere_tertinggi_a:n['LVMDP.ampereTertinggi'],klasifikasi_arus:'arus_tertinggi',sumber:'laporan'});
    });
    return hasil.filter(function(z){return z.suhu_trafo_c!=null||z.suhu_ruangan_c!=null||z.ampere_tertinggi_a!=null;})
      .sort(function(a,b){return (a.tanggal+' '+a.pukul).localeCompare(b.tanggal+' '+b.pukul);});
  }
  function grafikSuhuGabungan(data, parameter){
    const ruang={}, trafo={};
    (data||[]).forEach(function(z){
      const k=awalMinggu(z.tanggal);
      if(z.suhu_ruangan_c!=null&&isFinite(Number(z.suhu_ruangan_c)))(ruang[k]||(ruang[k]=[])).push(Number(z.suhu_ruangan_c));
      if(z.suhu_trafo_c!=null&&isFinite(Number(z.suhu_trafo_c)))(trafo[k]||(trafo[k]=[])).push(Number(z.suhu_trafo_c));
    });
    const keys=Array.from(new Set(Object.keys(ruang).concat(Object.keys(trafo)))).sort();
    const titik=keys.map(function(k){
      const a=ruang[k]||[], b=trafo[k]||[];
      return {tanggal:k,ruang:a.length?a.reduce(function(s,v){return s+v;},0)/a.length:null,
        trafo:b.length?b.reduce(function(s,v){return s+v;},0)/b.length:null};
    });
    const valid=titik.filter(function(z){return z.ruang!=null||z.trafo!=null;});
    const pRuang=(parameter||[]).find(function(p){return p.cek==='LVMDP'&&p.kode==='suhuRuangan';});
    const pTrafo=(parameter||[]).find(function(p){return p.cek==='LVMDP'&&p.kode==='suhuTrafo';});
    const batasRuang=pRuang&&pRuang.batas!=null?Number(pRuang.batas):null;
    const batasTrafo=pTrafo&&pTrafo.batas!=null?Number(pTrafo.batas):null;
    const kepala='<div class="cek-grafik-judul"><b>Tren Suhu Ruang LVMDP dan Suhu Trafo</b> <span>(°C)</span>'+
      (batasRuang!=null?' <span class="cek-grafik-batas">Batas ruang '+esc(angka(batasRuang))+' °C</span>':'')+
      (batasTrafo!=null?' <span class="cek-grafik-batas">Batas trafo '+esc(angka(batasTrafo))+' °C</span>':'')+'</div>';
    if(!valid.length) return '<div class="cek-grafik-kartu">'+kepala+'<div class="cek-grafik-kosong">Belum ada data suhu.</div></div>';
    const L=640,T=250,kiri=58,kanan=16,atas=16,bawah=38;
    const vals=[]; valid.forEach(function(z){if(z.ruang!=null)vals.push(z.ruang);if(z.trafo!=null)vals.push(z.trafo);});
    if(batasRuang!=null) vals.push(batasRuang); if(batasTrafo!=null) vals.push(batasTrafo);
    let vMin=Math.max(0,Math.min.apply(null,vals)-5),vMaks=Math.max.apply(null,vals)+5;
    if(vMaks===vMin)vMaks=vMin+1;
    const x=function(i){return titik.length===1?(L-kiri-kanan)/2+kiri:kiri+i/(titik.length-1)*(L-kiri-kanan);};
    const y=function(v){return atas+(vMaks-v)/(vMaks-vMin)*(T-atas-bawah);};
    let svg='<svg viewBox="0 0 '+L+' '+T+'" role="img" aria-label="Tren suhu ruang LVMDP dan suhu trafo">';
    for(let i=0;i<=4;i++){const v=vMin+(vMaks-vMin)*i/4,yy=y(v);svg+='<line class="cek-grafik-kisi" x1="'+kiri+'" x2="'+(L-kanan)+'" y1="'+yy+'" y2="'+yy+'"/><text class="cek-grafik-sumbu" x="'+(kiri-7)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(angka(Math.round(v*10)/10))+'</text>';}
    function garis(kolom,kelas,batas){
      let seg=[]; titik.forEach(function(z,i){if(z[kolom]==null){if(seg.length){svg+='<polyline class="'+kelas+'" points="'+seg.join(' ')+'"/>';seg=[];}return;}seg.push(x(i)+','+y(z[kolom]));});
      if(seg.length)svg+='<polyline class="'+kelas+'" points="'+seg.join(' ')+'"/>';
      titik.forEach(function(z,i){if(z[kolom]!=null){const sumberMingguan=(kolom==='ruang'?ruang:trafo)[z.tanggal]||[];const lewat=batas!=null&&Number.isFinite(Number(batas))&&sumberMingguan.some(function(v){return Number.isFinite(Number(v))&&Number(v)>Number(batas);});const keterangan=teksTanggal(z.tanggal)+': rata-rata mingguan '+angka(Math.round(z[kolom]*10)/10)+' °C'+(lewat?' · ada pengukuran harian melewati batas '+batas+' °C':'');svg+='<circle class="'+kelas+'-titik'+(lewat?' cek-grafik-titik-lewat':'')+'" cx="'+x(i)+'" cy="'+y(z[kolom])+'" r="'+(lewat?5:4)+'"><title>'+esc(keterangan)+'</title></circle>';}});
      if(batas!=null)svg+='<line class="cek-grafik-garis-batas" x1="'+kiri+'" x2="'+(L-kanan)+'" y1="'+y(batas)+'" y2="'+y(batas)+'"/>';
    }
    garis('ruang','cek-grafik-suhu-ruang',batasRuang); garis('trafo','cek-grafik-suhu-trafo',batasTrafo);
    svg+='<text class="cek-grafik-sumbu" x="'+kiri+'" y="'+(T-9)+'">'+esc(teksTanggal(titik[0].tanggal))+'</text><text class="cek-grafik-sumbu" x="'+(L-kanan)+'" y="'+(T-9)+'" text-anchor="end">'+esc(teksTanggal(titik[titik.length-1].tanggal))+'</text></svg>';
    return '<div class="cek-grafik-kartu cek-lvmdp-grafik">'+kepala+'<div class="cek-lvmdp-legenda"><span><i class="ruang"></i>Suhu Ruang LVMDP</span><span><i class="trafo"></i>Suhu Trafo</span></div>'+svg+
      '<div class="cek-grafik-ringkas">Data yang tidak memiliki hasil pengukuran tidak diisi dengan angka default.</div></div>';
  }
  function gambar(r){
    const daftar = document.getElementById('cekGrafikDaftar'), info = document.getElementById('cekGrafikInfo');
    const baris = dataTersaring(r);
    if(!daftar) return;
    const dataLvmdp = r.lvmdp_pengukuran || [];
    const dataGabungan = gabungDataLvmdp(dataLvmdp, baris);
    const dataArus = dataGabungan.filter(function(z){ return z.ampere_tertinggi_a != null && z.klasifikasi_arus === 'arus_tertinggi'; });
    const suhuRuang = nilaiMaksHariIni(dataGabungan, 'suhu_ruangan_c');
    const suhuTrafo = nilaiMaksHariIni(dataGabungan, 'suhu_trafo_c');
    const arus = nilaiMaksHariIni(dataArus, 'ampere_tertinggi_a');
    const grafikSuhu = grafikSuhuGabungan(dataGabungan, r.parameter);
    const grafikArus = grafikLvmdp('Ampere Tertinggi', 'A', dataArus, 'ampere_tertinggi_a', 'maks');
    const grafikChiller = r.parameter.filter(function(p){ return p.cek === 'CHILLER'; }).map(function(p){ return grafik(p, baris); }).join('');
    const stat='<div class="cek-lvmdp-stat-grid">'+
      kartuAngka('Suhu Ruang LVMDP',suhuRuang,'°C','#2563eb',suhuRuang==null?'Belum ada pengukuran':'Maksimum hari ini')+
      kartuAngka('Suhu Trafo',suhuTrafo,'°C','#d97706','Maksimum hari ini')+
      kartuAngka('Arus Tertinggi',arus,'A','#0d9488','Maksimum hari ini')+'</div>';
    const lvmdp='<section class="cek-lvmdp-card"><div class="cek-lvmdp-kepala"><div><h3>MONITORING LVMDP</h3><p>Pemantauan suhu dan arus listrik</p></div><span>Monitoring</span></div>'+
      stat+'<h4>Grafik Temperatur</h4>'+grafikSuhu+'<h4>Grafik Arus Tertinggi</h4>'+grafikArus+'</section>';
    daftar.innerHTML=lvmdp+'<h3 class="cek-grafik-kelompok">Cek List Chiller</h3><div class="cek-grafik-kisi-kartu">'+grafikChiller+'</div>';
    if(info) info.textContent = 'Periode '+teksTanggal(r.dari)+' sampai '+teksTanggal(r.sampai)+'. Data LVMDP: '+dataLvmdp.length+' catatan pengukuran dan '+baris.length+' laporan cek list ('+baris.length+' cek list).'+
      (r.tanpa_angka?' '+r.tanpa_angka+' laporan Cek List Utilitas lama tanpa angka baku tidak ikut ditampilkan.':'');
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
