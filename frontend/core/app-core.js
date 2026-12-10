/*
 * Inti aplikasi: sesi, ingat saya, helper umum (escapeHtml, setMsg), pembungkus API Supabase (gsRun, authRun).
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
// Frontend migration of JS_Core.html — behavior preserved; transport changed to HTTP API.
// ============================================================
  // SESSION (token disimpan di sessionStorage HANYA untuk menjaga
  // login antar aksi di tab yang sama -- data tetap 100% di server)
  // ============================================================
  const SESSION_KEY = 'ipsrs_session_v1';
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
  let CURRENT_SESSION = null;
  let IPSRS_HEARTBEAT_TIMER = null;
  let ADMIN_STAFF_LIST = [];
  let adminSelectedStaffId = '';
  let _adminStaffListLoaded = false;
  let _adminStaffListLoading = null;
  let rawData = [];
  // Penanda drill-down dan tujuan halaman Laporan (window.__IPSRS_*) milik modul Laporan sejak 10-12-2026;
  // modul lain membuka Laporan lewat window.bukaLaporan(opsi). Nilai awal tidak perlu: belum ada berarti tidak aktif.
  let statusChartInstance = null;
  // Penanda pilihan "+ Tambah ... Baru" di select AreaKerja dan Item.
  const ADD_NEW_VALUE = '__ADD_NEW__';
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


  // Audit Tahap 2 temuan S5 (08-12-2026): tanda kutip ikut diamankan, karena fungsi ini juga
  // dipakai di dalam atribut (contoh title="..." pada grafik Dashboard). Tanpa ini, teks laporan
  // berisi tanda kutip dapat menyisipkan kode ke halaman orang lain, termasuk KA IPSRS.
  // Pemanggil aman dari inti ke fungsi milik modul (cek ulang 10-12-2026, pelengkap pagar kegagalan modul).
  // Bila modul pemiliknya tidak termuat, langkah itu dilewati dan dicatat; inti aplikasi tidak ikut error.
  function panggilModul_(nama){
    const fn = window[nama];
    if(typeof fn === 'function') return fn.apply(null, Array.prototype.slice.call(arguments, 1));
    console.warn('[IPSRS_MODUL_TIDAK_TERSEDIA] '+nama+' belum tersedia; langkah ini dilewati.');
    return undefined;
  }

  // Satu pemeriksaan peran KA IPSRS untuk semua modul (cek ulang 10-12-2026; dulu ditulis ulang per modul).
  // Hanya untuk tampilan; hak akses sebenarnya tetap diperiksa server.
  function isKaIpsrs(){
    const s = getSession();
    return !!(s && s.role === 'KA_IPSRS');
  }

  function escapeHtml(str){
    return (str===undefined||str===null?'':String(str))
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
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
        payload.token=token; payload.reportId=args[0]||''; payload.payload=args[1]||{}; payload.expectedVersion=(args[2]==null?null:args[2]); break;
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
      case 'apiPerkuatKodeReset':
        payload.token=token; payload.code=args[0]||''; break;
      case 'apiTambahAreaKerja':
        payload.token=token; payload.nama=args[0]||''; payload.staticList=Array.isArray(args[1])?args[1]:[]; break;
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
      default:
        // Aksi modul baru (10-12-2026): data dikirim sebagai satu objek, authRun('apiNamaAksi', { ... }),
        // sehingga modul baru tidak perlu mengubah file inti ini. Aksi lama di atas tetap memakai urutan argumen.
        if(args.length <= 1 && (args[0] == null || (typeof args[0] === 'object' && !Array.isArray(args[0])))){
          Object.assign(payload, args[0] || {}); payload.token = token; break;
        }
        throw new Error('Action API tidak dikenal: '+fnName);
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


  // Dipindah ke modul masing-masing (08-12-2026, kode per modul):
  //   Ingat Saya dan nama login: modules/auth/auth.js
  //   Jendela "Laporan berhasil disimpan": modules/laporan-input/laporan-input.js
  //   resetLaporanUnfinishedState: modules/laporan/laporan-subtab.js
  //   Monitoring Petugas: modules/monitoring-petugas/monitoring-petugas.js
  // Mode Pemulihan KA IPSRS: frontend/modules/lhi-disiplin/form-blok.js (showLhiRecoveryMode_)


  // Temuan X3 (cek ulang 10-12-2026): resetLaporanUnfinishedState milik modul Laporan yang dimuat belakangan.
  // Inti aplikasi yang memanggilnya sebelum modul itu siap (keluar, sesi habis, koneksi putus) berhenti dengan
  // galat, sehingga layar login tidak muncul dan sesi di server tidak diakhiri. Pemanggil aman ini dipakai inti
  // aplikasi; bila modul Laporan belum dimuat, memang belum ada keadaan Laporan yang perlu direset.
  function resetLaporanStateIfLoaded_(){
    if(typeof window.resetLaporanUnfinishedState === 'function') window.resetLaporanUnfinishedState();
  }

  // Titik perluasan resmi (core/hooks.js). Modul lain memperluas lewat
  // IPSRS.hooks.extend(...), bukan dengan menimpa fungsi global ini.
  function authRun(){ return IPSRS.hooks.invoke('authRun', authRun__core, this, arguments); }
  async function authRun__core(fnName, ...args){
    const s = getSession();
    if(!s){
      resetLaporanStateIfLoaded_();
      panggilModul_('showLoginScreen', 'Sesi tidak ditemukan, silakan login kembali.');
      throw new Error('Belum login');
    }
    const json = await gsRun(fnName, ...args);
    if(json && json.ok === false && json.code === 'LHI_RECOVERY_ONLY'){
      panggilModul_('showLhiRecoveryMode_');
      return json;
    }
    if(json && json.ok === false && /sesi tidak valid/i.test(json.msg||'')){
      clearSession();
      resetLaporanStateIfLoaded_();
      panggilModul_('showLoginScreen', 'Sesi berakhir, silakan login kembali.');
    }
    return json;
  }

  // Expose only the existing session reader needed by the reminder module.
  window.getSession = getSession;

  // Pustaka Excel bersama (10-12-2026): satu pemuat untuk semua modul yang mengunduh Excel (Laporan, Jejak Audit).
  // xlsx-js-style: versi SheetJS 0.18.5 yang bisa menulis gaya sel (garis, warna, tebal, rata, lipat teks).
  // Dimuat hanya saat dibutuhkan; keasliannya diperiksa browser lewat sidik jari (SRI).
  const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js';
  const XLSX_SRI = 'sha384-OUW9euuUyxyHcAhTqbhI+Iyb8LMssXt/cpz0yXhs9UWG2/R/uaWdakx/4cfww7Vb';
  let xlsxPromise = null;
  function muatPustakaExcel(){
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (xlsxPromise) return xlsxPromise;
    xlsxPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = XLSX_URL;
      script.integrity = XLSX_SRI;
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.onload = () => window.XLSX ? resolve(window.XLSX) : reject(new Error('Library Excel tidak tersedia.'));
      script.onerror = () => { xlsxPromise = null; reject(new Error('Library Excel gagal dimuat.')); };
      document.head.appendChild(script);
    });
    return xlsxPromise;
  }
  window.muatPustakaExcel = muatPustakaExcel;

  // Single read-only request for the aged-report reminder; server applies existing report visibility policy.
  window.__ipsrsFetchOverdueReports = async function(cutoffDate){
    return await authRun('apiGetOverdueReports', cutoffDate);
  };
