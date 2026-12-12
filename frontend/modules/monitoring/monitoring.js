/*
 * Modul MONITORING: Monitoring Harian (subtab Laporan) dan detail staf (kalender bulanan dan laporannya).
 */
// Data bersama modul ini (dipakai file lain), tetap di lingkup global.
let _monData;
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.loadStaffMonitoring = loadStaffMonitoring;
  window.renderStaffMonitoring = renderStaffMonitoring;
  window.closeStaffDetailModal = closeStaffDetailModal;
  // ============================================================
  // MONITORING HARIAN
  // ============================================================
  _monData = [];
  let _monSummary = {};

  function loadStaffMonitoring(){ return IPSRS.hooks.invoke('loadStaffMonitoring', loadStaffMonitoring__core, this, arguments); }
  async function loadStaffMonitoring__core(){
    const bulan = document.getElementById('MonBulan').value;
    const tanggal = document.getElementById('MonTanggal').value;
    // Monitoring Harian selalu meminta data terbaru ke server (tidak ada simpanan sementara untuk data ini).
    setMsg('monMsg', 'Memuat data monitoring...');
    try{
      const json = await authRun('apiGetStaffMonitoring', bulan, tanggal);
      if(!json || !json.ok){
        setMsg('monMsg', (json && json.msg) ? json.msg : 'Gagal memuat data monitoring.', true);
        _monData = [];
        renderStaffMonitoring();
        return false;
      }
      _monData = json.data || [];
      _monSummary = { hari_wajib_terhitung: json.hari_wajib_terhitung || 0, tanggal: json.tanggal, bulan: json.bulan };
      renderStaffMonitoring();
      return true;
    }catch(err){
      setMsg('monMsg', 'Error: ' + (err && err.message ? err.message : err), true);
      return false;
    }
  }

  function renderStaffMonitoring(){
    const status = document.getElementById('MonFilterStatus').value;
    const bidang = document.getElementById('MonFilterBidang').value;
    const cari = document.getElementById('MonFilterCari').value.trim().toLowerCase();

    const view = _monData.filter(s => {
      // "Belum isi" mencakup petugas yang jatah liburnya masih ada (tampil abu-abu, tanpa keterangan jatah libur).
      if(status === 'BELUM_ISI' ? (s.status_hari_ini !== 'BELUM_ISI' && s.status_hari_ini !== 'BELUM_ISI_JATAH_LIBUR') : (status && s.status_hari_ini !== status)) return false;
      if(bidang && s.bidang !== bidang) return false;
      if(cari && String(s.nama || '').toLowerCase().indexOf(cari) === -1) return false;
      return true;
    });

    const totalStaf = _monData.filter(s => s.status === 'Aktif').length;
    const sudah = _monData.filter(s => s.status_hari_ini === 'SUDAH_ISI').length;
    // Belum Isi Hari Ini: semua petugas yang belum ada LHI hari ini (permintaan KA IPSRS 12-12-2026).
    // B2 (08-12-2026) tetap: belum isi yang jatah libur 2 hari per minggunya belum habis tidak menurunkan kepatuhan.
    const belum = _monData.filter(s => s.status_hari_ini === 'BELUM_ISI' || s.status_hari_ini === 'BELUM_ISI_JATAH_LIBUR').length;
    const wajibHariIni = sudah + _monData.filter(s => s.status_hari_ini === 'BELUM_ISI').length;
    const persen = wajibHariIni > 0 ? Math.round((sudah / wajibHariIni) * 100) : 100;

    const grid = document.getElementById('monSummaryGrid');
    grid.innerHTML = `
      <div class="stat-card">
        <div class="s-icon s-icon-biru">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
        </div>
        <div class="s-value">${totalStaf}</div>
        <div class="s-label">Total Staf Aktif</div>
      </div>
      <div class="stat-card">
        <div class="s-icon s-icon-hijau">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"></path></svg>
        </div>
        <div class="s-value">${sudah}</div>
        <div class="s-label">Sudah Isi Hari Ini</div>
      </div>
      <div class="stat-card">
        <div class="s-icon s-icon-merah">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4M12 16h.01"></path></svg>
        </div>
        <div class="s-value">${belum}</div>
        <div class="s-label">Belum Isi Hari Ini</div>
      </div>
      <div class="stat-card">
        <div class="s-icon s-icon-biru">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"></path><path d="m19 9-5 5-4-4-3 3"></path></svg>
        </div>
        <div class="s-value">${persen}%</div>
        <div class="s-label">Tingkat Kepatuhan</div>
      </div>
    `;

    const container = document.getElementById('monStaffGrid');
    container.innerHTML = '';
    if(_monData.length === 0){
      container.innerHTML = '<div class="smallnote">Master staf belum tersedia.</div>';
      setMsg('monMsg', '');
      return;
    }
    if(view.length === 0){
      container.innerHTML = '<div class="smallnote">Tidak ada staf yang cocok dengan filter ini.</div>';
      setMsg('monMsg', '');
      return;
    }

    view.forEach(s => {
      const card = document.createElement('div');
      card.className = 'staff-monitor-card';
      const dotClass = s.status_hari_ini === 'SUDAH_ISI' ? 'sudah' : (s.status_hari_ini === 'BELUM_ISI' ? 'belum' : 'libur');
      const statusLabel = s.status_hari_ini === 'SUDAH_ISI' ? 'Sudah Isi'
        : (s.status_hari_ini === 'BELUM_ISI' ? 'Belum Isi'
        // Masih dalam jatah libur 2 hari per minggu: tetap tertulis Belum Isi tetapi abu-abu dan tidak dihitung
        // tidak patuh. Teks "jatah libur" tidak ditampilkan (permintaan KA IPSRS 10-12-2026).
        : s.status_hari_ini === 'BELUM_ISI_JATAH_LIBUR' ? 'Belum Isi'
        : (s.status_hari_ini === 'BELUM_TERJADI' ? 'Belum Terjadi' : 'Tidak Wajib'));
      const bidang = s.bidang || '-';
      const sdmBadge = s.status !== 'Aktif'
        ? `<span class="pill muted smc-sdm">${escapeHtml(s.status)}</span>` : '';
      card.innerHTML = `
        <div class="smc-top">
          <div>
            <div class="smc-name">${escapeHtml(s.nama)}${sdmBadge}</div>
            <div class="smc-jabatan">${escapeHtml(s.jabatan || s.role_label)}</div>
          </div>
          <span class="pill ${s.status_hari_ini==='SUDAH_ISI'?'success':(s.status_hari_ini==='BELUM_ISI'?'warning':'muted')}">
            <span class="status-dot ${dotClass}"></span>${statusLabel}
          </span>
        </div>
        <div class="smc-meta">${escapeHtml(s.role_label)} &middot; ${escapeHtml(bidang)}</div>
        <div class="smc-stats">
          <div class="smc-stat"><div class="v">${s.laporan_hari_ini}</div><div class="l">Hari Ini</div></div>
          <div class="smc-stat"><div class="v">${s.sudah_isi_hari_bulan_ini}</div><div class="l">Hari Isi</div></div>
          <div class="smc-stat"><div class="v">${s.belum_isi_hari_bulan_ini}</div><div class="l">Belum Isi</div></div>
          <div class="smc-stat"><div class="v">${s.total_transaksi_bulan_ini}</div><div class="l">Total LHI</div></div>
        </div>
      `;
      card.onclick = () => openStaffDetailModal(s);
      container.appendChild(card);
    });

    setMsg('monMsg', 'Menampilkan ' + view.length + ' dari ' + _monData.length + ' staf' +
      (_monSummary.hari_wajib_terhitung ? ' · ' + _monSummary.hari_wajib_terhitung + ' hari wajib terhitung bulan ini' : ''));
  }

  // ============================================================
  // DETAIL STAF (kalender bulanan + daftar laporan)
  // ============================================================
  async function openStaffDetailModal(staff){
    document.getElementById('staffDetailName').innerText = staff.nama;
    document.getElementById('staffDetailMeta').innerText =
      (staff.jabatan || staff.role_label) + ' \u00b7 ' + (staff.bidang || '-') + ' \u00b7 staff_id: ' + staff.staff_id;
    document.getElementById('staffDetailCalendar').innerHTML = '<div class="smallnote">Memuat kalender...</div>';
    document.getElementById('staffDetailReports').innerHTML = '';
    document.getElementById('staffDetailModalBg').classList.add('show');

    try{
      const bulan = document.getElementById('MonBulan').value;
      const json = await authRun('apiGetStaffDailyStatus', staff.staff_id, bulan);
      if(!json || !json.ok){
        document.getElementById('staffDetailCalendar').innerHTML = '<div class="smallnote">' + escapeHtml((json&&json.msg)||'Gagal memuat detail.') + '</div>';
        return;
      }
      renderStaffCalendar(json.kalender || []);
      renderStaffDetailReports(json.laporan || []);
    }catch(err){
      document.getElementById('staffDetailCalendar').innerHTML = '<div class="smallnote">Error: ' + escapeHtml(err && err.message ? err.message : err) + '</div>';
    }
  }
  function closeStaffDetailModal(){
    document.getElementById('staffDetailModalBg').classList.remove('show');
  }

  function renderStaffCalendar(kalender){
    const cal = document.getElementById('staffDetailCalendar');
    cal.innerHTML = '';
    kalender.forEach(d => {
      const day = document.createElement('div');
      const cls = d.status === 'SUDAH_ISI' ? 'sudah' : (d.status === 'BELUM_ISI' ? 'belum' : (d.status === 'BELUM_TERJADI' ? 'depan' : 'libur'));
      day.className = 'cal-day ' + cls;
      const namaStatus = d.status === 'SUDAH_ISI' ? 'Sudah isi' : (d.status === 'BELUM_TERJADI' ? 'Belum terjadi' : (d.status === 'BELUM_ISI' || d.status === 'BELUM_ISI_JATAH_LIBUR' ? 'Belum isi' : 'Tidak wajib'));
      day.title = formatTanggalDisplay(d.tanggal) + ', ' + namaStatus + (d.jumlah ? ' (' + d.jumlah + ' laporan)' : '');
      day.innerHTML = '<span class="n">' + parseInt(d.tanggal.split('-')[2], 10) + '</span>';
      cal.appendChild(day);
    });
  }

  function renderStaffDetailReports(laporan){
    const wrap = document.getElementById('staffDetailReports');
    if(laporan.length === 0){
      wrap.innerHTML = emptyStateHtml('Belum ada laporan pada bulan ini.');
      return;
    }
    wrap.innerHTML = '';
    laporan.forEach(row => {
      const card = document.createElement('div');
      card.className = 'rcard ' + (
        row.Status === 'Selesai'
          ? 'rc-status-selesai'
          : (row.Status === 'Belum' ? 'rc-status-belum' : 'rc-status-proses')
      );
      card.innerHTML = `
        <div class="rc-top">
          <div class="rc-title">${escapeHtml(row.Ruang)} &middot; ${escapeHtml(formatTanggalDisplay(row.Tanggal))} ${escapeHtml(row.Pukul||'')}</div>
          <span class="pill ${row.Status==='Selesai'?'success':'warning'}">${escapeHtml(row.Status)}</span>
        </div>
        <div class="rc-line">${escapeHtml(row.MasalahKegiatan)}</div>
      `;
      card.onclick = () => { closeStaffDetailModal(); openEditModalForReport(row); };
      wrap.appendChild(card);
    });
  }


  // Saringan Seksi/Tim Monitoring Harian diisi modul ini sendiri (cek ulang 10-12-2026; dulu diisi modul Form Input).
  function isiSaringanSeksi_(){
    const sel = document.getElementById('MonFilterBidang');
    if(!sel) return;
    const pilihan = sel.value;
    const pertama = sel.options[0] && !sel.options[0].value ? sel.options[0] : null;
    sel.innerHTML = '';
    if(pertama) sel.appendChild(pertama);
    BIDANG_LIST.forEach(v => sel.appendChild(new Option(v, v)));
    if(Array.from(sel.options).some(o => o.value === pilihan)) sel.value = pilihan;
  }
  IPSRS.hooks.on('masterdata:berubah', isiSaringanSeksi_, 'monitoring');
  // Janji halaman siap dibuat pemuat sesudah semua script dijalankan, jadi ditunggu sebentar (paling lama 10 detik).
  (function tungguHalaman(n){
    const siap = window.__ipsrsPageReady && window.__ipsrsPageReady.laporan;
    if(siap){ siap.then(isiSaringanSeksi_).catch(() => {}); return; }
    if(n < 100) setTimeout(() => tungguHalaman(n + 1), 100);
  })(0);
})();
