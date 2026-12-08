/*
 * Modul CADANGAN: cadangan manual data LHI oleh KA IPSRS (06-12-2026).
 * Masa simpan resmi data 10 tahun (keputusan KA IPSRS). KA IPSRS mengunduh cadangan
 * lalu menyimpannya di hardisk eksternal atau Google Drive.
 * - Tombol "Cadangkan Data" di menu logo, bagian Manajemen.
 * - Peringatan setelah login bila cadangan terakhir sudah 30 hari atau lebih.
 * Hubungan dengan modul lain hanya lewat core/hooks.js (peristiwa login:success).
 */
(function(){
  const NOTICE_ID='ipsrsBackupReminder';
  const SECTION_ID='ipsrsBackupSection';
  const STYLE_ID='ipsrsBackupStyle';
  let busy=false;

  function isKa(){
    const s=typeof getSession==='function'?getSession():null;
    return !!(s&&s.role==='KA_IPSRS');
  }
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function todayWib(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(new Date());}
  function formatWib(iso){
    if(!iso)return '';
    try{return new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(iso))+' WIB';}
    catch(_e){return iso;}
  }
  function statusText(st){
    if(!st||!st.ok)return 'Status cadangan belum dapat dibaca.';
    if(!st.last_backup_at)return 'Data belum pernah dicadangkan.';
    return 'Cadangan terakhir: '+formatWib(st.last_backup_at)+' ('+st.days_since+' hari yang lalu).';
  }

  function installStyle(){
    if(document.getElementById(STYLE_ID))return;
    const s=document.createElement('style');
    s.id=STYLE_ID;
    s.textContent=
      '#'+SECTION_ID+'{margin-top:16px;padding-top:14px;border-top:1px solid var(--border)}'+
      '#'+SECTION_ID+' h4{margin:0 0 6px}'+
      '#'+SECTION_ID+' .ipsrs-backup-actions{display:flex;gap:var(--sp-2);margin-top:10px}'+
      '#'+SECTION_ID+' .ipsrs-backup-actions .btn{min-height:40px}'+
      '#'+NOTICE_ID+' .modal{max-width:440px}'+
      '#'+NOTICE_ID+' .ipsrs-backup-warn{background:var(--warning-bg);color:var(--text);border-left:4px solid var(--warning);border-radius:var(--radius-sm);padding:10px 12px;margin:10px 0;font-size:var(--fs-base);line-height:1.5}'+
      '#'+NOTICE_ID+' .ipsrs-backup-actions{display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-2);margin-top:12px}'+
      '#'+NOTICE_ID+' .ipsrs-backup-actions .btn{min-height:40px}';
    document.head.appendChild(s);
  }

  // Unduh semua tabel satu per satu, gabungkan menjadi satu file JSON.
  async function runBackup(onProgress){
    if(busy)return {ok:false,msg:'Cadangan sedang berjalan.'};
    busy=true;
    try{
      const st=await authRun('apiGetBackupStatus');
      if(!st||!st.ok)return {ok:false,msg:(st&&st.msg)||'Status cadangan tidak dapat dibaca.'};
      const tables=st.tables||[];
      const out={format:'cadangan-laporan-harian-ipsrs',versi:1,dibuat:new Date().toISOString(),masa_simpan:'10 tahun',tabel:{}};
      const counts={};
      for(let i=0;i<tables.length;i++){
        const t=tables[i];
        if(onProgress)onProgress('Mengambil '+t+' ('+(i+1)+' dari '+tables.length+')');
        const r=await authRun('apiExportBackupTable',t);
        if(!r||!r.ok)return {ok:false,msg:'Gagal mengambil tabel '+t+': '+((r&&r.msg)||'tanpa pesan')};
        out.tabel[t]={jumlah:r.count,baris:r.rows};
        counts[t]=r.count;
      }
      const blob=new Blob([JSON.stringify(out)],{type:'application/json'});
      const name='cadangan-lhi-'+todayWib()+'.json';
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      const done=await authRun('apiRecordBackupDone',counts);
      const total=Object.values(counts).reduce((x,y)=>x+(Number(y)||0),0);
      return {ok:true,name:name,total:total,size:blob.size,last:done&&done.last_backup_at};
    }finally{busy=false;}
  }

  function resultText(r){
    if(!r.ok)return r.msg;
    return 'File '+r.name+' ('+(r.size/1048576).toFixed(1).replace('.',',')+' MB, '+r.total+' baris) sudah diunduh ke folder Download. '+
      'Pindahkan file ini ke hardisk eksternal atau Google Drive.';
  }

  // Bagian "Cadangan Data" di menu logo, Manajemen.
  async function renderSection(){
    const panel=document.getElementById('masterDataManagementPanel');
    if(!panel||!isKa())return;
    installStyle();
    let sec=document.getElementById(SECTION_ID);
    if(!sec){
      sec=document.createElement('div');
      sec.id=SECTION_ID;
      sec.innerHTML='<h4>Cadangan Data</h4>'+
        '<div class="modal-sub">Masa simpan data 10 tahun. Unduh cadangan minimal sebulan sekali, lalu simpan di hardisk eksternal atau Google Drive.</div>'+
        '<div class="modal-sub" data-backup-status style="margin-top:6px">Membaca status cadangan...</div>'+
        '<div class="ipsrs-backup-actions"><button type="button" class="btn primary" data-backup-run>Cadangkan Data</button></div>'+
        '<div class="modal-sub" data-backup-msg style="margin-top:8px"></div>';
      panel.appendChild(sec);
      sec.querySelector('[data-backup-run]').addEventListener('click',async function(){
        const btn=this, msg=sec.querySelector('[data-backup-msg]');
        btn.disabled=true;
        try{
          const r=await runBackup(t=>{msg.textContent=t;});
          msg.textContent=resultText(r);
          msg.className=r.ok?'modal-sub':'msg-err';
        }catch(e){msg.textContent='Cadangan gagal: '+(e&&e.message||e);msg.className='msg-err';}
        btn.disabled=false;
        refreshStatus();
      });
    }
    refreshStatus();
  }
  async function refreshStatus(){
    const el=document.querySelector('#'+SECTION_ID+' [data-backup-status]');
    if(!el)return;
    try{el.textContent=statusText(await authRun('apiGetBackupStatus'));}
    catch(_e){el.textContent='Status cadangan belum dapat dibaca.';}
  }

  // Peringatan setelah login: tampil sekali per hari di perangkat ini, setelah notifikasi lain ditutup.
  function otherNoticeOpen(){
    return !!(document.getElementById('lhiDisciplineNotice')||document.getElementById('ipsrsOldReportReminder'));
  }
  function closeNotice(){const x=document.getElementById(NOTICE_ID);if(x)x.remove();}
  function showNotice(st){
    closeNotice();
    installStyle();
    const bg=document.createElement('div');
    bg.id=NOTICE_ID;
    bg.className='modal-bg show';
    bg.setAttribute('role','dialog');
    bg.setAttribute('aria-modal','true');
    const reason=st.last_backup_at
      ?'Sudah '+esc(st.days_since)+' hari sejak cadangan terakhir ('+esc(formatWib(st.last_backup_at))+').'
      :'Data aplikasi belum pernah dicadangkan.';
    bg.innerHTML='<div class="modal"><h3 style="margin:0">Peringatan Cadangan Data</h3>'+
      '<div class="ipsrs-backup-warn">'+reason+' Segera unduh cadangan, lalu simpan di <strong>hardisk eksternal</strong> atau <strong>Google Drive</strong>. Data disimpan 10 tahun; cadangan mencegah data hilang bila terjadi gangguan.</div>'+
      '<div class="modal-sub" data-backup-msg></div>'+
      '<div class="ipsrs-backup-actions"><button type="button" class="btn" data-backup-later>Nanti</button><button type="button" class="btn primary" data-backup-run>Cadangkan Sekarang</button></div></div>';
    document.body.appendChild(bg);
    bg.querySelector('[data-backup-later]').addEventListener('click',closeNotice);
    bg.querySelector('[data-backup-run]').addEventListener('click',async function(){
      const btn=this, msg=bg.querySelector('[data-backup-msg]');
      btn.disabled=true;
      try{
        const r=await runBackup(t=>{msg.textContent=t;});
        msg.textContent=resultText(r);
        msg.className=r.ok?'modal-sub':'msg-err';
        if(r.ok){btn.textContent='Selesai';bg.querySelector('[data-backup-later]').textContent='Tutup';return;}
      }catch(e){msg.textContent='Cadangan gagal: '+(e&&e.message||e);msg.className='msg-err';}
      btn.disabled=false;
    });
  }
  async function checkReminder(){
    if(!isKa())return;
    const key='ipsrs_backup_reminder_'+todayWib();
    try{if(localStorage.getItem(key))return;}catch(_e){}
    let st;
    try{st=await authRun('apiGetBackupStatus');}catch(_e){return;}
    if(!st||!st.ok||!st.due)return;
    let tries=0;
    const timer=setInterval(function(){
      tries++;
      if(otherNoticeOpen()&&tries<120)return;
      clearInterval(timer);
      // Temuan R47: pengguna bisa sudah keluar atau berganti selama menunggu.
      if(!isKa())return;
      try{
        // Temuan R46: penanda harian lama dibuang agar tidak menumpuk di perangkat.
        Object.keys(localStorage).forEach(k=>{if(k.indexOf('ipsrs_backup_reminder_')===0&&k!==key)localStorage.removeItem(k);});
        localStorage.setItem(key,'1');
      }catch(_e){}
      showNotice(st);
    },1000);
  }

  IPSRS.hooks.on('login:success',function(){setTimeout(checkReminder,2500);},'cadangan');
  const managementChoice=document.getElementById('logoChoiceManagement');
  if(managementChoice)managementChoice.addEventListener('click',renderSection);
  window.__ipsrsCheckBackupReminder=checkReminder;
})();
