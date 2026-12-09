/*
 * Modul LHI DISIPLIN: Form Blok Aplikasi dan Mode Pemulihan KA IPSRS.
 * Aturan bisnis: README-FORM-BLOK-APLIKASI.md (Bagian 6 dan 7). Gayanya ada di lhi-disiplin.css.
 * Dimuat sebelum modul inti yang memanggil renderLhiGlobalBlockScreen_ dan showLhiRecoveryMode_ sejak
 * awal pemeriksaan status. Memakai saat dijalankan: showLoginScreen, loadRememberedCredentials (auth),
 * checkAuthAndInit, doLogout.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.showLhiRecoveryMode_ = showLhiRecoveryMode_;
  window.captureLhiLoginMarkup_ = captureLhiLoginMarkup_;
  window.restoreLhiLoginMarkup_ = restoreLhiLoginMarkup_;
  window.renderLhiGlobalBlockScreen_ = renderLhiGlobalBlockScreen_;

  // Sesi terbatas pemulihan (README Form Blok 7.6): saat Mode Blok global aktif, KA IPSRS
  // hanya dapat membuka menu Hak Akses untuk Buka Blokir dan Mulai Kelonggaran 5 hari.
  // Server menolak aksi lain (kode LHI_RECOVERY_ONLY); layar ini hanya menyesuaikan tampilan.
  function showLhiRecoveryMode_(){
    window.__IPSRS_LHI_RECOVERY_MODE = true;
    if(document.getElementById('lhiRecoveryOverlay')) return;
    const box=document.createElement('div');
    box.id='lhiRecoveryOverlay';
    box.setAttribute('role','dialog');
    box.innerHTML='<div class="lhi-recovery-box">'
      +'<div class="lhi-recovery-title">Mode Pemulihan KA IPSRS</div>'
      +'<div class="lhi-recovery-text">Mode Blok Aplikasi sedang aktif. Selama pemulihan, hanya menu Hak Akses yang dapat dibuka untuk <b>Buka Blokir dan Mulai Kelonggaran 5 hari (120 jam)</b>. Menu lain terbuka setelah kelonggaran dimulai.</div>'
      +'<button type="button" id="lhiRecoveryOpenAccess">Buka Hak Akses</button>'
      +'<button type="button" id="lhiRecoveryLogout">Keluar</button>'
      +'</div>';
    document.body.appendChild(box);
    const openBtn=document.getElementById('lhiRecoveryOpenAccess');
    if(openBtn) openBtn.onclick=function(){
      if(typeof window.__ipsrsOpenAccessPanel==='function') window.__ipsrsOpenAccessPanel();
    };
    const outBtn=document.getElementById('lhiRecoveryLogout');
    if(outBtn) outBtn.onclick=function(){
      try{ doLogout(); }catch(_e){}
      setTimeout(function(){ location.reload(); },400);
    };
  }
  window.__ipsrsShowLhiRecoveryMode = showLhiRecoveryMode_;

  // Simpan markup login asli sebelum layar blokir menggantinya.
  // Reset yang valid wajib memulihkan form yang sama, bukan hanya membuka
  // kembali container login yang isinya sudah tertimpa layar blokir.
  let originalLhiLoginMarkup_ = null;

  function captureLhiLoginMarkup_(screen){
    if(originalLhiLoginMarkup_===null && screen && screen.querySelector('#ipsrsLoginForm')){
      originalLhiLoginMarkup_=screen.innerHTML;
    }
  }

  function restoreLhiLoginMarkup_(screen){
    if(!screen || typeof originalLhiLoginMarkup_!=='string' || !originalLhiLoginMarkup_) return false;
    screen.innerHTML=originalLhiLoginMarkup_;
    return !!screen.querySelector('#ipsrsLoginForm');
  }

  function renderLhiGlobalBlockScreen_(message, serverDetails){
    const screen=document.getElementById('loginScreen');
    const shell=document.getElementById('appShell');
    const loading=document.getElementById('authLoading');
    if(!screen) return;
    captureLhiLoginMarkup_(screen);
    if(loading) loading.classList.add('hidden');
    if(shell) shell.classList.add('hidden');
    screen.classList.remove('hidden');

    const staff=Array.isArray(serverDetails&&serverDetails.noncompliant_staff)?serverDetails.noncompliant_staff:[];
    const trigger=staff.reduce((best,person)=>{
      const days=Number(person.kewajiban_belum_selesai)||0;
      return !best||days>(Number(best.kewajiban_belum_selesai)||0)?person:best;
    },null);
    // Seluruh petugas pemicu ditampilkan (README Form Blok Bagian 6), terbanyak harinya di atas.
    const triggerList=staff.slice().sort((x,y)=>(Number(y.kewajiban_belum_selesai)||0)-(Number(x.kewajiban_belum_selesai)||0));
    const triggerName=triggerList.length>1
      ? triggerList.map((p,i)=>(i+1)+'. '+escapeHtml(p.nama||'Petugas terkait')).join('<br>')
      : (trigger?escapeHtml(trigger.nama||'Petugas terkait'):'Petugas terkait');
    const triggerRole=triggerList.length>1?'':(trigger?String(trigger.jabatan||'').trim():'');
    const dayValues=triggerList.map(p=>Number(p.kewajiban_belum_selesai)||0);
    const minDays=dayValues.length?Math.min.apply(null,dayValues):0;
    const triggerDays=trigger?(Number(trigger.kewajiban_belum_selesai)||0):0;
    const triggerDaysText=(dayValues.length>1&&minDays!==triggerDays)?(minDays+' sampai '+triggerDays):String(triggerDays);
    const triggerNotice=trigger
      ? '<div class="lhi-person-box"><div class="lhi-person-row"><div class="lhi-person-symbol"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="17" r="12" fill="currentColor"/><path d="M7 57c1-15 10-23 25-23s24 8 25 23z" fill="currentColor"/></svg></div><div class="lhi-person-divider"></div><div class="lhi-person-copy"><strong>'+triggerName+'</strong>'+(triggerRole?'<span>'+escapeHtml(triggerRole)+'</span>':'')+'</div></div><div class="lhi-person-separator"></div><div class="lhi-person-row lhi-person-days"><div class="lhi-person-symbol"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="13" width="48" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="5"/><path d="M8 25h48M20 7v13M44 7v13M19 34h7m12 0h7M19 44h7m12 0h7" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg></div><div class="lhi-person-divider"></div><div class="lhi-person-copy"><span>Tidak mengisi LHI selama</span><strong>'+triggerDaysText+' hari berturut-turut</strong></div></div></div>'
      : '<div class="lhi-person-box"><div class="lhi-person-copy"><strong>Status blokir aktif</strong><span>Server telah mengaktifkan blokir aplikasi LHI.</span></div></div>';

    screen.innerHTML=`
      <div class="lhi-page">
        <main class="lhi-lock-card" role="alert" aria-live="assertive">
          <div class="lhi-lock-emblem" aria-hidden="true"><svg viewBox="0 0 100 100"><rect x="22" y="43" width="56" height="43" rx="7"/><path d="M33 43V30a17 17 0 0 1 34 0v13"/><circle cx="50" cy="62" r="5" fill="#fff" stroke="none"/><path d="M50 67v8"/></svg></div>
          <h1 class="lhi-lock-title">Akses Aplikasi LHI<span>DIBLOKIR</span></h1>
          <div class="lhi-lock-banner">Pemberitahuan Otomatis dari Sistem Server</div>
          <p class="lhi-lock-intro">Sistem mendeteksi bahwa petugas berikut:</p>
          ${triggerNotice}
          <section class="lhi-server-notice" role="note" aria-label="Notifikasi Server">
            <strong>NOTIFIKASI SERVER</strong>
            <p>Setiap user name yang telah terdaftar wajib mengisi LHI agar data terintegrasi secara <strong>ESTAFET</strong>.</p>
            <p>Kelalaian satu user name akan terdeteksi sistem dan dapat menyebabkan akses aplikasi LHI terblokir.</p>
          </section>
          <div class="lhi-lock-actions">
            <button type="button" class="lhi-lock-reset" id="lhiGlobalBlockReset"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M26 12a11 11 0 0 0-19-4L4 11M4 5v6h6M6 20a11 11 0 0 0 19 4l3-3m0 6v-6h-6"/></svg>Reset Manual</button>
            <button type="button" class="lhi-lock-retry" id="lhiGlobalBlockRetry">Periksa Kembali</button>
          </div>
        </main>
      </div>
      <div class="lhi-reset-backdrop" id="lhiResetBackdrop" role="dialog" aria-modal="true" aria-labelledby="lhiResetTitle">
        <div class="lhi-reset-modal">
          <h2 id="lhiResetTitle">Reset Aplikasi LHI</h2>
          <form id="lhiResetForm">
            <input id="lhiResetCode" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" aria-label="Angka reset" placeholder="••••••" required>
            <div class="lhi-reset-msg" id="lhiResetMessage" role="status"></div>
            <div class="lhi-reset-modal-actions">
              <button type="button" id="lhiResetCancel" class="lhi-reset-cancel">Batal</button>
              <button type="submit" id="lhiResetSubmit" class="lhi-reset-ok">OK</button>
            </div>
          </form>
        </div>
      </div>`;

    const retry=document.getElementById('lhiGlobalBlockRetry');
    if(retry) retry.addEventListener('click',()=>checkAuthAndInit());
    const backdrop=document.getElementById('lhiResetBackdrop');
    const resetButton=document.getElementById('lhiGlobalBlockReset');
    const cancel=document.getElementById('lhiResetCancel');
    const form=document.getElementById('lhiResetForm');
    const codeInput=document.getElementById('lhiResetCode');
    const msg=document.getElementById('lhiResetMessage');
    const submit=document.getElementById('lhiResetSubmit');
    if(resetButton) resetButton.addEventListener('click',()=>{
      if(backdrop) backdrop.classList.add('show');
      if(msg) msg.textContent='';
      if(codeInput){codeInput.value='';setTimeout(()=>codeInput.focus(),50);}
    });
    if(cancel) cancel.addEventListener('click',()=>backdrop&&backdrop.classList.remove('show'));
    if(backdrop) backdrop.addEventListener('click',event=>{if(event.target===backdrop)backdrop.classList.remove('show');});
    if(form) form.addEventListener('submit',async event=>{
      event.preventDefault();
      const code=String(codeInput&&codeInput.value||'').trim();
      if(!/^\d{6}$/.test(code)){if(msg)msg.textContent='Masukkan 6 angka reset.';return;}
      if(submit){submit.disabled=true;submit.textContent='Memeriksa...';}
      if(msg)msg.textContent='Memverifikasi kode ke server...';
      try{
        const base=String(window.IPSRS_SUPABASE_URL||'').replace(/\/$/,'');
        const key=String(window.IPSRS_SUPABASE_PUBLISHABLE_KEY||'');
        const response=await fetch(base+'/functions/v1/lhi-reset-verify',{
          method:'POST',headers:{'Content-Type':'application/json','apikey':key},
          body:JSON.stringify({code}),cache:'no-store'
        });
        const result=await response.json().catch(()=>null);
        if(!response.ok||!result||result.valid!==true)throw new Error((result&&result.message)||'Kode reset tidak dapat diverifikasi.');
        if(!restoreLhiLoginMarkup_(screen)){
          throw new Error('Form login KA IPSRS gagal dipulihkan. Muat ulang halaman dan ulangi Reset.');
        }
        try{loadRememberedCredentials();}catch(_e){}
        try{sessionStorage.setItem('IPSRS_LHI_RESET_AUTH_MODE','KA_ONLY');}catch(_e){}
        showLoginScreen('Kode reset diterima. Silakan login menggunakan akun KA IPSRS.');
      }catch(error){if(msg)msg.textContent=String(error&&error.message||'Reset gagal.');}
      finally{if(submit){submit.disabled=false;submit.textContent='OK';}}
    });
  }

})();
