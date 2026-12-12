/*
 * Modul AUTH: layar login, performLogin, doLogin, doLogout, ganti password.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.showLoginScreen = showLoginScreen;
  window.isRememberMeEnabled_ = isRememberMeEnabled_;
  window.loadRememberedCredentials = loadRememberedCredentials;
  window.performLogin = performLogin;
  window.doLogin = doLogin;
  window.doLogout = doLogout;
  window.openPwModal = openPwModal;
  window.closePwModal = closePwModal;
  window.doChangePassword = doChangePassword;
  // ============================================================
  // LOGIN / LOGOUT / PASSWORD
  // ============================================================
  function showLoginScreen(msg){
    // Saat logout, sesi habis, atau koneksi tidak tersedia, jangan bawa
    // filter drill-down "Belum Selesai" ke sesi/layar berikutnya.
    resetLaporanStateIfLoaded_();
    const authLoading = document.getElementById('authLoading');
    if(authLoading) authLoading.classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('appShell').classList.add('hidden');
    if(msg) document.getElementById('loginMsg').innerText = msg;
  }
  function hideLoginScreen(){
    const authLoading = document.getElementById('authLoading');
    if(authLoading) authLoading.classList.add('hidden');
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
  }

  async function performLogin(){
    const ok = await IPSRS.hooks.invoke('performLogin', performLogin__core, this, arguments);
    // Modul yang perlu bereaksi setelah login (pengingat laporan, notifikasi LHI)
    // mendengarkan peristiwa ini. Sesi pemulihan KA IPSRS tidak memicu reaksi tersebut.
    if(ok && !window.__IPSRS_LHI_RECOVERY_MODE) IPSRS.hooks.emit('login:success', {});
    return ok;
  }
  async function performLogin__core(username,password,remember,msgEl,autoMode){
    if(!username || !password){
      if(msgEl) msgEl.innerText='Username dan password wajib diisi.';
      return false;
    }
    if(msgEl) msgEl.innerText=autoMode?'Masuk otomatis...':'Memeriksa...';
    // Jangan menyimpan username sebelum autentikasi berhasil.
    // Jika Remember Me tidak aktif, hapus preferensi aplikasi sekarang.
    if(!remember) clearRememberedCredentials();
    resetSupabaseClient_();

    const client=getSupabaseClient_();
    try{
      // Login lewat server (09-12-2026): nama login dicari di database oleh fungsi ipsrs-login,
      // bukan lagi dari daftar di kode tampilan. Pesan gagal dari server sudah seragam.
      const loginRes=await fetch(window.IPSRS_LOGIN_URL,{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':window.IPSRS_SUPABASE_PUBLISHABLE_KEY},
        body:JSON.stringify({username,password})
      });
      const loginJson=await loginRes.json().catch(()=>null);
      if(!loginRes.ok || !loginJson || !loginJson.ok){
        const loginErr=new Error((loginJson&&loginJson.msg)||'Login gagal. Silakan coba lagi.');
        loginErr.__ipsrsLoginMessage=true;
        throw loginErr;
      }
      const setRes=await client.auth.setSession({access_token:loginJson.access_token,refresh_token:loginJson.refresh_token});
      if(setRes.error) throw setRes.error;
      const session=setRes.data.session;
      if(!session) throw new Error('Sesi Supabase tidak terbentuk.');
      const who=await fetch(window.IPSRS_SUPABASE_API_URL,{
        method:'POST',
        headers:{'Content-Type':'application/json','apikey':window.IPSRS_SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+session.access_token},
        body:JSON.stringify({action:'apiWhoAmI',data:{token:session.access_token}})
      });
      const whoJson=await who.json().catch(()=>null);
      if(!who.ok || !whoJson || !whoJson.ok) throw new Error((whoJson&&whoJson.msg)||'Akun belum terhubung ke data petugas.');
      // Mode reset hanya membuka layar login; autentikasi tetap wajib dan hanya KA IPSRS yang diterima.
      let resetAuthMode=false;
      try{resetAuthMode=sessionStorage.getItem('IPSRS_LHI_RESET_AUTH_MODE')==='KA_ONLY';}catch(_e){}
      if(resetAuthMode && String(whoJson.role||'')!=='KA_IPSRS'){
        await client.auth.signOut().catch(()=>{});
        if(msgEl)msgEl.innerText='Reset hanya mengizinkan akun KA IPSRS. Akun ini tidak memiliki kewenangan tersebut.';
        return false;
      }
      if(resetAuthMode){try{sessionStorage.removeItem('IPSRS_LHI_RESET_AUTH_MODE');}catch(_e){}}
      setSession(Object.assign({},whoJson,{token:session.access_token,refresh_token:session.refresh_token}));
      // Simpan preferensi Remember Me hanya setelah password benar dan identitas
      // berhasil diverifikasi. Kredensial disimpan oleh modul login sebagai ciphertext
      // lokal dan, bila didukung browser, juga oleh Password Manager.
      if(remember) saveRememberedCredentials(username);
      if(remember && typeof window.storeBrowserCredential_==='function'){
        await window.storeBrowserCredential_(username,password,true);
      }
      // Catat login di background. WhoAmI sudah memvalidasi sesi/identitas;
      // pencatatan audit tidak boleh menahan pengguna masuk ke aplikasi.
      // Kegagalan audit tidak mengubah hasil login yang sudah berhasil.
      Promise.resolve().then(()=>authRun('apiRecordLogin')).catch(()=>{});

      if(msgEl) msgEl.innerText='';
      // Password dipertahankan di field login hanya bila Ingat Saya aktif (lihat doLogout).
      applyIdentityToUI();
      if(whoJson.lhi_recovery_mode){
        hideLoginScreen();
        showLhiRecoveryMode_();
        return true;
      }
      await afterAuthReady();
      hideLoginScreen();
      goPage('input');
      return true;
    }catch(err){
      // FAIL-CLOSED: Supabase Auth membuat sesi sebelum pemeriksaan kebijakan
      // backend. Jika apiWhoAmI menolak (mis. blokir global LHI), sesi Auth
      // wajib langsung dicabut agar tidak tertinggal sebagai sesi aktif.
      try{ await client.auth.signOut(); }catch(_signOutError){}
      clearSession();
      try{ resetSupabaseClient_(); }catch(_resetError){}
      const rawMsg=String(err&&err.message?err.message:err);
      if(msgEl){
        msgEl.innerText=(err&&err.__ipsrsLoginMessage)
          ? rawMsg
          : /MODE FORM BLOK APLIKASI AKTIF|tidak dapat login|blokir aplikasi/i.test(rawMsg)
          ? 'FORM BLOK APLIKASI AKTIF. Login sementara ditutup oleh KA IPSRS.'
          : (/Hak akses aplikasi Anda diblokir/i.test(rawMsg)
              ? rawMsg
              : (/invalid login credentials/i.test(rawMsg)
                  ? 'Username atau password salah.'
                  : 'Error: '+rawMsg));
      }
      return false;
    }
  }

  // HARD GUARD LOGIN: submit form tidak cukup untuk memulai autentikasi.
  // Password Manager/browser dapat mengisi kredensial dan pada kondisi tertentu
  // memicu submit tanpa klik tombol Masuk. Flag ini hanya diaktifkan oleh
  // handler klik tombol Masuk yang terlihat di UI.
  window.__IPSRS_LOGIN_BUTTON_CLICKED = false;

  async function doLogin(event){
    if(event && typeof event.preventDefault==='function') event.preventDefault();

    const buttonClicked = window.__IPSRS_LOGIN_BUTTON_CLICKED === true;
    window.__IPSRS_LOGIN_BUTTON_CLICKED = false;

    if(!buttonClicked || !event || event.type !== 'submit' || event.isTrusted !== true){
      const msgEl=document.getElementById('loginMsg');
      if(msgEl) msgEl.innerText='Silakan tekan tombol MASUK untuk login.';
      return false;
    }

    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const remember = document.getElementById('loginRemember').checked;
    const msgEl = document.getElementById('loginMsg');
    await performLogin(username, password, remember, msgEl, false);
    return false;
  }

  function doLogout(){
    const client=getSupabaseClient_();
    try{ gsRun('apiLogout').catch(function(){}); }catch(_e){}
    stopIpsrsHeartbeat_();
    if(typeof window.__ipsrsStopOnlineRefresh==='function') window.__ipsrsStopOnlineRefresh();
    clearSession();
    resetLaporanStateIfLoaded_();
    closeUserMenu();
    showLoginScreen('Anda sudah keluar. Silakan login kembali.');
    // Temuan S8 (08-12-2026): tanpa Ingat Saya, password tidak boleh tertinggal di layar login
    // setelah keluar, karena perangkat bisa dipakai bergantian.
    if(!isRememberMeEnabled_()){
      const passwordEl=document.getElementById('loginPassword');
      if(passwordEl) passwordEl.value='';
    }
    // Logout hanya mengakhiri sesi. Password manager browser tidak dipanggil
    // untuk login otomatis.
    client.auth.signOut({scope:'local'}).catch(function(){}).finally(function(){
      resetSupabaseClient_();
    });
  }

  function openPwModal(){
    document.getElementById('pwModalBg').classList.add('show');
    document.getElementById('pwOld').value = '';
    document.getElementById('pwNew').value = '';
    setMsg('pwMsg','');
  }
  function closePwModal(){ document.getElementById('pwModalBg').classList.remove('show'); }

  // Penahan klik ganda (audit ulang 12-12-2026): klik Simpan kedua dulu dikirim memakai password lama yang sudah
  // diganti oleh klik pertama, sehingga muncul "Password lama salah" walau penggantian berhasil.
  let pwSedangDisimpan = false;
  async function doChangePassword(){
    if(pwSedangDisimpan) return;
    const oldPassword = document.getElementById('pwOld').value;
    const newPassword = document.getElementById('pwNew').value;
    if(!oldPassword || !newPassword){ setMsg('pwMsg','Password lama & baru wajib diisi.', true); return; }
    setMsg('pwMsg','Menyimpan...');
    pwSedangDisimpan = true;
    const tombol = document.getElementById('pwSimpanBtn');
    if(tombol) tombol.disabled = true;
    try{
      const json = await authRun('apiChangePassword', oldPassword, newPassword);
      if(json && json.ok){
        if(typeof window.storeBrowserCredential_==='function' && isRememberMeEnabled_()){
          const loginUsername=document.getElementById('loginUsername');
          window.storeBrowserCredential_(loginUsername && loginUsername.value ? loginUsername.value.trim() : (CURRENT_SESSION && CURRENT_SESSION.staff_id ? CURRENT_SESSION.staff_id : ''), newPassword, true);
        }
        setMsg('pwMsg','Password berhasil diganti.');
        setTimeout(closePwModal, 900);
      }
      else setMsg('pwMsg', (json && json.msg) ? json.msg : 'Gagal mengganti password.', true);
    }catch(err){ setMsg('pwMsg', 'Error: ' + (err && err.message ? err.message : err), true); }
    finally{
      pwSedangDisimpan = false;
      if(tombol) tombol.disabled = false;
    }
  }


  // ===== Ingat Saya dan nama login (dipindah dari core/app-core.js 08-12-2026, isi tidak diubah) =====
  // "Ingat saya": preferensi + username disimpan di localStorage.
  // Password tidak pernah disimpan polos: login-fast.js menyimpan salinan terenkripsi (AES-GCM, kunci
  // tidak dapat diekspor) di IndexedDB perangkat, ditambah Password Manager browser bila tersedia.
  // Supabase session TIDAK dipersistenkan oleh fitur "Ingat Saya".
  // Pengguna tetap harus menekan tombol MASUK setelah halaman login tampil.
  const REMEMBER_KEY = 'ipsrs_remember_v2';
  const REMEMBER_LEGACY_KEY = 'ipsrs_remember_v1';

  // ============================================================
  // "INGAT SAYA"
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

  // Nama login petugas (nama panggilan, nama lengkap, kode petugas) sejak 09-12-2026 disimpan di database
  // (tabel staff_login_alias) dan dicari oleh fungsi server ipsrs-login. Tidak ada lagi daftar di kode tampilan.
})();
