/*
 * Modul LAPORAN: pemuat data (satu-satunya), filter, ringkasan, tabel dan kartu laporan, pilihan bulan.
 * 09-12-2026: pemuat cepat dari laporan-fast-v2.js (yang dulu mengambil alih pemuat di sini lewat kait
 * tanpa memanggilnya) dipindah ke sini, dan laporan-fast-v2.js dihapus. Penanda muat tetap memakai
 * kait dari laporan-loading-state.js.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  window.buildLaporanCardMonthOptions_ = buildLaporanCardMonthOptions_;
  window.selectLaporanCardMonth = selectLaporanCardMonth;
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.getActiveLaporanMode_ = getActiveLaporanMode_;
  window.loadReportsBySelectedMonth = loadReportsBySelectedMonth;
  window.applyFilters = applyFilters;
  window.renderReportTable = renderReportTable;
  window.forceReloadLaporan = function(){ return loadReportsBySelectedMonth(true); };
  window.__ipsrsClearLaporanApiCache = clearReportCache;
  // ============================================================
  // LAPORAN (tabel + kartu mobile + filter + admin staff picker)
  // ============================================================
  function getActiveLaporanMode_(){
    // Sumber kebenaran mode laporan adalah state navigasi internal.
    // Jangan bergantung pada DOM .active karena Laporan Saya dan Daftar
    // memakai panel DOM yang sama dan SPA dapat mempertahankan state lama.
    if(_laporanMode === 'daftar' || _laporanMode === 'saya') return _laporanMode;
    const active = document.querySelector('.sub-tab.active');
    return active && active.dataset && active.dataset.subtab === 'daftar' ? 'daftar' : 'saya';
  }

  // ---- Pengambilan data: satu permintaan server per tab, simpanan sementara 3 detik untuk klik
  // berulang, dan permintaan yang sedang berjalan tidak digandakan. Filter tetap di tampilan.
  const inflight = new Map();
  const responseCache = new Map();
  const RESPONSE_CACHE_TTL = 3000;

  function requestKey(month, staff, viewMode){
    return String(month||'') + '|' + String(staff||'') + '|' + String(viewMode||'daftar');
  }

  function requestReports(month, staff, viewMode, forceRefresh){
    const key = requestKey(month, staff, viewMode);
    // Muat paksa hanya dari tombol "Muat Ulang"; navigasi biasa memakai simpanan sementara.
    if(forceRefresh) responseCache.delete(key);
    const cached = responseCache.get(key);
    if(!forceRefresh && cached && (Date.now() - cached.at) < RESPONSE_CACHE_TTL) return Promise.resolve(cached.value);
    if(inflight.has(key)) return inflight.get(key);
    const p = authRun('apiGetReports', month||'', staff||'', '', viewMode||'daftar')
      .then(function(value){ responseCache.set(key, {at:Date.now(), value:value}); return value; })
      .finally(function(){ inflight.delete(key); });
    inflight.set(key, p);
    return p;
  }

  // Dipanggil setelah simpan, edit, hapus, atau pindah menu agar tidak ada data lama yang tampil.
  function clearReportCache(fnName, args){
    if(!fnName){ responseCache.clear(); return; }
    if(fnName !== 'apiGetReports') return;
    if(!Array.isArray(args) || args.length < 2){ responseCache.clear(); return; }
    responseCache.delete(requestKey(args[0], args[1], args[3] || 'daftar'));
  }

  function clearSayaStaffFilter_(){
    // Pilihan petugas milik panel petugas (modul hak-akses); dikosongkan lewat fungsinya.
    if(typeof window.kosongkanPilihanPetugas === 'function') window.kosongkanPilihanPetugas();
    else{ const sel = document.getElementById('adminStaffSelect'); if(sel) sel.value = ''; }
  }

  function loadReportsBySelectedMonth(){ return IPSRS.hooks.invoke('loadReportsBySelectedMonth', loadReportsBySelectedMonth__core, this, arguments); }
  async function loadReportsBySelectedMonth__core(forceRefresh){
    const m = getActiveLaporanMode_();
    const requestSeq = (Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || 0) + 1;
    window.__IPSRS_LAPORAN_REQUEST_SEQ = requestSeq;
    const bulanEl = document.getElementById('FilterBulan');
    const bulan = bulanEl ? String(bulanEl.value || '') : '';

    // Kosongkan data bersama begitu mode berubah, agar data Daftar tidak sempat tampil sebagai Laporan Saya.
    rawData = [];
    if(m === 'saya') clearSayaStaffFilter_();

    const dashboardDrilldown = window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN === true;
    const daftarUnfinishedDrilldown = window.__IPSRS_DAFTAR_UNFINISHED_DRILLDOWN === true;
    const sayaUnfinishedDrilldown = window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN === true;

    // Laporan Saya: milik akun yang login, kecuali drill-down Dashboard yang perlu data sama dengan KPI-nya.
    // Daftar: petugas yang dipilih, atau semua petugas untuk drill-down Belum Selesai. Hak akses tetap di server.
    let staff = '';
    if(m === 'saya'){
      if(!dashboardDrilldown && CURRENT_SESSION) staff = String(CURRENT_SESSION.staff_id || '').trim();
    }else{
      staff = dashboardDrilldown ? '' : String(adminSelectedStaffId || '').trim();
    }

    setMsg('msgReport', 'Memuat data...');
    try{
      const json = await requestReports(bulan, staff, m === 'saya' ? 'saya' : 'daftar', forceRefresh === true);
      // Jawaban lama atau dari mode yang sudah tidak aktif tidak boleh menyentuh data dan tabel.
      if(requestSeq !== Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || getActiveLaporanMode_() !== m) return false;

      if(!json || !json.ok){
        rawData = [];
        renderReportTable([]);
        setMsg('msgReport', (json && json.msg) || 'Gagal memuat data.', true);
        return false;
      }

      rawData = Array.isArray(json.data) ? json.data : [];
      if(dashboardDrilldown || daftarUnfinishedDrilldown || sayaUnfinishedDrilldown){
        const statusEl = document.getElementById('FilterStatus');
        if(statusEl) statusEl.value = '__BELUM_SELESAI__';
      }
      // Drill-down Dashboard Spare Part Baru / Unit Baru: penanda kategori diterapkan setelah data dimuat.
      const dashboardCategoryTarget = getDashboardCategoryTarget_();
      if(dashboardCategoryTarget){
        const kategoriEl = document.getElementById('FilterKategori');
        if(kategoriEl) kategoriEl.value = dashboardCategoryTarget === 'unit' ? '__DASH_UNIT_BARU__' : '__DASH_SPARE_PART__';
      }
      // applyFilters menghitung hasil filter sekaligus menulis "Data tampil: X dari Y".
      applyFilters();
      // Penanda drill-down hanya berlaku untuk satu navigasi.
      if(dashboardCategoryTarget) clearDashboardCategoryTarget_();
      if(dashboardDrilldown) window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = false;
      if(daftarUnfinishedDrilldown) window.__IPSRS_DAFTAR_UNFINISHED_DRILLDOWN = false;
      if(sayaUnfinishedDrilldown) window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN = false;
      return true;
    }catch(err){
      if(requestSeq !== Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || getActiveLaporanMode_() !== m) return false;
      setMsg('msgReport', 'Error: ' + (err && err.message ? err.message : err), true);
      console.error('[LAPORAN]', err);
      return false;
    }
  }

  function applyFilters(){ return IPSRS.hooks.invoke('applyFilters', applyFilters__core, this, arguments); }
  function applyFilters__core(){
    const status = document.getElementById('FilterStatus').value;
    const isDashboardUnfinishedFilter = status === '__BELUM_SELESAI__';
    const kategori = document.getElementById('FilterKategori').value;
    const isDashboardSparePartFilter = kategori === '__DASH_SPARE_PART__';
    const isDashboardUnitFilter = kategori === '__DASH_UNIT_BARU__';
    const area = document.getElementById('FilterArea').value;
    const bidang = document.getElementById('FilterBidang').value;
    // Pilihan petugas (admin) hanya berlaku di Daftar Laporan, tidak di Laporan Saya.
    const staffFilter = getActiveLaporanMode_() === 'saya' ? '' : adminSelectedStaffId;
    const cari = document.getElementById('FilterCari').value.trim().toLowerCase();

    const viewData = rawData.filter(r => {
      if(isDashboardUnfinishedFilter){
        if(r.Status === 'Selesai') return false;
      }else if(status && r.Status !== status) return false;
      if(isDashboardSparePartFilter){
        const spareKind=String(r.SparePartMaterialStatus||r.spare_part_material_status||'').trim().toUpperCase();
        const legacyKind=String(r.SparePartUnitKind||r.spare_part_unit_kind||'').trim().toUpperCase();
        const legacyStatus=String(r.SparePartUnitStatus||r.spare_part_unit_status||'').trim().toUpperCase();
        if(!((spareKind==='BARU') || (legacyKind==='SPARE PART / MATERIAL'&&legacyStatus==='BARU'))) return false;
      }else if(isDashboardUnitFilter){
        const unitStatus=String(r.UnitStatus||r.unit_status||'').trim().toUpperCase();
        const legacyKind=String(r.SparePartUnitKind||r.spare_part_unit_kind||'').trim().toUpperCase();
        const legacyStatus=String(r.SparePartUnitStatus||r.spare_part_unit_status||'').trim().toUpperCase();
        if(!((unitStatus==='BARU') || (legacyKind==='UNIT'&&legacyStatus==='BARU'))) return false;
      }else if(kategori && r.Kategori !== kategori) return false;
      if(area && r.AreaKerja !== area) return false;
      if(bidang && r.Bidang !== bidang) return false;
      if(staffFilter && r.StaffID !== staffFilter) return false;
      if(cari){
        // Pencarian hanya pada kolom isi laporan yang ditentukan.
        // ID internal, tanggal, nama petugas, dan metadata tidak ikut dicari.
        const hay = [
          r.Ruang,
          r.MasalahKegiatan,
          r.Tindakan,
          r.Keterangan,
          r.Item
        ]
          .map(v => String(v ?? '').toLowerCase())
          .join(' ');
        if(!hay.includes(cari)) return false;
      }
      return true;
    });

    renderReportTable(viewData);
    renderLaporanSummary(viewData, document.getElementById('FilterBulan') ? document.getElementById('FilterBulan').value : '');
    setMsg('msgReport', 'Data tampil: ' + viewData.length + ' dari ' + rawData.length);
  }

  function openDaftarUnfinishedReports(){
    // Saat kartu "Belum" diklik dari Laporan Saya, tetap di Laporan Saya
    // dan tetap memakai data staff_id user yang sedang login.
    const panel = document.getElementById('subtab-daftar');
    const sayaAktif = panel && !panel.classList.contains('hidden') && _laporanMode === 'saya';
    const statusEl = document.getElementById('FilterStatus');

    if(sayaAktif){
      if(statusEl) statusEl.value = '__BELUM_SELESAI__';
      window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN = true;
      if(Array.isArray(rawData) && rawData.length){
        if(typeof applyFilters === 'function') applyFilters();
        window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN = false;
      }else if(typeof loadReportsBySelectedMonth === 'function'){
        loadReportsBySelectedMonth();
      }
      return;
    }

    // Saat kartu "Belum" diklik dari Daftar Laporan, tampilkan pekerjaan
    // yang belum selesai dalam scope data yang diizinkan backend.
    if(statusEl) statusEl.value = '__BELUM_SELESAI__';
    const daftarAktif = panel && !panel.classList.contains('hidden');
    if(daftarAktif && Array.isArray(rawData) && rawData.length){
      if(typeof applyFilters === 'function') applyFilters();
      return;
    }

    window.__IPSRS_DAFTAR_UNFINISHED_DRILLDOWN = true;
    if(typeof goLaporanSubTab === 'function') goLaporanSubTab('daftar');
  }

  function bindDaftarUnfinishedDrilldown(){
    const valueEl = document.getElementById('lapBelum');
    if(!valueEl) return;
    const card = valueEl.closest('.stat-card');
    if(!card || card.dataset.ipsrsUnfinishedBound === '1') return;
    card.dataset.ipsrsUnfinishedBound = '1';
    card.style.cursor = 'pointer';
    card.title = 'Lihat pekerjaan yang belum selesai';
    card.addEventListener('click', function(event){
      event.preventDefault();
      openDaftarUnfinishedReports();
    });
  }

  function renderLaporanSummary(rows, bulan){
    const total = rows.length;
    const selesai = rows.filter(r => r.Status === 'Selesai').length;
    const belum = rows.filter(r => r.Status !== 'Selesai').length;
    const el = id => document.getElementById(id);
    if(el('lapTotal')) el('lapTotal').innerText = total;
    if(el('lapSelesai')) el('lapSelesai').innerText = selesai;
    if(el('lapBelum')) el('lapBelum').innerText = belum;
    if(el('lapBulanPicker') && bulan){
      el('lapBulanPicker').value = String(bulan);
      renderLaporanCardMonthDisplay_(String(bulan));
    }
    // Fallback: pastikan card tetap menampilkan bulan berjalan/terpilih
    // walaupun fragment Laporan selesai dimuat setelah inisialisasi awal.
    if(!bulan && el('lapBulanPicker')){
      renderLaporanCardMonthDisplay_(el('lapBulanPicker').value);
    }
    bindDaftarUnfinishedDrilldown();
  }

  function syncReportHorizontalScrollbar_(){
    const wrap=document.getElementById('reportTableWrap');
    const bar=document.getElementById('reportHorizontalScroll');
    const inner=document.getElementById('reportHorizontalScrollInner');
    if(!wrap||!bar||!inner) return;

    // Pasang listener sekali, sebelum pengecekan overflow, supaya perubahan
    // ukuran layar atau pergantian mode tampilan tetap terdeteksi.
    if(bar.dataset.bound!=='1'){
      let syncing=false;
      wrap.addEventListener('scroll',function(){
        if(syncing) return;
        syncing=true;
        bar.scrollLeft=wrap.scrollLeft;
        syncing=false;
      },{passive:true});
      bar.addEventListener('scroll',function(){
        if(syncing) return;
        syncing=true;
        wrap.scrollLeft=bar.scrollLeft;
        syncing=false;
      },{passive:true});
      window.addEventListener('resize',function(){
        syncReportHorizontalScrollbar_();
      },{passive:true});

      ['reportViewTable','reportViewCard'].forEach(function(id){
        const el=document.getElementById(id);
        if(el){
          el.addEventListener('change',function(){
            requestAnimationFrame(syncReportHorizontalScrollbar_);
          });
        }
      });
      bar.dataset.bound='1';
    }

    const needsScroll=wrap.scrollWidth > (wrap.clientWidth + 1);
    bar.classList.toggle('is-hidden',!needsScroll);
    if(!needsScroll){
      bar.scrollLeft=0;
      wrap.scrollLeft=0;
      inner.style.width='100%';
      return;
    }

    inner.style.width=Math.max(wrap.scrollWidth,wrap.clientWidth)+'px';
  }
  function renderReportTable(){ return IPSRS.hooks.invoke('renderReportTable', renderReportTable__core, this, arguments); }
  function renderReportTable__core(viewData){
    // Defense-in-depth privasi KA IPSRS:
    // backend adalah sumber kebenaran utama, tetapi renderer juga tidak
    // pernah menampilkan laporan KA IPSRS kepada petugas non-KA jika suatu
    // payload lama/cache tidak sengaja sampai ke frontend.
    const sessionRole = String(CURRENT_SESSION?.role || '').toUpperCase();
    const sessionStaff = String(CURRENT_SESSION?.staff_id || '').trim();
    const safeViewData = (Array.isArray(viewData) ? viewData : []).filter(function(row){
      if(sessionRole === 'KA_IPSRS') return true;
      const ownerRole = String(row?.Role || row?.role_snapshot || '').toUpperCase();
      const ownerId = String(row?.StaffID || row?.staff_id || '').trim();
      return ownerRole !== 'KA_IPSRS' && ownerId !== 'KAIPSRS';
    });

    // Seluruh baris hasil filter (bukan hanya yang terlihat di layar) untuk unduh Excel.
    window.__IPSRS_RENDERED_REPORT_ROWS = safeViewData.slice();

    const tbody = document.getElementById('reportTableBody');
    const cardList = document.getElementById('reportCardList');
    tbody.innerHTML = '';
    cardList.innerHTML = '';

    safeViewData.forEach(row => {
      // Normalisasi ID laporan dari backend. REPORTS menggunakan field report_id.
      const resolvedReportId = String(
        row.ID ?? row.report_id ?? row.ReportID ?? row.id ?? ''
      ).trim();

      // Simpan sebagai ID juga agar seluruh alur frontend memakai satu nama field.
      if(resolvedReportId) row.ID = resolvedReportId;

      const canEdit = row && row.CanEdit === true;
      const tr = document.createElement('tr');
      if(resolvedReportId) tr.dataset.reportId = resolvedReportId;
      const bidang = row.Bidang || '-';
      tr.innerHTML = `
        <td>${escapeHtml(formatTanggalDisplay(row.Tanggal))}</td>
        <td>${escapeHtml(row.Pukul)}</td>
        <td>${escapeHtml(row.Ruang)}</td>
        <td>${escapeHtml(row.NoLK)}</td>
        <td>${escapeHtml(row.MasalahKegiatan)}</td>
        <td>${escapeHtml(row.Tindakan)}</td>
        <td class="report-keterangan">${escapeHtml(row.Keterangan || '-')}</td>
        <td>${escapeHtml(row.Petugas)}</td>
        <td>${escapeHtml(bidang)}</td>
        <td><span class="pill ${row.Status==='Selesai'?'success':'warning'}">${escapeHtml(row.Status)}</span></td>
        <td>${escapeHtml(row.Kategori)}</td>
        <td>${escapeHtml(row.AreaKerja)}</td>
        <td>${escapeHtml(row.Item)}</td>
        <td class="report-action"${canEdit ? '' : ' hidden'}>${canEdit ? '<button class="btn" type="button">✏️ Edit</button>' : ''}</td>
      `;
      tr.className = row.Status === 'Selesai' ? 'report-row-selesai' : (row.Status === 'Belum' ? 'report-row-belum' : 'report-row-proses');

      // Baris laporan tidak membuka form. Hanya tombol Edit yang membuka mode EDIT.
      const editBtn = tr.querySelector('.report-action button');
      if(editBtn){
        editBtn.addEventListener('click', function(event){
          event.preventDefault();
          event.stopPropagation();
          openEditModalForReport(row);
        });
      }
      tbody.appendChild(tr);

      const card = document.createElement('div');
      card.className = 'rcard ' + (
        row.Status === 'Selesai'
          ? 'rc-status-selesai'
          : (row.Status === 'Belum' ? 'rc-status-belum' : 'rc-status-proses')
      );
      card.innerHTML = reportCardMarkup_(row);

      // Kartu laporan tidak membuka edit saat area kartu diklik. Keputusan KA IPSRS 16-12-2026: tampilan Card (yang
      // dipakai di HP) diberi tombol Edit seperti tampilan Tabel, hanya untuk laporan yang boleh diedit (CanEdit dari
      // server); kartu di Dashboard tidak berubah.
      if(canEdit){
        const aksi = document.createElement('div');
        aksi.className = 'rc-actions';
        aksi.innerHTML = '<button class="btn rc-edit" type="button" aria-label="Edit laporan">✏️ Edit</button>';
        aksi.querySelector('button').addEventListener('click', function(event){
          event.preventDefault();
          event.stopPropagation();
          openEditModalForReport(row);
        });
        card.appendChild(aksi);
      }
      cardList.appendChild(card);
    });

    // Setelah baris selesai dirender, ukur ulang agar scrollbar mengambang
    // mengikuti lebar tabel aktual dan tetap sinkron dengan tabel utama.
    requestAnimationFrame(syncReportHorizontalScrollbar_);
  }


  // Kartu pilihan bulan Laporan.
  const NAMA_BULAN_PENDEK_ = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  function buildLaporanCardMonthOptions_(){
    const sel = document.getElementById('lapBulanPicker');
    if(!sel) return;

    // Bulan berjalan menurut WIB (audit ulang 12-12-2026: dulu jam perangkat).
    const wib = todayLocalISO().split('-').map(Number);
    const year = wib[0];
    const currentMonth = wib[1];

    // Januari sampai Desember tahun berjalan, didahului bulan tahun-tahun sebelumnya sejak data pertama
    // (September 2026). Audit ulang 12-12-2026: dulu hanya tahun berjalan, sehingga mulai Januari 2027 bulan
    // Desember 2026 dan sebelumnya tidak bisa dipilih dari kartu ini.
    sel.innerHTML = '';
    for(let y = 2026; y <= year; y++){
      for(let month = (y === 2026 ? 9 : 1); month <= 12; month++){
        const value = y + '-' + String(month).padStart(2,'0');
        const option = document.createElement('option');
        option.value = value;
        option.innerText = NAMA_BULAN_PENDEK_[month-1] + ' ' + y;
        sel.appendChild(option);
      }
    }

    // Setiap kali menu Laporan dibuka, card selalu kembali ke bulan berjalan.
    // Pilihan bulan sebelumnya tidak dipertahankan saat berpindah menu.
    const currentValue = year + '-' + String(currentMonth).padStart(2,'0');
    const filter = document.getElementById('FilterBulan');
    if(filter) filter.value = currentValue;
    sel.value = currentValue;
    renderLaporanCardMonthDisplay_(sel.value);
  }

  function renderLaporanCardMonthDisplay_(value){
    const display = document.getElementById('lapBulanPickerDisplay');
    if(!display) return;
    const val = String(value || '').trim();
    const match = val.match(/^(\d{4})-(\d{2})$/);
    if(!match) return;
    const monthIndex = Number(match[2]) - 1;
    if(monthIndex < 0 || monthIndex > 11) return;
    const monthEl = display.querySelector('.lap-bulan-picker-month');
    const yearEl = display.querySelector('.lap-bulan-picker-year');
    if(monthEl) monthEl.innerText = NAMA_BULAN_PENDEK_[monthIndex];
    if(yearEl) yearEl.innerText = match[1];
  }

  function selectLaporanCardMonth(value){
    const val = String(value || '').trim();
    if(!/^\d{4}-\d{2}$/.test(val)) return;
    renderLaporanCardMonthDisplay_(val);

    const filter = document.getElementById('FilterBulan');
    if(filter) filter.value = val;

    // Kartu bulan dan FilterBulan memakai sumber nilai yang sama.
    // Muat ulang daftar sesuai bulan yang dipilih tanpa mengubah filter lain.
    if(typeof window.loadReportsBySelectedMonth === 'function'){
      window.loadReportsBySelectedMonth(false);
    }
  }

  // Saringan Daftar Laporan diisi modul ini sendiri dari data master (cek ulang 10-12-2026; dulu diisi modul
  // Form Input). Pilihan bawaan halaman (Semua ..., SPARE PART / MATERIAL BARU, UNIT BARU) selalu dipertahankan,
  // sehingga "Semua area" tidak hilang dan kartu Dashboard Spare Part Baru / Unit Baru tetap bisa menyaring.
  function isiSaringan_(id, nilai, gagal){
    const sel = document.getElementById(id);
    if(!sel) return;
    const pilihan = sel.value;
    const bawaan = Array.from(sel.options).filter(o => !o.value || o.value.indexOf('__') === 0);
    sel.innerHTML = '';
    if(gagal){ sel.appendChild(new Option('Data master belum tersedia', '')); return; }
    bawaan.forEach(o => sel.appendChild(o));
    nilai.forEach(v => sel.appendChild(new Option(v, v)));
    if(Array.from(sel.options).some(o => o.value === pilihan)) sel.value = pilihan;
  }
  function isiSaringanMasterData_(info){
    const gagal = !!(info && info.gagal);
    isiSaringan_('FilterKategori', Array.isArray(MASTER_KATEGORI) ? MASTER_KATEGORI : [], gagal);
    isiSaringan_('FilterArea', Array.isArray(MASTER_AREA) ? MASTER_AREA : [], gagal);
    isiSaringan_('FilterBidang', BIDANG_LIST, false);
  }
  IPSRS.hooks.on('masterdata:berubah', isiSaringanMasterData_, 'laporan');
  // Halaman Laporan dipasang belakangan; saringannya diisi lagi begitu halaman siap.
  // Janji halaman siap dibuat pemuat sesudah semua script dijalankan, jadi ditunggu sebentar (paling lama 10 detik).
  (function tungguHalaman(n){
    const siap = window.__ipsrsPageReady && window.__ipsrsPageReady.laporan;
    if(siap){ siap.then(() => isiSaringanMasterData_()).catch(() => {}); return; }
    if(n < 100) setTimeout(() => tungguHalaman(n + 1), 100);
  })(0);
})();
