/* Menu logo: Informasi Sistem dan Manajemen Data (khusus KA IPSRS). Dipindah dari index.html. */
(function(){
  const VERSION='auto-build';
  let BUILD_INFO={system_version:'METADATA BELUM TERSEDIA',frontend_build:'METADATA BELUM TERSEDIA',api_version:'Dibaca dari API backend',database_migration:'Dibaca dari API backend',environment:'PRODUCTION',git_commit:'METADATA BELUM TERSEDIA',service_worker:'Dibaca dari browser',last_deployment:'METADATA BELUM TERSEDIA',deployment_run:'-'};
  async function refreshBuildInfo(){
    try{
      const response=await fetch('./build-info.json?refresh='+Date.now(),{cache:'no-store',credentials:'same-origin'});
      if(!response.ok)throw new Error('HTTP '+response.status);
      const info=await response.json();
      if(!info||!info.commit_sha||!info.build_time_utc)throw new Error('Metadata build tidak lengkap');
      BUILD_INFO={...BUILD_INFO,...info,system_version:'frontend-'+info.commit_sha.slice(0,12),frontend_build:info.commit_sha,git_commit:info.commit_sha,last_deployment:info.build_time_utc};
    }catch(_e){
      BUILD_INFO={...BUILD_INFO,system_version:'METADATA BUILD TIDAK TERSEDIA',frontend_build:'METADATA BUILD TIDAK TERSEDIA',git_commit:'Tidak dapat membaca commit deployment',last_deployment:'Tidak dapat memverifikasi waktu deployment'};
    }
  }
  function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  async function openSystemInfo(){
    const session=typeof getSession==='function'?getSession():null;
    if(!session||session.role!=='KA_IPSRS')return;
    const bg=document.getElementById('systemInfoModalBg'), content=document.getElementById('systemInfoContent');
    if(!bg||!content)return;
    bg.classList.add('show'); bg.setAttribute('aria-hidden','false');
    content.innerHTML='<div class="modal-sub">Memuat informasi sistem...</div>';
    try{
      const r=await authRun('apiGetSystemInfo');
      if(!r||!r.ok)throw new Error((r&&r.msg)||'Informasi sistem tidak dapat dimuat.');
      await refreshBuildInfo();
      const x=r.data||{};
      const sw=(navigator.serviceWorker&&navigator.serviceWorker.controller&&navigator.serviceWorker.controller.scriptURL)||'Tidak ada controller aktif';
      const rows=[
        ['Frontend Hosting','Cloudflare Workers — laporan-harian-ipsrs'],
        ['Backend API','Supabase Edge Functions'],
        ['Database','Supabase PostgreSQL'],
        ['Source Control','GitHub (kode, audit, dan riwayat perubahan)'],
        ['System Version',BUILD_INFO.system_version],
        ['Frontend Build / Commit SHA',BUILD_INFO.frontend_build],
        ['API Version (dilaporkan backend)',x.api_version||'Tidak dilaporkan backend'],
        ['Database Migration (dilaporkan backend)',x.database_migration||'Tidak dilaporkan backend'],
        ['Environment',BUILD_INFO.environment],
        ['Git Commit',BUILD_INFO.git_commit],
        ['Service Worker Aktif',sw],
        ['Build Time (UTC)',BUILD_INFO.build_time_utc||BUILD_INFO.last_deployment],
        ['Deployment Run',BUILD_INFO.deployment_run_id||'-'],
        ['API Status',x.api_status||'-'],
        ['Database Status',x.database_status||'-'],
        ['Build Metadata Generated (UTC)',BUILD_INFO.last_deployment],
        ['Rollback Baseline','checkpoint-2026-10-11-0423'], 
        ['Rollback Commit','3805c05ac3e0b4c7420bc9a52e222360fccb258e'], 
        ['Rollback Branch','checkpoint-2026-10-11-0423'], 
        ['Latest Checkpoint','2026-10-11 04:23 WIB'], 
        ['Checkpoint Commit','05ff467449080e1c287a827a58b1c67da8b084d5'], 
        ['Checkpoint Branch','checkpoint-2026-10-11-0423'], 
        ['Rollback Reminder','Jika update berikutnya rusak, minta: rollback ke checkpoint-2026-10-11-0423 (baseline kode 3805c05ac3e0b4c7420bc9a52e222360fccb258e)'], 
        ['Data Saat Rollback','DATA LAPORAN SUPABASE TETAP ADA. Rollback aplikasi tidak menghapus data. Rollback database hanya jika diminta secara eksplisit.']
      ];
      content.innerHTML=rows.map(([k,v])=>'<div class="system-info-row"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('');
    }catch(e){
      content.innerHTML='<div class="msg-err">'+esc(e.message||e)+'</div>';
    }
  }
  function closeSystemInfo(){
    const bg=document.getElementById('systemInfoModalBg');
    if(bg){bg.classList.remove('show');bg.setAttribute('aria-hidden','true');}
  }
  function closeLogoChoice(){
    const bg=document.getElementById('logoChoiceModalBg');
    if(bg){bg.classList.remove('show');bg.setAttribute('aria-hidden','true');}
  }
  function openLogoChoice(){
    const session=typeof getSession==='function'?getSession():null;
    if(!session||session.role!=='KA_IPSRS')return;
    const bg=document.getElementById('logoChoiceModalBg');
    if(bg){bg.classList.add('show');bg.setAttribute('aria-hidden','false');}
  }
  function chooseLogoMenu(mode){
    closeLogoChoice();
    if(mode==='access'){
      if(typeof window.__ipsrsOpenAccessPanel==='function')window.__ipsrsOpenAccessPanel();
      else alert('Modul Hak Akses belum selesai dimuat. Silakan muat ulang aplikasi.');
      return;
    }
    const panel=document.getElementById('masterDataManagementPanel');
    const details=document.getElementById('systemInfoDetails');
    const title=document.getElementById('systemInfoTitle');
    if(panel)panel.hidden=mode!=='management';
    if(details)details.hidden=mode!=='system';
    if(title)title.textContent=mode==='management'?'Manajemen':'System Info';
    if(mode==='management'){
      const bg=document.getElementById('systemInfoModalBg');
      if(bg){bg.classList.add('show');bg.setAttribute('aria-hidden','false');}
    }else openSystemInfo();
  }
  window.__ipsrsOpenSystemInfo=openSystemInfo;
  window.__ipsrsCloseSystemInfo=closeSystemInfo;
  // Dimuat lewat core/manifest.js sejak 08-12-2026 (sebelumnya langsung dari index.html), sehingga
  // halaman bisa sudah selesai dibaca saat file ini berjalan. Pasang tombol sekarang bila begitu.
  function initLogoMenu_(){
    const b=document.getElementById('rsLogoButton'), close=document.getElementById('systemInfoClose'), bg=document.getElementById('systemInfoModalBg');
    const chooser=document.getElementById('logoChoiceModalBg'), chooserClose=document.getElementById('logoChoiceClose');
    const systemChoice=document.getElementById('logoChoiceSystemInfo'), managementChoice=document.getElementById('logoChoiceManagement'), accessChoice=document.getElementById('logoChoiceAccessControl');
    if(b)b.addEventListener('click',openLogoChoice);
    if(chooserClose)chooserClose.addEventListener('click',closeLogoChoice);
    if(chooser)chooser.addEventListener('click',e=>{if(e.target===chooser)closeLogoChoice();});
    if(systemChoice)systemChoice.addEventListener('click',()=>chooseLogoMenu('system'));
    if(managementChoice)managementChoice.addEventListener('click',()=>chooseLogoMenu('management'));
    if(accessChoice)accessChoice.addEventListener('click',()=>chooseLogoMenu('access'));
    if(close)close.addEventListener('click',closeSystemInfo);
    if(bg)bg.addEventListener('click',e=>{if(e.target===bg)closeSystemInfo();});
    const managePanel=document.getElementById('masterDataManagementPanel');
    if(managePanel)managePanel.querySelectorAll('[data-master-management]').forEach(btn=>btn.addEventListener('click',()=>{const kind=btn.dataset.masterManagement;if(kind==='review'&&typeof window.__ipsrsOpenMasterItemReview==='function'){window.__ipsrsOpenMasterItemReview();return;}if(typeof window.__ipsrsOpenMasterDataManager==='function'){window.__ipsrsOpenMasterDataManager(kind);return;}const message=document.getElementById('masterDataManagementMessage');if(message)message.textContent='Modul manajemen belum selesai dimuat. Silakan muat ulang aplikasi.';}));
  }
  if(document.readyState==='loading') window.addEventListener('DOMContentLoaded',initLogoMenu_);
  else initLogoMenu_();
})();
