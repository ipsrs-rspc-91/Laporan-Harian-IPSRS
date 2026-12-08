/*
 * Inti: inisialisasi setelah login dan pemeriksaan status saat aplikasi dibuka. WAJIB dimuat paling akhir.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // INIT
  // ============================================================
  async function afterAuthReady(){
    // Temuan S11 (09-12-2026): langkah di bawah mengisi elemen di halaman Laporan, Dashboard, dan Online
    // yang dimuat belakangan. Tunggu halaman-halaman itu siap, agar login di sinyal lambat atau
    // login otomatis Ingat Saya tidak gagal. Halaman yang gagal dimuat tidak menahan login.
    if(window.__ipsrsPageReady) await Promise.allSettled(Object.values(window.__ipsrsPageReady));
    applyIdentityToUI();
    buildMonthOptions();
    populateStaticSelects();
    // Inisialisasi login HARUS ringan. Data tambahan dimuat di background/lazy
    // supaya user tidak tertahan di splash screen dan tidak ada navigasi tertunda.
    if(CURRENT_SESSION && CURRENT_SESSION.role === 'KA_IPSRS'){
      // Kategori baku dikunci; tidak ada opsi tambah kategori.
      appendAddNewOption('AreaKerja', '+ Tambah Area Kerja Baru');
    }
    refreshItemOptions();
    setStatusValue('');

    // Data kustom tidak boleh berebut koneksi dengan proses login/halaman pertama.
    // Mulai sedikit setelah UI aktif; data bawaan tetap langsung tersedia.
    startIpsrsHeartbeat_();
    // Master AREA/ITEM langsung disinkronkan dari Supabase.
    // Tidak ada lagi jeda 1,2 detik atau edit manual static-data.js untuk perubahan master.
    _customDataReady = loadMasterDataFromSupabase().then(() => {
      if(CURRENT_SESSION && CURRENT_SESSION.role === 'KA_IPSRS'){
        // Kategori baku dikunci; tidak ada opsi tambah kategori.
        appendAddNewOption('AreaKerja', '+ Tambah Area Kerja Baru');
      }
      refreshItemOptions();
    }).catch(() => {});
  }

  // Layar Form Blok Aplikasi (blokir global, Reset): frontend/modules/lhi-disiplin/form-blok.js

  async function checkAuthAndInit(){
    clearSession();
    const screen=document.getElementById('loginScreen');
    const loading=document.getElementById('authLoading');
    if(screen) screen.classList.add('hidden');
    if(loading) loading.classList.remove('hidden');
    try{
      const base=String(window.IPSRS_SUPABASE_URL||'').replace(/\/$/,'');
      const key=String(window.IPSRS_SUPABASE_PUBLISHABLE_KEY||'');
      if(!base||!key) throw new Error('Konfigurasi server tidak tersedia.');
      const response=await fetch(base+'/functions/v1/lhi-block-status',{method:'GET',headers:{'apikey':key},cache:'no-store'});
      const status=await response.json().catch(()=>null);
      if(!response.ok||!status||status.ok!==true){
        renderLhiGlobalBlockScreen_((status&&status.message)||'Status blokir belum dapat diverifikasi. Login ditahan sementara.');
        return;
      }
      if(status.blocked){renderLhiGlobalBlockScreen_(status.message,status);return;}
      showLoginScreen();
    }catch(_error){
      renderLhiGlobalBlockScreen_('Status blokir aplikasi belum dapat diverifikasi. Login ditahan sementara. Silakan hubungi KA IPSRS.');
    }
  }


  // Jika browser kehilangan koneksi, reset state drill-down agar setelah
  // koneksi/session pulih aplikasi kembali ke daftar normal.
  window.addEventListener('offline', function(){
    resetLaporanUnfinishedState();
  });

  loadRememberedCredentials();
  checkAuthAndInit();
