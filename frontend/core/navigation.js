/*
 * Inti navigasi: identitas pengguna, menu pengguna, heartbeat, Petugas Online, goPage.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // IDENTITY / SIDEBAR / NAVIGASI
  // ============================================================
  function roleContextLabel(session){
    const roleLabel = ROLE_LABELS_CLIENT[session.role] || session.role;
    if(session.role === 'KASIE' || session.role === 'STAF') return roleLabel + ' \u00b7 ' + (session.bidang||'-');
    // (P1 §3.6) session.shift tidak pernah ada di backend (SESSIONS tanpa
    // kolom shift, lihat Config.js/Auth.js) -- untuk PETUGAS_SHIFT tampilkan
    // Bidang saja, sama seperti KASIE/STAF, alih-alih field shift yang selalu
    // kosong.
    if(session.role === 'PETUGAS_SHIFT') return roleLabel + ' \u00b7 ' + (session.bidang||'-');
    return roleLabel;
  }

  // Temuan S11 (09-12-2026): elemen panel petugas ada di halaman Laporan, Dashboard, dan Online yang
  // dimuat belakangan. Dulu bila login terjadi sebelum halaman itu siap (sinyal lambat, atau Ingat Saya
  // login otomatis saat aplikasi baru dibuka), fungsi ini error dan LOGIN GAGAL. Sekarang elemen yang
  // belum ada dilewati, lalu identitas dipasang ulang setelah halaman-halaman itu selesai dimuat.
  function applyIdentityToUI(){
    if(!CURRENT_SESSION) return;
    // Default Daftar Laporan = semua petugas. Pengguna tetap dapat memilih petugas tertentu.
    adminSelectedStaffId = '';
    if(renderIdentityToUI_()) return;
    const ready = window.__ipsrsPageReady ? Object.values(window.__ipsrsPageReady) : [];
    Promise.allSettled(ready).then(() => { if(CURRENT_SESSION) renderIdentityToUI_(); });
  }

  // Mengisi tampilan identitas; mengembalikan true bila semua elemen sudah ada.
  function renderIdentityToUI_(){
    const nama = CURRENT_SESSION.nama || CURRENT_SESSION.username;
    const meta = (CURRENT_SESSION.staff_id||'-') + ' \u2022 ' + roleContextLabel(CURRENT_SESSION);
    let lengkap = true;
    const setText = (id, value) => { const el = document.getElementById(id); if(el) el.innerText = value; else lengkap = false; };
    const show = (id) => { const el = document.getElementById(id); if(el) el.classList.remove('hidden'); else lengkap = false; };
    setText('sbIdentityNama', nama);
    setText('sbIdentityNamaMenu', nama);
    setText('sbIdentityMeta', meta);
    setText('mobileIdentityChip', CURRENT_SESSION.staff_id || nama);
    setText('inputIdentityPill', nama + ' \u00b7 ' + roleContextLabel(CURRENT_SESSION));
    document.querySelectorAll('.readonlyPetugas').forEach(el => { el.value = nama; });

    // Prinsip baru: SEMUA peran bisa melihat semua laporan & panel filter petugas.
    show('adminStaffPanel');
    show('dashStaffFilterWrap');
    show('dashStaffCard');
    setText('adminStaffActivePill', 'Menampilkan: Semua Petugas');
    show('nav-online-users');
    return lengkap;
  }

  function canEditReport(){ return IPSRS.hooks.invoke('canEditReport', canEditReport__core, this, arguments); }
  function canEditReport__core(report){
    if(!CURRENT_SESSION || !report) return false;

    // Frontend hanya menentukan apakah UI menampilkan kontrol EDIT.
    // Otorisasi final tetap di backend (apiGetReportById / apiUpdateReport).
    if(CURRENT_SESSION.role === 'KA_IPSRS') return true;

    const ownerId = String(
      report.StaffID ??
      report.staff_id ??
      report.StaffIDSnapshot ??
      report.staff_id_snapshot ??
      ''
    ).trim();

    if(ownerId && ownerId === String(CURRENT_SESSION.staff_id||'').trim()) return true;

    // ADMINISTRASI_EDIT adalah setting server-side. Jika backend mengirim
    // CanEdit=true, gunakan nilai tersebut agar UI tidak berbeda dengan server.
    if(report.CanEdit === true || report.canEdit === true) return true;

    // Delegated permission juga diputuskan server. Jangan menebak dari role.
    return false;
  }

  function toggleUserMenu(){
    const menu = document.getElementById('userMenu');
    const backdrop = document.getElementById('userMenuBackdrop');
    const show = !menu.classList.contains('show');
    menu.classList.toggle('show', show);
    backdrop.classList.toggle('show', show);
  }
  function closeUserMenu(){
    document.getElementById('userMenu').classList.remove('show');
    document.getElementById('userMenuBackdrop').classList.remove('show');
  }

  const PAGE_TITLES = { dashboard:'Dashboard', input:'Input Laporan', laporan:'Laporan', online:'Aktivitas Petugas' };

  function stopIpsrsHeartbeat_(){
    if(IPSRS_HEARTBEAT_TIMER){ clearInterval(IPSRS_HEARTBEAT_TIMER); IPSRS_HEARTBEAT_TIMER=null; }
  }

  function startIpsrsHeartbeat_(){
    stopIpsrsHeartbeat_();
    if(!CURRENT_SESSION) return;
    const beat=()=>{ if(CURRENT_SESSION) authRun('apiHeartbeat').catch(()=>{}); };
    beat();
    IPSRS_HEARTBEAT_TIMER=setInterval(beat,60000);
  }



  function ensureDeferredPageReady_(name, timeoutMs){
    const pageId='page-'+String(name||'').trim();
    const existing=document.getElementById(pageId);
    if(existing) return Promise.resolve(true);

    const readyMap=window.__ipsrsPageReady || {};
    const ready=readyMap[name];
    if(!ready || typeof ready.then!=='function'){
      return Promise.resolve(!!document.getElementById(pageId));
    }

    const timeout=Number(timeoutMs)||10000;
    let timer=null;
    const timeoutPromise=new Promise(resolve=>{
      timer=setTimeout(()=>resolve(false),timeout);
    });

    return Promise.race([
      Promise.resolve(ready).then(()=>!!document.getElementById(pageId)).catch(err=>{
        console.error('[IPSRS_PAGE_MOUNT]',name,err);
        return false;
      }),
      timeoutPromise
    ]).then(ok=>{
      if(timer) clearTimeout(timer);
      return ok;
    });
  }

  function showDeferredPageError_(name){
    const label=String(name||'').toLowerCase()==='laporan'?'Laporan':(String(name||'').toLowerCase()==='online'?'Petugas Online':'halaman');
    try{
      if(label==='Laporan' && typeof window.__ipsrsLaporanLoadingError==='function'){
        window.__ipsrsLaporanLoadingError('saya','Halaman Laporan belum siap. Silakan coba lagi.');
        return;
      }
    }catch(_e){}
    console.error('[IPSRS_PAGE_MOUNT] timeout:',name);
  }

  function goPage(){ return IPSRS.hooks.invoke('goPage', goPage__core, this, arguments); }
  function goPage__core(name, preserveInputMode){
    // Deferred pages harus siap sebelum navigasi dijalankan.
    // Ini mencegah race condition: user dapat menekan menu Laporan/Dashboard
    // sebelum fragment HTML selesai di-mount. Tanpa guard ini, getElementById()
    // bernilai null dan seluruh area aplikasi dapat terlihat kosong.
    const deferredNames=new Set(['dashboard','laporan','online']);
    if(deferredNames.has(String(name||'')) && !document.getElementById('page-'+name)){
      const waitName=String(name);
      if(waitName==='laporan' && typeof window.__ipsrsShowLaporanLoading==='function'){
        try{ window.__ipsrsShowLaporanLoading('saya'); }catch(_e){}
      }
      return ensureDeferredPageReady_(waitName,10000).then(function(ready){
        if(!ready){
          if(waitName==='laporan' && typeof window.__ipsrsClearLaporanLoading==='function'){
            try{ window.__ipsrsClearLaporanLoading(); }catch(_e){}
          }
          showDeferredPageError_(waitName);
          return false;
        }
        if(waitName==='laporan' && typeof window.__ipsrsClearLaporanLoading==='function'){
          try{ window.__ipsrsClearLaporanLoading(); }catch(_e){}
        }
        return goPage(waitName,preserveInputMode);
      });
    }

    // Simpan status halaman SEBELUM class active dihapus.
    // Jika dicek setelah navigasi, page-laporan sudah tidak active sehingga
    // invalidasi state Laporan tidak pernah berjalan.
    const wasLaporanActive = document.getElementById('page-laporan')?.classList.contains('active') === true;

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + name).classList.add('active');
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === name));
    closeUserMenu();

    // Klik menu Form Input biasa selalu membuka mode CREATE baru.
    // Edit memanggil goPage('input', true) agar data laporan tetap terisi.
    if(name === 'input' && !preserveInputMode){
      startCreateReportForm(true);

      // Kategori memakai select tersembunyi + trigger teks terpisah.
      // Setiap kembali ke Form Input dalam mode CREATE, reset nilai internal
      // DAN label picker yang terlihat. Ini mencakup navigasi dari menu lain,
      // bukan hanya reset setelah laporan berhasil disimpan.
      const kategori = document.getElementById('Kategori');
      if(kategori) kategori.value = '';
      const kategoriText = document.getElementById('KategoriModalTriggerText');
      if(kategoriText) kategoriText.textContent = 'Pilih kategori…';
      const kategoriTrigger = document.getElementById('KategoriModalTrigger');
      if(kategoriTrigger) kategoriTrigger.setAttribute('aria-expanded','false');

      const area = document.getElementById('AreaKerja');
      if(area) area.value = '';
      const areaPicker = document.getElementById('areaKerjaPicker');
      const areaPickerValue = areaPicker ? areaPicker.querySelector('.area-picker-value') : null;
      if(areaPickerValue) areaPickerValue.textContent = 'Pilih area kerja…';

      // Pastikan opsi Item ikut di-reset setelah Area Kerja dikosongkan.
      if(typeof refreshItemOptions === 'function') refreshItemOptions();
      if(typeof window.__ipsrsSyncKategoriModalTrigger === 'function') window.__ipsrsSyncKategoriModalTrigger();
      if(typeof syncAreaKerjaPicker_ === 'function') syncAreaKerjaPicker_();

      // Setiap membuka Form Input dari menu utama selalu kembali ke
      // BAGIAN AWAL/HEADER FORM, bukan posisi scroll terakhir.
      const resetInputScrollTop = function(){
        const content = document.querySelector('.content');
        if(!content) return;
        try{ content.scrollTo({top:0, behavior:'auto'}); }
        catch(_e){ content.scrollTop = 0; }
      };

      resetInputScrollTop();
      setTimeout(resetInputScrollTop, 80);
      setTimeout(resetInputScrollTop, 250);
    }
    if(name !== 'dashboard'){
      // Batalkan secara logis request Dashboard yang masih berjalan agar
      // response lama tidak menulis kembali ke DOM setelah pindah halaman.
      window.__ipsrsDashboardLoadSeq = (window.__ipsrsDashboardLoadSeq || 0) + 1;
    }

    // Laporan adalah SPA/soft-navigation dan panel "Laporan Saya" serta
    // "Daftar Laporan" sengaja memakai DOM yang sama. Karena rawData juga
    // merupakan state bersama, cache "sudah pernah dimuat" tidak boleh
    // dipertahankan setelah meninggalkan halaman Laporan: jika tidak,
    // Dashboard/fitur lain dapat meninggalkan rawData lama (mis. 309) dan
    // saat kembali ke Laporan Saya loader tidak berjalan lagi.
    //
    // Invalidasi dilakukan HANYA saat benar-benar meninggalkan halaman Laporan.
    // Saat berpindah antar-subtab di dalam Laporan, cache tetap dipakai.
    const leavingLaporan = name !== 'laporan' && wasLaporanActive;
    if(leavingLaporan){
      _laporanSubTabLoaded.monitoring = false;
      _laporanSubTabLoaded.rekap = false;
      _laporanSubTabLoaded.daftar = false;
      _laporanSubTabLoaded.saya = false;
      // Request lama tidak boleh membuat sub-tab tetap dianggap "sedang loading".
      // Saat kembali ke Laporan, request baru wajib boleh dimulai.
      _laporanSubTabLoading.monitoring = false;
      _laporanSubTabLoading.rekap = false;
      _laporanSubTabLoading.daftar = false;
      _laporanSubTabLoading.saya = false;
      _laporanNeedsRefresh = true;

      // Invalidasi response Laporan yang masih berjalan agar tidak boleh
      // menulis rawData setelah user sudah berada di halaman lain.
      window.__IPSRS_LAPORAN_REQUEST_SEQ =
        (Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || 0) + 1;
      rawData = [];
      // laporan-fast-v2 memiliki cache response tersendiri. Hapus juga agar
      // tidak ada hasil mode Daftar yang dapat terbawa ke Laporan Saya.
      if(typeof window.__invalidateLaporanFastCache === 'function'){
        window.__invalidateLaporanFastCache();
      }
    }
    if(name === 'dashboard'){
      // Setiap kembali ke Dashboard, filter petugas Dashboard selalu kembali
      // ke "Semua Petugas". Bulan Dashboard tetap dipertahankan.
      const dashStaff = document.getElementById('DashStaff');
      if(dashStaff) dashStaff.value = '';

      // Filter dari seluruh halaman Laporan juga dibersihkan saat user pindah
      // ke Dashboard. Tidak menyentuh pilihan periode (bulan/tanggal).
      resetLaporanFilterControls_();

      // Muat daftar petugas secara lazy saat Dashboard pertama kali dibuka.
      // Tidak menambah beban login; request hanya dijalankan sekali per sesi.
      loadAdminStaffListIfNeeded();
      // Dashboard tetap boleh mulai memuat KPI tanpa menunggu dropdown selesai.
      // Keduanya berjalan paralel agar perpindahan halaman tetap cepat.
      resetLaporanUnfinishedState();
      const statusFilter = document.getElementById('FilterStatus');
      if(statusFilter && statusFilter.value === '__BELUM_SELESAI__') statusFilter.value = '';
      loadDashboard();
    }
    if(name === 'laporan'){
      // Setiap masuk ke menu Laporan dari menu utama harus membuka Laporan Saya.
      // Jangan membaca .sub-tab.active lama: pada SPA, DOM/state tab sebelumnya
      // tetap hidup dan dapat membawa mode Daftar (309) ke Laporan Saya.
      // Drill-down Dashboard adalah satu-satunya pengecualian yang sengaja
      // membuka Daftar Laporan.
      // Siklus data baru dibuat setiap kali masuk dari menu utama.
      // Ini memutus seluruh state bersama rawData dari kunjungan sebelumnya.
      resetLaporanSubTabCache();
      _laporanPageInitialized = true;

      // Setiap kembali ke menu Laporan, reset card + FilterBulan ke bulan berjalan.
      // Fragment Laporan tetap terpasang pada SPA, jadi inisialisasi fragment
      // saja tidak cukup untuk menangani kunjungan berikutnya.
      buildMonthOptions();
    }
    // Halaman Monitoring Petugas dimuat oleh modulnya sendiri lewat IPSRS.hooks.extend('goPage')
    // (modules/monitoring-petugas/monitoring-petugas.js, dipindah 08-12-2026).
  }
