/*
 * Modul DASHBOARD: KPI, grafik, tabel SPMU, laporan terbaru, cache dashboard.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  window.openDashboardUnfinishedReports = openDashboardUnfinishedReports;
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.reportCardMarkup_ = reportCardMarkup_;
  window.loadDashboard = loadDashboard;
  // ============================================================
  // DASHBOARD
  // ============================================================
  function renderBarList(containerId, items){
    const el = document.getElementById(containerId);
    el.innerHTML = '';
    if(!items || items.length === 0){
      el.innerHTML = emptyStateHtml('Belum ada data.');
      return;
    }
    const max = Math.max.apply(null, items.map(i => i.value)) || 1;
    items.forEach(i => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = `
        <div class="bar-label" title="${escapeHtml(i.label)}">${escapeHtml(i.label)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round(i.value/max*100)}%"></div></div>
        <div class="bar-val">${i.value}</div>
      `;
      el.appendChild(row);
    });
  }

  function formatDashboardQuantity_(value){
    const n=Number(value||0);
    if(!Number.isFinite(n)) return '0';
    return new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}).format(n);
  }

  function formatDashboardUnitQuantity_(value){
    const n=Number(value||0);
    if(!Number.isFinite(n)) return '0';
    return new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}).format(Math.round(n));
  }

  function renderDashboardNewItemRows_(rows, emptyText, wholeNumbers){
    if(!Array.isArray(rows) || rows.length === 0){
      return '<tr><td colspan="3" class="dashboard-new-item-empty">'+escapeHtml(emptyText||'Belum ada data.')+'</td></tr>';
    }
    return rows.map(row => {
      const nama = row?.nama ?? row?.item ?? row?.name ?? '-';
      const type = row?.type ?? row?.tipe ?? '-';
      const jumlah = row?.jumlah ?? row?.quantity ?? row?.qty ?? 0;
      const formatJumlah = wholeNumbers ? formatDashboardUnitQuantity_(jumlah) : formatDashboardQuantity_(jumlah);
      return '<tr><td>'+escapeHtml(nama)+'</td><td>'+escapeHtml(type)+'</td><td class="num">'+escapeHtml(formatJumlah)+'</td></tr>';
    }).join('');
  }

  function renderDashboardNewItemStats_(data){
    const d=data||{};
    const spareTotal=document.getElementById('statSparePartTotalQty');
    const unitTotal=document.getElementById('statUnitBaruTotalQty');
    const spareBody=document.getElementById('dashSparePartStats');
    const unitBody=document.getElementById('dashUnitBaruStats');
    if(spareTotal) spareTotal.innerText=formatDashboardQuantity_(d.spare_part_total_quantity);
    if(unitTotal) unitTotal.innerText=formatDashboardUnitQuantity_(d.unit_baru_total_quantity);
    if(spareBody) spareBody.innerHTML=renderDashboardNewItemRows_(d.spare_part_stats,'Belum ada data spare part.',false);
    if(unitBody) unitBody.innerHTML=renderDashboardNewItemRows_(d.unit_baru_stats,'Belum ada data unit baru.',true);
  }

  function renderStatusChart(selesai, belum){
    const ctx = document.getElementById('statusChart');
    const legendEl = document.getElementById('statusLegend');
    if(!ctx || !legendEl) return;

    if(statusChartInstance){
      try{ statusChartInstance.destroy(); }catch(_e){}
      statusChartInstance = null;
    }

    const data = [selesai, belum];
    const labels = ['Selesai', 'Belum Selesai'];
    const colors = ['#1a9e57', '#b91c1c'];

    // Temuan S9 (08-12-2026): kanvas grafik tidak boleh dihapus saat periode kosong. Dulu isi wadah
    // diganti tulisan kosong sehingga grafik tidak pernah muncul lagi sampai halaman dimuat ulang.
    const wrap = ctx.parentElement;
    let emptyEl = wrap ? wrap.querySelector('.chart-empty') : null;
    if(selesai === 0 && belum === 0){
      ctx.style.display = 'none';
      if(wrap && !emptyEl){
        emptyEl = document.createElement('div');
        emptyEl.className = 'chart-empty';
        wrap.appendChild(emptyEl);
      }
      if(emptyEl) emptyEl.innerHTML = emptyStateHtml('Belum ada data pada periode ini.');
      legendEl.innerHTML = '';
      return;
    }
    ctx.style.display = '';
    if(emptyEl) emptyEl.remove();

    // Chart.js dimuat deferred dari index.html. Jangan biarkan race condition
    // menghentikan seluruh render Dashboard jika library belum siap.
    if(typeof window.Chart !== 'function'){
      renderStatusLegend_(legendEl, labels, colors, data);

      if(!ctx.dataset.chartRetryBound){
        ctx.dataset.chartRetryBound = '1';
        const ready = window.__ipsrsChartReady;
        if(ready && typeof ready.then === 'function'){
          ready.then(function(){
            if(ctx.isConnected && document.getElementById('page-dashboard')?.classList.contains('active')){
              delete ctx.dataset.chartRetryBound;
              renderStatusChart(selesai, belum);
            }
          }).catch(function(err){
            console.warn('Chart.js belum tersedia:', err);
          });
        }
      }
      return;
    }

    statusChartInstance = new window.Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0 }] },
      options: {
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: { legend: { display: false } }      }
    });

    renderStatusLegend_(legendEl, labels, colors, data);
  }

  // Keterangan grafik status (satu tempat; dulu ditulis dua kali).
  function renderStatusLegend_(legendEl, labels, colors, data){
    legendEl.innerHTML = '';
    labels.forEach((lbl, i) => {
      const row = document.createElement('div');
      row.className = 'legend-row';
      row.innerHTML = `<span class="legend-dot" style="background:${colors[i]}"></span><span class="lbl">${lbl}</span><span class="val">${data[i]}</span>`;
      legendEl.appendChild(row);
    });
  }

  // Komponen kartu laporan tunggal dipakai bersama oleh Dashboard dan Daftar Laporan.
  // Satu markup + satu sumber style: perubahan desain kartu cukup dilakukan sekali.
  function formatReportInputDateTime_(value){
    if(!value) return '-';
    try{
      const d = new Date(value);
      if(Number.isNaN(d.getTime())) return '-';
      const parts = new Intl.DateTimeFormat('id-ID',{
        timeZone:'Asia/Jakarta',
        day:'2-digit',
        month:'2-digit',
        year:'numeric',
        hour:'2-digit',
        minute:'2-digit',
        hour12:false
      }).formatToParts(d);
      const get = type => (parts.find(p => p.type === type)?.value || '');
      return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
    }catch(e){
      return '-';
    }
  }

  function formatReportIncidentTime_(value){
    const s = String(value || '').trim();
    if(!s) return '-';
    const m = s.match(/^(\d{1,2}:\d{2})/);
    return m ? m[1] : s;
  }

  function reportCardMarkup_(row){
    const inputDateTime = formatReportInputDateTime_(row.created_at || row.createdAt || row.CREATED_AT);
    const incidentTime = formatReportIncidentTime_(row.Pukul);
    const inputTimeHtml = incidentTime !== '-'
      ? `
        <span class="rc-time" aria-label="Jam kejadian">
          <svg class="rc-clock-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5"></circle>
            <path d="M12 7.5v5l3.2 1.9"></path>
          </svg>
          <span>${escapeHtml(incidentTime)}</span>
        </span>`
      : `
        <span class="rc-time" aria-label="Jam kejadian">
          <svg class="rc-clock-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5"></circle>
            <path d="M12 7.5v5l3.2 1.9"></path>
          </svg>
          <span>-</span>
        </span>`;

    return `
      <div class="rc-top">
        <div class="rc-title">
          <span class="rc-date">${escapeHtml(formatTanggalDisplay(row.Tanggal))}</span>
          ${inputTimeHtml}
          <span class="rc-separator" aria-hidden="true"></span>
          <span class="rc-room">${escapeHtml(row.Ruang)}</span>
        </div>
        <span class="pill ${row.Status === 'Selesai' ? 'success' : 'warning'}">
          ${escapeHtml(row.Status)}
        </span>
      </div>
      <div class="rc-line">
        <span class="rc-label">Masalah:</span>
        ${escapeHtml(row.MasalahKegiatan || '-')}
      </div>
      <div class="rc-line">
        <span class="rc-label">Tindak Lanjut:</span>
        ${escapeHtml(row.Tindakan || '-')}
      </div>
      <div class="rc-line rc-petugas">
        <span class="rc-label">Petugas:</span>
        ${escapeHtml(row.Petugas || '-')}
      </div>
      <div class="rc-input-meta">
        <span>Tgl &amp; Jam Input:</span>
        <strong>${escapeHtml(inputDateTime.split(' ')[0])}</strong>
        <svg class="rc-input-clock-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5"></circle>
          <path d="M12 7.5v5l3.2 1.9"></path>
        </svg>
        <strong>${escapeHtml(inputDateTime.split(' ').slice(1).join(' ') || '-')}</strong>
      </div>
    `;
  }

  function renderRecentList(recent){
    const el = document.getElementById('recentList');
    el.innerHTML = '';
    if(!recent || recent.length === 0){
      el.innerHTML = emptyStateHtml('Belum ada laporan.');
      return;
    }
    recent.forEach(r => {
      const item = document.createElement('div');
      item.className = 'rcard ' + (
        r.Status === 'Selesai'
          ? 'rc-status-selesai'
          : (r.Status === 'Belum' ? 'rc-status-belum' : 'rc-status-proses')
      );
      item.innerHTML = reportCardMarkup_(r);
      el.appendChild(item);
    });
  }

  function bindDashboardUnfinishedDrilldown(){
    const valueEl = document.getElementById('statBelum');
    if(!valueEl) return;
    const card = valueEl.closest('.stat-card');
    if(!card || card.dataset.ipsrsDrilldownBound === '1') return;
    card.dataset.ipsrsDrilldownBound = '1';
    card.style.cursor = 'pointer';
    card.title = 'Lihat laporan yang belum selesai';
    card.addEventListener('click', function(event){
      event.preventDefault();
      openDashboardUnfinishedReports();
    });
  }

  // Cache sangat pendek untuk navigasi Dashboard berulang. Tujuannya hanya
  // menghindari request identik saat user bolak-balik menu dalam beberapa detik;
  // cache dibersihkan segera setelah create/edit laporan.
  const _dashboardResponseCache = new Map();
  const _dashboardInflight = new Map();
  const _DASHBOARD_CACHE_TTL = 3000;
  let _dashboardCacheGeneration = 0;

  function clearDashboardResponseCache(){
    // Invalidasi juga request yang masih berjalan agar respons lama tidak
    // mengisi ulang cache setelah laporan baru dibuat atau diedit.
    _dashboardCacheGeneration++;
    _dashboardResponseCache.clear();
    _dashboardInflight.clear();
  }

  window.__ipsrsClearDashboardCache = clearDashboardResponseCache;

  function getDashboardDataCached_(bulan, staffFilter){
    const key = String(bulan || '') + '|' + String(staffFilter || '');
    const cached = _dashboardResponseCache.get(key);
    if(cached && (Date.now() - cached.at) < _DASHBOARD_CACHE_TTL){
      return Promise.resolve(cached.value);
    }
    if(_dashboardInflight.has(key)) return _dashboardInflight.get(key);

    const requestGeneration = _dashboardCacheGeneration;
    // DashboardStats sekarang sudah membawa KPI monitoring hari yang sama,
    // sehingga tidak perlu request apiGetStaffMonitoring kedua.
    let p;
    p = authRun('apiDashboardStats', bulan, staffFilter)
      .then(function(statsJson){
        const monData = statsJson && statsJson.data && statsJson.data.monitoring_today
          ? statsJson.data.monitoring_today
          : {tanggal:todayLocalISO(),data:[]};
        const value=[statsJson,{ok:!!(statsJson&&statsJson.ok),data:Array.isArray(monData.data)?monData.data:[]}];
        // Respons dari generasi cache lama tidak boleh disimpan kembali.
        if(requestGeneration === _dashboardCacheGeneration){
          _dashboardResponseCache.set(key,{at:Date.now(),value:value});
        }
        return value;
      }).finally(function(){
        // Request lama tidak boleh menghapus referensi request baru dengan key sama.
        if(_dashboardInflight.get(key) === p) _dashboardInflight.delete(key);
      });

    _dashboardInflight.set(key,p);
    return p;
  }

  async function loadDashboard(){
    // Satu sumber status loading Dashboard: request ini sendiri.
    // Tidak lagi bergantung pada intersep window.fetch global.
    const dashboardLoadSeq = (window.__ipsrsDashboardLoadSeq || 0) + 1;
    window.__ipsrsDashboardLoadSeq = dashboardLoadSeq;
    if(typeof window.__ipsrsDashboardLoadingStart === 'function'){
      window.__ipsrsDashboardLoadingStart(dashboardLoadSeq);
    }
    let dashboardLoadOk = false;
    const bulan = document.getElementById('DashBulan').value;
    // SENGAJA tidak fallback ke adminSelectedStaffId (default punya tab Laporan)
    // -- Dashboard punya pilihan sendiri lewat dropdown #DashStaff, default "Semua Petugas".
    const staffFilter = document.getElementById('DashStaff').value || null;
    // Dashboard KPI hari ini harus selalu membaca status terbaru.
    // Cache Monitoring tetap dipakai untuk halaman Laporan, tetapi entry
    // monitoring untuk tanggal yang sedang ditampilkan di Dashboard
    // dibersihkan sebelum request agar laporan yang baru masuk tidak tertahan
    // oleh cache 30 detik.
    if(typeof window.__ipsrsClearLaporanApiCache === 'function'){
      window.__ipsrsClearLaporanApiCache('apiGetStaffMonitoring', [bulan, todayLocalISO()]);
    }
    try{
      const [statsJson, monJson] = await getDashboardDataCached_(bulan, staffFilter);

      // Request yang lebih baru sudah berjalan: abaikan response request lama.
      if(dashboardLoadSeq !== window.__ipsrsDashboardLoadSeq) return;

      if(monJson && monJson.ok){
        // Terapkan filter petugas yang sama dengan yang dipakai statsJson, supaya
        // KPI "Kepatuhan Hari Ini" tidak menyesatkan saat user memilih 1 petugas.
        // Juga hanya hitung staf berstatus Aktif (Calon/Nonaktif tidak wajib lapor).
        const monData = Array.isArray(monJson.data)
          ? monJson.data.filter(s => s.status === 'Aktif' && (!staffFilter || s.staff_id === staffFilter))
          : [];
        const total = monData.length;
        const sudah = monData.filter(s => s.status_hari_ini === 'SUDAH_ISI').length;
        // B2 (08-12-2026): belum isi yang masih dalam jatah libur 2 hari per minggu tidak
        // dihitung tidak patuh. Kepatuhan hari ini dihitung dari petugas yang wajib isi hari ini.
        const belum = monData.filter(s => s.status_hari_ini === 'BELUM_ISI').length;
        const jatahLibur = monData.filter(s => s.status_hari_ini === 'BELUM_ISI_JATAH_LIBUR').length;
        const wajibHariIni = sudah + belum;
        const persen = wajibHariIni > 0 ? Math.round((sudah/wajibHariIni)*100) : 100;
        document.getElementById('statPetugasAktif').innerText = total;
        document.getElementById('statSudahIsiHariIni').innerText = sudah;
        document.getElementById('statBelumIsiHariIni').innerText = belum;
        document.getElementById('statComplianceHariIni').innerText = persen + '%';
        const catatanLibur = jatahLibur > 0 ? ' ' + jatahLibur + ' petugas belum isi tetapi masih dalam jatah libur 2 hari per minggu.' : '';
        document.getElementById('dashComplianceNote').innerText = (belum > 0
          ? belum + ' petugas belum mengisi laporan hari ini dan jatah liburnya minggu ini sudah habis. Daftarnya ada di Laporan, Monitoring Harian.'
          : (total > 0 ? 'Semua petugas yang wajib isi hari ini sudah mengisi laporan.' : 'Master staf belum tersedia.')) + catatanLibur;
      }

      if(!statsJson || !statsJson.ok){
        const msg = (statsJson && statsJson.msg) ? String(statsJson.msg) : 'Dashboard gagal mengambil data dari server.';
        console.error('Dashboard API gagal:', msg, statsJson);
        const note = document.getElementById('dashComplianceNote');
        if(note) note.innerText = 'Gagal memuat data Dashboard: ' + msg + '. Silakan klik Muat Ulang / buka kembali Dashboard.';
        throw new Error('Dashboard API gagal: ' + msg);
      }
      const d = statsJson.data;
      document.getElementById('statTotal').innerText = d.total;
      document.getElementById('statSelesai').innerText = d.selesai;
      document.getElementById('statBelum').innerText = d.belum;
      document.getElementById('statPersen').innerText = d.total ? Math.round(d.selesai / d.total * 100) + '%' : '0%';
      const sparePartStat = document.getElementById('statSparePartBaru');
      const unitBaruStat = document.getElementById('statUnitBaru');
      if(sparePartStat) sparePartStat.innerText = Number(d.spare_part_baru || 0);
      if(unitBaruStat) unitBaruStat.innerText = Number(d.unit_baru || 0);
      renderDashboardNewItemStats_(d);
      bindDashboardUnfinishedDrilldown();

      const pencapaianOrder = ['Selesai','Sebagian','Belum Selesai','Ditunda','Tindak Lanjut','Belum Diisi'];
      const pencapaianBars = pencapaianOrder
        .map(label => ({ label, value: (d.pencapaian && d.pencapaian[label]) || 0 }))
        .filter(x => x.value > 0);
      renderBarList('barPencapaian', pencapaianBars.length ? pencapaianBars : [{label:'Belum ada data', value:0}]);

      const sortDashboardBars = arr => (Array.isArray(arr) ? arr.slice().sort((a,b) => Number(b.value||0)-Number(a.value||0) || String(a.label||'').localeCompare(String(b.label||''),'id')) : []);
      renderBarList('barKategori', sortDashboardBars(d.kategori));
      renderBarList('barArea', sortDashboardBars(d.area));
      renderStatusChart(d.selesai, d.belum);
      renderRecentList(d.recent);

      renderBarList('barStaff', (Array.isArray(d.staff) ? d.staff.slice() : []).sort((a,b) => Number(b.value||0)-Number(a.value||0) || String(a.nama||a.staff_id||'').localeCompare(String(b.nama||b.staff_id||''),'id')).map(s => ({ label: (s.nama||s.staff_id), value: s.value })));
      dashboardLoadOk = true;
    }catch(e){
      console.error('Dashboard data error:', e);
      const note = document.getElementById('dashComplianceNote');
      if(note) note.innerText = 'Dashboard belum dapat memuat data. ' + String(e?.message || e);
    }finally{
      if(typeof window.__ipsrsDashboardLoadingDone === 'function'){
        window.__ipsrsDashboardLoadingDone(dashboardLoadSeq, dashboardLoadOk);
      }
    }
  }


  // Dipindah dari core/navigation.js 08-12-2026 (isi tidak diubah).
  function openDashboardUnfinishedReports(){
    // Dashboard -> Laporan -> Daftar Laporan:
    // tampilkan seluruh laporan dalam scope hak akses user, lalu filter
    // status "Belum Selesai". Laporan Saya tetap khusus laporan user login.
    window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = true;
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = 'daftar';
    goPage('laporan');
  }
})();
