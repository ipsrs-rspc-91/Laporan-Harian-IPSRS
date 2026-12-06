/*
 * Inti aplikasi: sesi, ingat saya, helper umum (escapeHtml, setMsg, modal sukses), pembungkus API Supabase (gsRun, authRun).
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
// Frontend migration of JS_Core.html — behavior preserved; transport changed to HTTP API.
// ============================================================
  // SESSION (token disimpan di sessionStorage HANYA untuk menjaga
  // login antar aksi di tab yang sama -- data tetap 100% di server)
  // ============================================================
  // MODE MAINTENANCE SEMENTARA: seluruh akses login dinonaktifkan.
  // Ubah ke false setelah maintenance selesai.
  const IPSRS_MAINTENANCE_MODE = false;
  const IPSRS_MAINTENANCE_TEST_ROLE = 'KA_IPSRS';
  const SESSION_KEY = 'ipsrs_session_v1';
  // "Ingat saya": preferensi + username disimpan di localStorage.
  // Password disimpan hanya melalui Password Manager browser/perangkat.
  // Supabase session TIDAK dipersistenkan oleh fitur "Ingat Saya".
  // Pengguna tetap harus menekan tombol MASUK setelah halaman login tampil.
  const REMEMBER_KEY = 'ipsrs_remember_v2';
  const REMEMBER_LEGACY_KEY = 'ipsrs_remember_v1';
  const BIDANG_LIST = ['ME', 'Sipil', 'Workshop', 'Elektromedik', 'Kesling', 'Shift'];
  // CATATAN (P1 §3.6): SHIFT_LIST dihapus. Konsep "Shift" sudah dihapus total
  // dari backend (lihat komentar "TAHAP 2: Tidak ada lagi shiftFilter" di
  // Reports.js/Api_Core.js/Api_Staff.js) -- filter Shift di UI tidak pernah
  // mempengaruhi hasil query, murni dekorasi kosong yang membingungkan
  // pengguna. PETUGAS_SHIFT di bawah ini tetap ada karena itu nama ROLE, bukan
  // konsep shift kerja yang sudah dihapus.
  const ROLE_LABELS_CLIENT = {
    KA_IPSRS: 'KA IPSRS',
    ADMINISTRASI: 'Administrasi IPSRS',
    KASIE: 'Kasie',
    STAF: 'Staf',
    PETUGAS_SHIFT: 'Petugas Shift'
  };
  function isTrialSessionAllowed_(session){ return !!session && !!session.staff_id; }
  function showTrialMaintenance_(msgEl){ if(msgEl){} }
  let CURRENT_SESSION = null;
  let IPSRS_HEARTBEAT_TIMER = null;
  let IPSRS_ONLINE_REFRESH_TIMER = null;
  // Petugas Online: simpan snapshot terakhir agar refresh berkala tidak merender ulang
  // DOM bila data yang terlihat belum berubah. Ini mencegah flicker dan mengurangi kerja browser.
  let IPSRS_ONLINE_LAST_SNAPSHOT = '';
  let IPSRS_ONLINE_REQUEST_ACTIVE = false;
  let ADMIN_STAFF_LIST = [];
  let adminSelectedStaffId = '';
  let _adminStaffListLoaded = false;
  let _adminStaffListLoading = null;
  let rawData = [];
  // Drill-down Dashboard -> Laporan. Hanya sebagai sinyal navigasi sementara;
  // tidak mengubah hak akses/Edit yang sudah ada.
  window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = false;
  // Target tab khusus drill-down Dashboard -> Belum Selesai.
  // Nilai normal tetap "saya"; hanya drill-down ini yang diarahkan ke Daftar Laporan.
  window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = '';
  // Drill-down dari kartu "Belum" pada Daftar Laporan.
  window.__IPSRS_DAFTAR_UNFINISHED_DRILLDOWN = false;
  // Drill-down dari kartu "Belum" saat berada di Laporan Saya.
  // Tetap terbatas pada staff_id user yang sedang login.
  window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN = false;
  // Penanda navigasi internal agar drill-down Dashboard tidak di-reset
  // sebelum loader sempat menerapkan filter "Belum Selesai".
  window.__IPSRS_LAPORAN_INTERNAL_NAV = false;
  let statusChartInstance = null;
  let _historyLoadedForReportId = null;
  // Nilai placeholder untuk option "+ Tambah ... Baru" di dalam <select>
  // Kategori/Area Kerja/Item (lihat bagian "KATEGORI / AREA / ITEM" di bawah).
  // HARUS SAMA PERSIS dengan ADD_NEW_MARKER di Config.gs (backend).
  const ADD_NEW_VALUE = '__ADD_NEW__';
  // Item kustom yang dibuat lewat "+ Tambah Item Baru", dikelompokkan per
  // Area Kerja -- bentuknya sama seperti ITEMS_BY_AREA (StaticData.html).
  // Dimuat sekali per sesi login lewat loadItemKustomAll().
  let CUSTOM_ITEMS_BY_AREA = {};
  // MASTER DATA RUNTIME: Supabase adalah sumber kebenaran utama.
  // Supabase master_data adalah satu-satunya sumber aktif. Jangan tampilkan snapshot
  // static saat startup; jika API gagal, pilihan tetap kosong sampai data live berhasil dimuat.
  let MASTER_AREA = [];
  let MASTER_ITEMS_BY_AREA = {};
  let MASTER_KATEGORI = [];
  let MASTER_DATA_LOADED = false;

  function getSession(){
    try{ const raw = sessionStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) : null; }
    catch(e){ return null; }
  }
  function setSession(s){
    CURRENT_SESSION = s;
    try{ sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); }catch(e){}
  }
  function clearSession(){
    CURRENT_SESSION = null;
    try{ sessionStorage.removeItem(SESSION_KEY); }catch(e){}
  }

  // ============================================================
  // ============================================================
  // "INGAT SAYA" -- username + password via Password Manager browser
  // ============================================================
  function isRememberMeEnabled_(){
    try{
      const raw=localStorage.getItem(REMEMBER_KEY) || localStorage.getItem(REMEMBER_LEGACY_KEY);
      if(!raw) return false;
      const payload=JSON.parse(raw);
      // Kompatibilitas: username lama dianggap Remember Me aktif.
      return payload && payload.enabled !== false;
    }catch(e){ return false; }
  }
  function saveRememberedCredentials(username){
    try{
      localStorage.setItem(REMEMBER_KEY, JSON.stringify({
        u:btoa(unescape(encodeURIComponent(String(username||'')))),
        enabled:true
      }));
    }catch(e){}
  }
  function clearRememberedCredentials(){
    try{
      localStorage.removeItem(REMEMBER_KEY);
      localStorage.removeItem(REMEMBER_LEGACY_KEY);
    }catch(e){}
    // Hapus juga password tersimpan lokal yang dienkripsi oleh modul login.
    try{
      if(typeof window.clearRememberedPassword_==='function') window.clearRememberedPassword_();
    }catch(e){}
  }
  function loadRememberedCredentials(){
    try{
      let raw=localStorage.getItem(REMEMBER_KEY);
      if(!raw){
        raw=localStorage.getItem(REMEMBER_LEGACY_KEY);
        if(raw) localStorage.setItem(REMEMBER_KEY,raw);
      }
      if(!raw) return;
      const payload=JSON.parse(raw);
      const username=decodeURIComponent(escape(atob(payload.u||'')));
      const uEl=document.getElementById('loginUsername');
      const rEl=document.getElementById('loginRemember');
      if(uEl) uEl.value=username;
      if(rEl) rEl.checked=(payload.enabled!==false);
    }catch(e){ clearRememberedCredentials(); }
  }

  function escapeHtml(str){
    return (str===undefined||str===null?'':String(str))
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  // Empty state seragam -- dipakai di semua tabel/kartu yang datanya kosong,
  // supaya tampilannya konsisten di seluruh halaman (bukan teks polos beda-beda).
  function emptyStateHtml(text){
    return '<div class="empty-state">'
      + '<svg class="es-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"></path></svg>'
      + '<div class="es-text">' + text + '</div>'
      + '</div>';
  }

  function setMsg(id, text, isErr){
    const el = document.getElementById(id);
    if(!el) return;
    el.innerText = text || '';
    el.className = text ? (isErr ? 'msg-err' : 'msg-ok') : '';
  }

  // Modal konfirmasi "Data telah disimpan" -- dipakai supaya klik tombol
  // Simpan Laporan selalu memberi reaksi yang jelas (bukan cuma teks kecil
  // di bawah tombol yang gampang tak disadari, terutama di HP).
  // Menyimpan konteks aksi yang memunculkan modal. State EDIT akan di-reset
  // setelah update berhasil, jadi closeSaveSuccessModal() tidak boleh menebak
  // status EDIT dari _reportFormMode/_editingReportId.
  let _saveSuccessWasEdit = false;

  function openSaveSuccessModal(msg){
    const sub = document.getElementById('saveSuccessModalSub');
    if(sub) sub.innerText = msg || 'Laporan berhasil disimpan.';
    document.getElementById('saveSuccessModalBg').classList.add('show');
  }
  function closeSaveSuccessModal(){
    const bg = document.getElementById('saveSuccessModalBg');
    if(bg) bg.classList.remove('show');
    document.body.classList.remove('modal-open');

    // Jika modal muncul setelah EDIT, kembali ke Daftar Laporan agar
    // pengguna dapat langsung memeriksa data hasil perubahan di daftar.
    // Untuk CREATE tetap kembali ke Form Input baru seperti sebelumnya.
    const wasEdit = _saveSuccessWasEdit === true;
    _saveSuccessWasEdit = false;

    if(wasEdit){
      startCreateReportForm(true);

      // Tandai tujuan internal sebelum goPage('laporan'). Dengan begitu
      // resetLaporanSubTabCache() langsung membuka Daftar Laporan dan hanya
      // menjalankan satu loader, tanpa sempat memuat Laporan Saya terlebih dulu.
      window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = 'daftar';
      goPage('laporan');
      return;
    }

    // CREATE: setelah penyimpanan berhasil, siapkan form baru dan kembali
    // ke bagian atas Form Input.
    startCreateReportForm(true);
    // Pastikan draft tetap bersih setelah reset kedua pada tombol OK.
    // Ini juga menahan observer halaman agar tidak memulihkan data laporan sebelumnya.
    try{
      if(window.__IPSRS_LHI_DRAFT_V1 && typeof window.__IPSRS_LHI_DRAFT_V1.clear === 'function'){
        window.__IPSRS_LHI_DRAFT_V1.clear();
      }
    }catch(draftClearError){
      console.warn('[LHI_DRAFT] Gagal memastikan draft bersih setelah konfirmasi OK:',draftClearError);
    }
    goPage('input');

    // Final reset AFTER navigation activates the input page. The page activation
    // observer and mobile focus/blur sequence must never leave the previous report
    // visible in the next CREATE form.
    window.setTimeout(function(){
      try{
        startCreateReportForm(true);
        resetInputFieldsAfterCreate();
        if(window.__IPSRS_LHI_DRAFT_V1 && typeof window.__IPSRS_LHI_DRAFT_V1.clear === 'function'){
          window.__IPSRS_LHI_DRAFT_V1.clear();
        }
      }catch(resetError){
        console.error('[LHI_CREATE_RESET] Final reset after OK failed:',resetError);
      }
    },80);

    const focusFormTop = function(){
      const page = document.getElementById('page-input');
      if(!page) return false;

      const content = page.closest('.content') || document.querySelector('.content');
      const header = page.querySelector('.page-header');
      const formCard = header ? header.nextElementSibling : page.querySelector('.card');

      try{
        if(content && formCard){
          const contentRect = content.getBoundingClientRect();
          const cardRect = formCard.getBoundingClientRect();
          const targetTop = Math.max(
            0,
            content.scrollTop + (cardRect.top - contentRect.top) - 8
          );
          content.scrollTo({top:targetTop, behavior:'auto'});
        }else if(formCard){
          formCard.scrollIntoView({behavior:'auto', block:'start'});
        }
      }catch(e){
        try{ if(formCard) formCard.scrollIntoView({behavior:'auto', block:'start'}); }catch(ignore){}
      }

      try{ if(document.activeElement) document.activeElement.blur(); }catch(e){}
      return true;
    };
    // Satu kali positioning setelah layout form selesai dirender.
    // Sebelumnya ada dua scroll terjadwal (120ms dan 350ms) yang
    // menyebabkan form terlihat bergoyang/kedip dua kali di perangkat mobile.
    setTimeout(focusFormTop, 180);
  }

  // ============================================================
  // SUPABASE API WRAPPER
  // ============================================================
  function getSupabaseClient_(){
    if(!window.IPSRS_SUPABASE_CLIENT){
      if(!window.supabase || !window.IPSRS_SUPABASE_URL || !window.IPSRS_SUPABASE_PUBLISHABLE_KEY){
        throw new Error('Supabase client belum siap.');
      }
      window.IPSRS_SUPABASE_CLIENT = window.supabase.createClient(
        window.IPSRS_SUPABASE_URL,
        window.IPSRS_SUPABASE_PUBLISHABLE_KEY,
        {
          auth:{
            // Jangan kaitkan Remember Me dengan persisted Supabase session.
            // Remember Me hanya mengatur kredensial pada Password Manager browser.
            persistSession:false,
            autoRefreshToken:true,
            detectSessionInUrl:false
          }
        }
      );
    }
    return window.IPSRS_SUPABASE_CLIENT;
  }

  function resetSupabaseClient_(){
    window.IPSRS_SUPABASE_CLIENT=null;
    window.__IPSRS_AUTH_STATE_SUBSCRIPTION=null;
  }

  // Sinkronkan token Supabase yang di-refresh otomatis ke session aplikasi.
  // Sebelumnya gsRun() membaca token lama dari sessionStorage terus-menerus,
  // sehingga setelah access token berganti, API mulai menerima HTTP 401.
  function syncSupabaseSessionToApp_(session){
    if(!session || !session.access_token) return;
    const current=getSession();
    if(!current) return;
    const next=Object.assign({},current,{
      token:session.access_token,
      refresh_token:session.refresh_token || current.refresh_token
    });
    CURRENT_SESSION=next;
    try{ sessionStorage.setItem(SESSION_KEY,JSON.stringify(next)); }catch(e){}
  }

  function bindSupabaseAuthState_(){
    const client=window.IPSRS_SUPABASE_CLIENT;
    if(!client || window.__IPSRS_AUTH_STATE_SUBSCRIPTION) return;
    const sub=client.auth.onAuthStateChange((event,session)=>{
      if(session && (event==='SIGNED_IN' || event==='TOKEN_REFRESHED' || event==='INITIAL_SESSION')){
        // Callback harus ringan; jangan melakukan request Supabase lain di sini.
        syncSupabaseSessionToApp_(session);
      }
    });
    window.__IPSRS_AUTH_STATE_SUBSCRIPTION=sub && sub.data ? sub.data.subscription : null;
  }

  function jwtExpMs_(token){
    try{
      const p=String(token||'').split('.')[1];
      if(!p) return 0;
      const s=atob(p.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-(p.length%4))%4));
      const j=JSON.parse(s);
      return Number(j.exp||0)*1000;
    }catch(_e){ return 0; }
  }

  async function getFreshSupabaseAccessToken_(){
    const current=getSession();
    const token=current && current.token ? current.token : '';
    const exp=jwtExpMs_(token);

    // Jalur normal dibuat murah: jangan memanggil getSession() untuk setiap
    // request. Access token Supabase biasanya berlaku cukup lama.
    // Refresh hanya jika token kosong atau akan kedaluwarsa <= 60 detik.
    if(token && exp && (exp-Date.now())>60000){
      return token;
    }

    const client=getSupabaseClient_();
    bindSupabaseAuthState_();

    const {data,error}=await client.auth.getSession();
    if(error) throw error;
    if(data && data.session && data.session.access_token){
      syncSupabaseSessionToApp_(data.session);
      return data.session.access_token;
    }

    // Recovery untuk lifecycle PWA/tab jika session client belum termuat.
    if(current && current.token && current.refresh_token){
      const r=await client.auth.setSession({
        access_token:current.token,
        refresh_token:current.refresh_token
      });
      if(r.error || !r.data || !r.data.session) throw (r.error || new Error('Sesi Supabase tidak dapat dipulihkan.'));
      syncSupabaseSessionToApp_(r.data.session);
      return r.data.session.access_token;
    }

    throw new Error('Sesi Supabase tidak ditemukan.');
  }

  function getApiUrl(){ return window.IPSRS_SUPABASE_API_URL || ''; }
  // Login username -> Supabase Auth email.
  // Beberapa akun lama memakai username/email-localpart yang berbeda dari
  // staff_id, sementara petugas biasanya memasukkan nama singkat (mis. "Rusdi").
  // Mapping ini menjaga akun/password lama tetap berlaku tanpa mereset password.
  const IPSRS_AUTH_LOGIN_ALIASES = Object.freeze({
    'herry':'herry',
    'herry hidayat':'herry',
    'kaipsrs':'herry',
    'rohim':'rohim',
    'abdul rohim':'rohim',
    'staf-workshop-01':'rohim',
    'agung':'agung',
    'agung prayitno':'agung',
    'kasie-elektromedik':'agung',
    'heri':'heri',
    'heri septiawan':'heri',
    'staf-workshop-02':'heri',
    'kabul':'kabul',
    'kabul wardoyo':'kabul',
    'shift-02':'kabul',
    'mardiyono':'mardiyono',
    'staf-pendamping-01':'mardiyono',
    'raihan':'raihan',
    'muhammad raihan rasyid':'raihan',
    'staf-kesling-01':'raihan',
    'sobur':'sobur',
    'muhammad sobur':'sobur',
    'staf-sipil-02':'sobur',
    'lamid':'lamid',
    'pantiarso':'lamid',
    'kasie-me':'lamid',
    'kartolo':'kartolo',
    'rahmat kartolo':'kartolo',
    'shift-01':'kartolo',
    'riko':'riko',
    'riko ferdyan':'riko',
    'adm01':'riko',
    'kasie_kesling':'kasie_kesling',
    'rusdi':'kasie_kesling',
    'kasie-kesling':'kasie_kesling',
    'samsuri':'samsuri',
    'shift-04':'samsuri',
    'selo':'selo',
    'selo setiyawan':'selo',
    'shift-08':'selo',
    'setu':'setu',
    'shift-03':'setu',
    'sule':'sule',
    'sulaiman':'sule',
    'staf-me-01':'sule',
    'sunandar':'sunandar',
    'shift-05':'sunandar',
    'surono':'surono',
    'shift-06':'surono',
    'yadi':'yadi',
    'suryadih':'yadi',
    'staf-sipil-01':'yadi',
    'suro':'suro',
    'suryanto':'suro',
    'staf-workshop-03':'suro',
    'teguh':'teguh',
    'teguh iman wahyudi':'teguh',
    'staf-elektromedik-01':'teguh',
    'wawan':'wawan',
    'wawan marwan':'wawan',
    'shift-07':'wawan',
    'yosep':'yosep',
    'yosep kurniawan galang narpathie':'yosep',
    'staf-pendamping-02':'yosep'
  });

  function staffAuthEmail_(staffId){
    const raw=String(staffId||'').trim().toLowerCase();
    const authUser=IPSRS_AUTH_LOGIN_ALIASES[raw] || raw;
    return authUser.replace(/[^a-z0-9._-]/g,'-') + (window.IPSRS_SUPABASE_EMAIL_DOMAIN || '@auth.ipsrs.local');
  }

  async function gsRun(fnName,...args){
    let token=await getFreshSupabaseAccessToken_();

    const payload={};
    switch(fnName){
      case 'apiLogout':
      case 'apiWhoAmI':
      case 'apiRecordLogin':
      case 'apiHeartbeat':
      case 'apiGetOnlineUsers':
      case 'apiListStaff':
      case 'apiGetMasterData':
      case 'apiGetKategoriKustom':
      case 'apiGetAreaKerjaKustom':
      case 'apiGetAccessControl':
      case 'apiGetLhiGraceStatus':
      case 'apiStartLhiGrace':
      case 'apiGetLhiBlockHistory':
      case 'apiListEditPermissions':
      case 'apiGetSystemInfo':
      case 'apiGetBackupStatus':
        payload.token=token; break;
      case 'apiExportBackupTable':
        payload.token=token; payload.table=args[0]||''; break;
      case 'apiRecordBackupDone':
        payload.token=token; payload.counts=args[0]||{}; break;
      case 'apiChangePassword':
        payload.token=token; payload.oldPassword=args[0]||''; payload.newPassword=args[1]||''; break;
      case 'apiGetReportHistory':
        payload.token=token; payload.reportId=args[0]||''; break;
      case 'apiGetReportById':
        payload.token=token; payload.reportId=args[0]||''; break;
      case 'apiCreateReport':
        payload.token=token; payload.payload=args[0]||{}; break;
      case 'apiGetReports':
        payload.token=token; payload.bulan=args[0]||''; payload.staffIdFilter=args[1]||null; payload.bidangFilter=args[2]||null; payload.viewMode=args[3]||'daftar'; break;
      case 'apiGetOverdueReports':
        payload.token=token; payload.cutoffDate=args[0]||''; break;
      case 'apiUpdateReport':
        payload.token=token; payload.reportId=args[0]||''; payload.payload=args[1]||{}; break;
      case 'apiDeleteReport':
        payload.token=token; payload.reportId=args[0]||''; payload.reason=args[1]||''; break;
      case 'apiDashboardStats':
        payload.token=token; payload.bulan=args[0]||''; payload.staffIdFilter=args[1]||null; payload.bidangFilter=args[2]||null; break;
      case 'apiGetStaffMonitoring':
        payload.token=token; payload.bulan=args[0]||''; payload.tanggal=args[1]||''; payload.staffIdFilter=args[2]||null; break;
      case 'apiGetStaffDailyStatus':
        payload.token=token; payload.staffId=args[0]||''; payload.bulan=args[1]||''; break;
      case 'apiGetMonthlyRecap':
        payload.token=token; payload.bulan=args[0]||''; break;
      case 'apiGetAuditLog':
        payload.token=token; payload.reportId=args[0]||''; break;
      case 'apiGetStaffReports':
        payload.token=token; payload.staffId=args[0]||''; payload.bulan=args[1]||''; break;
      case 'apiGetStaffPerformance':
        payload.token=token; payload.staffId=args[0]||''; payload.bulan=args[1]||''; break;
      case 'apiTambahKategori':
        payload.token=token; payload.nama=args[0]||''; payload.staticList=Array.isArray(args[1])?args[1]:[]; break;
      case 'apiTambahAreaKerja':
        payload.token=token; payload.nama=args[0]||''; payload.staticList=Array.isArray(args[1])?args[1]:[]; break;
      case 'apiGetItemKustom':
        payload.token=token; payload.area=args[0]||''; payload.nama=args[1]||''; payload.existingItemsForArea=Array.isArray(args[2])?args[2]:[]; payload.allowSimilar=args[3]===true; break;
      case 'apiTambahItem':
        payload.token=token; payload.area=args[0]||''; payload.nama=args[1]||''; payload.existingItemsForArea=Array.isArray(args[2])?args[2]:[]; payload.allowSimilar=args[3]===true; break;
      case 'apiManageMasterData':
        payload.token=token; payload.operation=args[0]||'LIST'; payload.data_type=args[1]||''; payload.id=args[2]||null; payload.name=args[3]||''; payload.parent_id=args[4]??null; payload.sort_order=args[5]??null; payload.is_active=args[6]; break;
      case 'apiListMasterItemReviews':
        payload.token=token; payload.status=args[0]||'MENUNGGU'; break;
      case 'apiReviewMasterItem':
        payload.token=token; payload.reviewId=args[0]; payload.status=args[1]||''; payload.note=args[2]||''; payload.correctedName=args[3]||''; break;
      case 'apiSetAccessSetting':
        payload.token=token; payload.key=args[0]||''; payload.value=args[1]||''; break;
      case 'apiSetEditPermission':
        payload.token=token; payload.grantedToStaffId=args[0]||''; payload.targetStaffId=args[1]||''; payload.isActive=args[2]; break;
      case 'apiAdminResetPassword':
        payload.token=token; payload.staffId=args[0]||''; payload.newPassword=args[1]||''; break;
      case 'apiAdminUnblockLhi':
        payload.token=token; payload.staffId=args[0]||''; break;
      case 'apiGetLhiNotifications':
        payload.token=token; break;
      case 'apiMarkLhiNotificationRead':
        payload.token=token; payload.notificationId=args[0]; break;
      default: throw new Error('Action API tidak dikenal: '+fnName);
    }

    const request_=async(t)=>{
      return fetch(window.IPSRS_SUPABASE_API_URL,{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':window.IPSRS_SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+t},
        body:JSON.stringify({action:fnName,data:payload})
      });
    };

    let response=await request_(token);

    // Jika gateway masih menolak token lama karena refresh baru saja terjadi,
    // ambil session terbaru sekali lalu ulangi request. verify_jwt tetap aktif.
    if(response.status===401){
      const client=getSupabaseClient_();
      const refreshed=await client.auth.refreshSession();
      if(!refreshed.error && refreshed.data && refreshed.data.session){
        syncSupabaseSessionToApp_(refreshed.data.session);
        token=refreshed.data.session.access_token;
        response=await request_(token);
      }
    }

    const text=await response.text();
    let json;
    try{ json=JSON.parse(text); }catch(e){ throw new Error('Respons Supabase bukan JSON yang valid. HTTP '+response.status); }
    if(!response.ok && (!json || json.ok!==false)) throw new Error('HTTP '+response.status);
    return json;
  }

  // Expose transport for the post-login warning module.
  window.gsRun = gsRun;

  function resetLaporanUnfinishedState(){
    // Kembali ke keadaan normal: semua laporan, tanpa filter drill-down.
    clearDashboardCategoryTarget_();
    window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = false;
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = '';
    window.__IPSRS_DAFTAR_UNFINISHED_DRILLDOWN = false;
    window.__IPSRS_SAYA_UNFINISHED_DRILLDOWN = false;
    const statusEl = document.getElementById('FilterStatus');
    if(statusEl) statusEl.value = '';
  }

  // Mode Pemulihan KA IPSRS: frontend/modules/lhi-disiplin/form-blok.js (showLhiRecoveryMode_)


  // Titik perluasan resmi (core/hooks.js). Modul lain memperluas lewat
  // IPSRS.hooks.extend(...), bukan dengan menimpa fungsi global ini.
  function authRun(){ return IPSRS.hooks.invoke('authRun', authRun__core, this, arguments); }
  async function authRun__core(fnName, ...args){
    const s = getSession();
    if(!s){
      resetLaporanUnfinishedState();
      showLoginScreen('Sesi tidak ditemukan, silakan login kembali.');
      throw new Error('Belum login');
    }
    const json = await gsRun(fnName, ...args);
    if(json && json.ok === false && json.code === 'LHI_RECOVERY_ONLY'){
      showLhiRecoveryMode_();
      return json;
    }
    if(json && json.ok === false && /sesi tidak valid/i.test(json.msg||'')){
      clearSession();
      resetLaporanUnfinishedState();
      showLoginScreen('Sesi berakhir, silakan login kembali.');
    }
    return json;
  }

  // Expose only the existing session reader needed by the reminder module.
  window.getSession = getSession;

  // Single read-only request for the aged-report reminder; server applies existing report visibility policy.
  window.__ipsrsFetchOverdueReports = async function(cutoffDate){
    return await authRun('apiGetOverdueReports', cutoffDate);
  };
