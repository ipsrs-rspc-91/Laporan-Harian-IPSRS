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
    panggilModul_('populateStaticSelects');
    // Inisialisasi login HARUS ringan. Data tambahan dimuat di background/lazy
    // supaya user tidak tertahan di splash screen dan tidak ada navigasi tertunda.
    if(CURRENT_SESSION && CURRENT_SESSION.role === 'KA_IPSRS'){
      // Kategori baku dikunci; tidak ada opsi tambah kategori.
      panggilModul_('appendAddNewOption', 'AreaKerja', '+ Tambah Area Kerja Baru');
    }
    panggilModul_('refreshItemOptions');
    panggilModul_('setStatusValue', '');

    // Data kustom tidak boleh berebut koneksi dengan proses login/halaman pertama.
    // Mulai sedikit setelah UI aktif; data bawaan tetap langsung tersedia.
    startIpsrsHeartbeat_();
    // Master AREA/ITEM langsung disinkronkan dari Supabase.
    // Data master hanya dari database; tidak ada salinan data di kode tampilan.
    // Temuan R19 (cek ulang 10-12-2026): gagal memuat Kategori, Area Kerja, dan Item dulu hanya dicatat di konsol.
    // Sekarang dicoba ulang 2 kali (setelah 5 dan 15 detik); bila tetap gagal, petugas diberi tahu di Form Input.
    loadMasterDataWithRetry_().then(() => {
      if(CURRENT_SESSION && CURRENT_SESSION.role === 'KA_IPSRS'){
        // Kategori baku dikunci; tidak ada opsi tambah kategori.
        panggilModul_('appendAddNewOption', 'AreaKerja', '+ Tambah Area Kerja Baru');
      }
      panggilModul_('refreshItemOptions');
    }).catch(() => {});
  }

  const MASTER_DATA_GAGAL_MSG_ = 'Daftar Kategori, Area Kerja, dan Item gagal dimuat dari server. Periksa koneksi, lalu muat ulang halaman.';
  async function loadMasterDataWithRetry_(jeda=[0, 5000, 15000]){
    for(let i=0;i<jeda.length;i++){
      if(jeda[i]) await new Promise(r=>setTimeout(r, jeda[i]));
      let ok=false;
      try{ ok = await panggilModul_('loadMasterDataFromSupabase'); }catch(_e){ ok=false; }
      if(ok){
        const el=document.getElementById('msgInput');
        if(el && el.innerText===MASTER_DATA_GAGAL_MSG_) setMsg('msgInput','');
        return true;
      }
    }
    setMsg('msgInput', MASTER_DATA_GAGAL_MSG_, true);
    return false;
  }
  window.loadMasterDataWithRetry_ = loadMasterDataWithRetry_;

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
        panggilModul_('renderLhiGlobalBlockScreen_', (status&&status.message)||'Status blokir belum dapat diverifikasi. Login ditahan sementara.');
        return;
      }
      if(status.blocked){panggilModul_('renderLhiGlobalBlockScreen_', status.message,status);return;}
      // Audit ulang 12-12-2026: "Periksa Kembali" di layar blokir sesudah blokir dibuka dulu menampilkan layar kosong,
      // karena isi layar login sudah diganti layar blokir. Form login dipulihkan lebih dulu.
      if(screen && !screen.querySelector('#ipsrsLoginForm') && panggilModul_('restoreLhiLoginMarkup_', screen)){
        panggilModul_('loadRememberedCredentials');
      }
      panggilModul_('showLoginScreen');
    }catch(_error){
      panggilModul_('renderLhiGlobalBlockScreen_', 'Status blokir aplikasi belum dapat diverifikasi. Login ditahan sementara. Silakan hubungi KA IPSRS.');
    }
  }


  // Jika browser kehilangan koneksi, reset state drill-down agar setelah
  // koneksi/session pulih aplikasi kembali ke daftar normal.
  window.addEventListener('offline', function(){
    resetLaporanStateIfLoaded_();
  });

  panggilModul_('loadRememberedCredentials');
  checkAuthAndInit();
