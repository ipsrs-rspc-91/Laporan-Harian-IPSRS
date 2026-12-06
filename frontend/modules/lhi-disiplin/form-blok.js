/*
 * Modul LHI DISIPLIN: Form Blok Aplikasi dan Mode Pemulihan KA IPSRS.
 * Aturan bisnis: README-FORM-BLOK-APLIKASI.md (Bagian 6 dan 7).
 * Dimuat SEBELUM app.js (lihat core/manifest.js) karena app.js memanggil
 * renderLhiGlobalBlockScreen_ dan showLhiRecoveryMode_ sejak awal pemeriksaan status.
 * Memakai fungsi app.js saat dijalankan: showLoginScreen, loadRememberedCredentials,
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
    box.style.cssText='position:fixed;inset:0;z-index:8000;background:#0f2a3d;display:flex;align-items:center;justify-content:center;padding:18px;font-family:inherit';
    box.innerHTML='<div style="width:min(520px,100%);background:#fff;border-radius:16px;padding:22px;color:#172033;text-align:center">'
      +'<div style="font-size:20px;font-weight:800;color:#b91c1c;margin-bottom:8px">Mode Pemulihan KA IPSRS</div>'
      +'<div style="font-size:14px;line-height:1.55;margin-bottom:18px">Mode Blok Aplikasi sedang aktif. Selama pemulihan, hanya menu Hak Akses yang dapat dibuka untuk <b>Buka Blokir dan Mulai Kelonggaran 5 hari (120 jam)</b>. Menu lain terbuka setelah kelonggaran dimulai.</div>'
      +'<button type="button" id="lhiRecoveryOpenAccess" style="display:block;width:100%;border:0;border-radius:10px;padding:12px;background:#0f766e;color:#fff;font-weight:700;font-size:15px;margin-bottom:10px;cursor:pointer">Buka Hak Akses</button>'
      +'<button type="button" id="lhiRecoveryLogout" style="display:block;width:100%;border:1.5px solid #9CA3AF;border-radius:10px;padding:11px;background:#fff;color:#374151;font-weight:700;font-size:15px;cursor:pointer">Keluar</button>'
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

    const escapeHtml=(value)=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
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
      <style>
        html,body{height:100%;margin:0}
        body{overflow:hidden}
        #loginScreen{position:fixed!important;inset:0!important;z-index:99990!important;display:block!important;width:100vw!important;height:100vh!important;height:100dvh!important;min-height:0!important;overflow:hidden!important;padding:0!important;margin:0!important;background:linear-gradient(135deg,var(--primary-dark),var(--primary) 55%,var(--accent-dark))!important;color:var(--text)!important;font-family:Arial,Helvetica,sans-serif!important;box-sizing:border-box}
        #loginScreen *{box-sizing:border-box}
        #loginScreen .lhi-page{position:relative;isolation:isolate;width:100%;height:100%;min-height:0;padding:8px 0;background:radial-gradient(circle at 15% 15%,rgba(255,255,255,.10) 0,transparent 45%),radial-gradient(circle at 85% 85%,rgba(255,255,255,.08) 0,transparent 45%),linear-gradient(135deg,var(--primary-dark),var(--primary) 55%,var(--accent-dark));overflow:hidden;display:flex;align-items:center;justify-content:center}
        #loginScreen .lhi-page:before{content:"";position:absolute;z-index:-1;left:-12%;right:-12%;top:17vh;height:420px;opacity:.48;background:linear-gradient(180deg,rgba(110,190,239,.65),rgba(0,47,94,.15)),repeating-linear-gradient(90deg,transparent 0 38px,rgba(5,44,83,.38) 39px 43px),repeating-linear-gradient(0deg,transparent 0 35px,rgba(5,44,83,.32) 36px 40px);clip-path:polygon(0 22%,10% 15%,19% 18%,27% 3%,36% 12%,46% 5%,55% 18%,66% 7%,77% 15%,88% 2%,100% 20%,100% 100%,0 100%)}
        #loginScreen .lhi-lock-card{position:relative;z-index:2;width:min(94%,620px);max-height:100%;margin:0 auto;padding:clamp(76px,11vh,106px) 26px clamp(14px,3vh,28px);border-radius:28px;background:linear-gradient(180deg,#fff 0%,#f8fbff 100%);box-shadow:0 14px 35px rgba(0,29,69,.24);text-align:center;overflow:visible}
        #loginScreen .lhi-lock-emblem{position:absolute;left:50%;top:clamp(-68px,-10vh,-54px);transform:translateX(-50%);width:clamp(108px,18vh,142px);height:clamp(108px,18vh,142px);border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#ff2929,#bd0000);border:9px solid #fff;box-shadow:0 9px 22px rgba(0,0,0,.17)}
        #loginScreen .lhi-lock-emblem svg{width:62%;height:62%;max-width:94px;max-height:94px;stroke:#fff;fill:none;stroke-width:9;stroke-linecap:round;stroke-linejoin:round}
        #loginScreen .lhi-lock-title{margin:0 0 clamp(9px,1.8vh,16px);color:#071844;font-size:clamp(29px,6.8vw,54px);font-weight:950;line-height:1.0;letter-spacing:-.035em}
        #loginScreen .lhi-lock-title span{display:block;color:#d00000;font-size:1.12em;margin-top:8px}
        #loginScreen .lhi-lock-banner{display:block;margin:0 auto clamp(9px,1.8vh,16px);padding:clamp(7px,1.3vh,11px) 12px;border-radius:999px;background:linear-gradient(90deg,#cf0000,#f00000,#cf0000);color:#fff;font-size:clamp(12px,2.5vw,18px);font-weight:800;line-height:1.15}
        #loginScreen .lhi-lock-intro{margin:0 0 clamp(8px,1.6vh,14px);color:#071844;font-size:clamp(13px,2.8vw,19px);font-weight:750}
        #loginScreen .lhi-person-box{padding:clamp(7px,1.4vh,12px) clamp(8px,2vw,16px);border:2px solid #ffaaaa;border-radius:20px;background:linear-gradient(120deg,#fff0f0,#ffe7e7);text-align:left}
        #loginScreen .lhi-person-row{display:grid;grid-template-columns:clamp(48px,9vh,76px) 2px minmax(0,1fr);align-items:center;gap:clamp(8px,1.8vw,16px);min-height:clamp(58px,10vh,82px)}
        #loginScreen .lhi-person-symbol{display:grid;place-items:center;color:#c90000}#loginScreen .lhi-person-symbol svg{width:68px;height:68px;display:block}
        #loginScreen .lhi-person-divider{height:82%;width:2px;background:#e00000}
        #loginScreen .lhi-person-copy{min-width:0;color:#071844}
        #loginScreen .lhi-person-copy strong{display:block;font-size:clamp(22px,4.8vw,38px);font-weight:900;line-height:1.08;overflow-wrap:anywhere}
        #loginScreen .lhi-person-copy span{display:block;margin-top:6px;font-size:clamp(15px,3.4vw,24px);font-weight:700;line-height:1.2}
        #loginScreen .lhi-person-separator{height:2px;background:#ffb1b1;margin:2px 0}
        #loginScreen .lhi-person-days .lhi-person-symbol svg{width:66px;height:66px}
        #loginScreen .lhi-person-days .lhi-person-copy span{margin:0 0 4px}
        #loginScreen .lhi-person-days .lhi-person-copy strong{color:#cf0000;font-size:clamp(21px,4.8vw,36px)}
        #loginScreen .lhi-server-notice{width:100%;margin:clamp(8px,1.5vh,14px) 0 0;padding:10px 13px;border:1px solid #f2b8b8;border-left:4px solid #c90000;border-radius:12px;background:#fff5f5;text-align:left;color:#c00000}
        #loginScreen .lhi-server-notice > strong{display:block;margin-bottom:6px;color:#c00000;font-size:clamp(12px,2.4vw,15px);font-weight:900;letter-spacing:.04em;text-align:left}
        #loginScreen .lhi-server-notice p{display:block;width:100%;margin:0;color:#c00000;font-size:clamp(12px,2.5vw,15px);line-height:1.5;font-weight:600;text-align:justify;text-align-last:left;text-justify:inter-word;word-break:normal;overflow-wrap:normal}
        #loginScreen .lhi-server-notice p + p{margin-top:5px}
        @media(max-width:520px){
          #loginScreen .lhi-lock-card{width:calc(100% - 22px);padding:clamp(72px,11vh,96px) 12px clamp(12px,2.5vh,20px);border-radius:21px}
        #loginScreen .lhi-lock-reset{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:0 21px;border:0;border-radius:14px;background:linear-gradient(180deg,#079c16,#00750b);color:#fff;font-size:clamp(13px,2.6vw,19.5px);font-weight:900;box-shadow:0 5px 12px rgba(0,95,8,.2);cursor:pointer}
        #loginScreen .lhi-lock-reset svg{width:22px;height:22px;stroke:#fff;fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
        #loginScreen .lhi-lock-reset:hover{background:linear-gradient(180deg,#08ad1a,#006b09);filter:brightness(1.05)}
        #loginScreen .lhi-lock-retry{display:none}
        #loginScreen .lhi-reset-backdrop{position:fixed;inset:0;z-index:100000;background:rgba(0,20,48,.72);display:none;align-items:center;justify-content:center;padding:18px}
        #loginScreen .lhi-reset-backdrop.show{display:flex}
        #loginScreen .lhi-reset-modal{box-sizing:border-box;width:min(100%,360px);background:#fff;border-radius:16px;padding:22px;text-align:left;box-shadow:0 22px 60px rgba(0,0,0,.3);color:#102044}
        #loginScreen .lhi-reset-modal h2{font-size:19px;margin:0 0 7px;color:#102044}
        #loginScreen .lhi-reset-modal p{font-size:13px;line-height:1.5;color:#53627a;margin:0 0 16px}
        #loginScreen .lhi-reset-modal input{box-sizing:border-box;width:100%;height:48px;border:1px solid #cbd5e1;border-radius:9px;padding:0 13px;font-size:20px;letter-spacing:.25em;text-align:center;background:#fff;color:#102044}
        #loginScreen .lhi-reset-msg{min-height:20px;margin-top:10px;font-size:12px;color:#b42318}
        #loginScreen .lhi-reset-modal-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:14px}
        #loginScreen .lhi-reset-modal-actions button{min-height:40px;padding:0 15px;border-radius:9px;font-weight:800;cursor:pointer}
                  #loginScreen .lhi-lock-emblem{width:clamp(106px,17vh,132px);height:clamp(106px,17vh,132px);top:clamp(-62px,-9vh,-50px);border-width:8px}
          #loginScreen .lhi-lock-title{font-size:clamp(27px,7.6vw,38px);margin:0 0 clamp(8px,1.5vh,13px)}
          #loginScreen .lhi-lock-emblem svg{width:62%;height:62%}
          #loginScreen .lhi-lock-banner{padding:7px 7px;margin-bottom:clamp(8px,1.4vh,12px);font-size:clamp(11px,3vw,13px)}
          #loginScreen .lhi-lock-intro{font-size:clamp(12px,3.5vw,15px);margin-bottom:clamp(7px,1.3vh,11px)}
          #loginScreen .lhi-server-notice{margin:clamp(8px,1.5vh,14px) 0 0;padding:10px 13px;border:1px solid #f2b8b8;border-left:4px solid #c90000;border-radius:12px;background:#fff5f5;text-align:left;color:#c00000}
         #loginScreen .lhi-server-notice > strong{display:block;margin-bottom:6px;color:#c00000;font-size:clamp(12px,2.4vw,15px);font-weight:900;letter-spacing:.04em;text-align:left}
         #loginScreen .lhi-server-notice p{margin:0;color:#c00000;font-size:clamp(12px,2.5vw,15px);line-height:1.4;font-weight:600;text-align:justify;text-justify:inter-word;}
         #loginScreen .lhi-person-box{padding:7px 7px;border-radius:16px}
          #loginScreen .lhi-person-row{grid-template-columns:clamp(42px,8vh,58px) 2px minmax(0,1fr);gap:8px;min-height:clamp(54px,9vh,72px)}
          #loginScreen .lhi-lock-actions{margin-top:clamp(10px,2vh,18px)}
          #loginScreen .lhi-lock-reset{min-height:clamp(27px,4.55vh,35px);padding:0 13px;border-radius:10px;font-size:clamp(11px,2.9vw,14px)}
          #loginScreen .lhi-person-symbol svg{width:44px;height:44px}
          #loginScreen .lhi-person-days .lhi-person-symbol svg{width:43px;height:43px}
          #loginScreen .lhi-person-copy strong{font-size:clamp(19px,5.2vw,25px)}
          #loginScreen .lhi-person-copy span{font-size:14px}
          #loginScreen .lhi-person-days .lhi-person-copy strong{font-size:clamp(18px,4.8vw,23px)}

          #loginScreen .lhi-lock-reset svg{width:19px;height:19px}
        }
      </style>
      <div class="lhi-page">
        <main class="lhi-lock-card" role="alert" aria-live="assertive">
          <div class="lhi-lock-emblem" aria-hidden="true"><svg viewBox="0 0 100 100"><rect x="22" y="43" width="56" height="43" rx="7"/><path d="M33 43V30a17 17 0 0 1 34 0v13"/><circle cx="50" cy="62" r="5" fill="#fff" stroke="none"/><path d="M50 67v8"/></svg></div>
          <h1 class="lhi-lock-title">Akses Aplikasi LHI<span>DIBLOKIR</span></h1>
          <div class="lhi-lock-banner">Pemberitahuan Otomatis dari Sistem Server</div>
          <p class="lhi-lock-intro">Sistem mendeteksi bahwa petugas berikut:</p>
          ${triggerNotice}
          <section class="lhi-server-notice" role="note" aria-label="Notifikasi Server">
            <strong>NOTIFIKASI SERVER</strong>
            <p>Setiap user name yang telah terdaftar wajib mengisi LHI agar data terintegrasi secara <strong style="color:#c00000;font-weight:900">ESTAFET</strong>.</p>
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
              <button type="button" id="lhiResetCancel" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1">Batal</button>
              <button type="submit" id="lhiResetSubmit" style="background:#16a34a;color:#fff;border:1px solid #16a34a">OK</button>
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
