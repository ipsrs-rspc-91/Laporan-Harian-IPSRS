/*
 * Modul MONITORING PETUGAS (halaman "Monitoring Petugas" / page-online): status login,
 * aktivitas terakhir, pengisian LHI per petugas, dan tombol buka blokir untuk KA IPSRS.
 * Dipindah dari core/navigation.js dan core/app-core.js 08-12-2026 (kode per modul), isi tidak diubah.
 * Penyegaran otomatis tiap 30 detik dipasang lewat IPSRS.hooks.extend('goPage').
 */
(function(){
  // Dipakai halaman HTML (Page_Online.html) dan modul auth (saat keluar).
  window.loadOnlineUsers = loadOnlineUsers;
  window.__ipsrsStopOnlineRefresh = stopOnlineRefresh_;

  let IPSRS_ONLINE_REFRESH_TIMER = null;
  // Petugas Online: simpan snapshot terakhir agar refresh berkala tidak merender ulang
  // DOM bila data yang terlihat belum berubah. Ini mencegah flicker dan mengurangi kerja browser.
  let IPSRS_ONLINE_LAST_SNAPSHOT = '';
  let IPSRS_ONLINE_REQUEST_ACTIVE = false;

  function formatLoginDateTime_(value){
    if(!value) return 'Belum pernah login';
    const d=new Date(value);
    if(Number.isNaN(d.getTime())) return '-';
    // Format dd/mm/yyyy, Pukul jj:mm (WIB).
    const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);
    const g=k=>(p.find(x=>x.type===k)||{}).value||'';
    return g('day')+'/'+g('month')+'/'+g('year')+', Pukul '+g('hour')+':'+g('minute');
  }

  function formatLastSeen_(value){
    if(!value) return '-';
    const d=new Date(value), now=Date.now(), sec=Math.max(0,Math.floor((now-d.getTime())/1000));
    if(sec<60) return sec+' detik lalu';

    const minTotal=Math.floor(sec/60);
    const hourTotal=Math.floor(minTotal/60);
    const dayTotal=Math.floor(hourTotal/24);

    // < 24 jam: tampilkan jam + menit agar aktivitas lebih mudah dibaca.
    if(hourTotal<24){
      if(hourTotal===0) return minTotal+' menit lalu';
      const mins=minTotal%60;
      return hourTotal+' jam'+(mins ? ' '+mins+' menit' : '')+' lalu';
    }

    // >= 24 jam: tampilkan hari + jam + menit.
    const hours=hourTotal%24;
    const mins=minTotal%60;
    return dayTotal+' hari'+(hours ? ' '+hours+' jam' : '')+(mins ? ' '+mins+' menit' : '')+' lalu';
  }

  window.ipsrsUnblockLhi24h=async function(btn){
    const staffId=btn&&btn.getAttribute('data-lhi-unblock');
    const nama=btn&&btn.getAttribute('data-lhi-nama')||staffId;
    if(!staffId)return;
    if(!confirm('Buka blokir hak akses '+nama+'?\n\nPetugas wajib menginput minimal 1 LHI dalam 24 jam. Jika tidak, hak akses otomatis diblokir kembali.'))return;
    btn.disabled=true;
    try{
      const res=await authRun('apiAdminUnblockLhi',staffId);
      alert(res&&res.msg?res.msg:(res&&res.ok?'Blokir dibuka.':'Blokir gagal dibuka.'));
      IPSRS_ONLINE_LAST_SNAPSHOT='';
      await loadOnlineUsers();
    }catch(e){
      alert('Blokir gagal dibuka: '+(e&&e.message?e.message:e));
    }finally{ btn.disabled=false; }
  };

  // Keterangan kapan petugas terakhir menginput LHI (dasar hitungan hari ke-N, README Form Blok 2.2).
  // Keterangan di bawah nama pada kartu Monitoring Petugas: cukup peran, ditambah Seksi/Tim
  // bila memberi info baru. Contoh: "Petugas Shift" (bukan "SHIFT-02 · Petugas Shift · Shift"),
  // "Staf ME", "Kasie Kesling", "KA IPSRS". Permintaan KA IPSRS 08-12-2026.
  function staffRoleLine_(x){
    const role=String((x&&(x.role_label||x.role))||'').trim();
    const bidang=String((x&&x.bidang)||'').trim();
    if(!bidang||bidang.toLowerCase()==='semua'||role.toLowerCase().indexOf(bidang.toLowerCase())>=0)return role;
    return (role+' '+bidang).trim();
  }

  function lastLhiInputText_(value){
    const t=Date.parse(value||'');
    if(!Number.isFinite(t)) return 'Belum pernah input LHI';
    const tz={timeZone:'Asia/Jakarta'};
    // Format dd/mm/yyyy, Pukul jj:mm (WIB).
    const p=new Intl.DateTimeFormat('en-GB',{...tz,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t));
    const g=k=>(p.find(x=>x.type===k)||{}).value||'';
    return g('day')+'/'+g('month')+'/'+g('year')+', Pukul '+g('hour')+':'+g('minute');
  }

  async function loadOnlineUsers(){
    if(!CURRENT_SESSION) return;
    const box=document.getElementById('onlineUsersList'),meta=document.getElementById('onlineUsersMeta');
    if(!box||IPSRS_ONLINE_REQUEST_ACTIVE)return;
    IPSRS_ONLINE_REQUEST_ACTIVE=true;
    try{
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(new Date()),month=today.slice(0,7),monthLabel=new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date());
      const [onlineResult,lhiResult]=await Promise.all([authRun('apiGetOnlineUsers'),authRun('apiGetStaffMonitoring',month,today)]);
      if(!onlineResult||!onlineResult.ok)throw new Error((onlineResult&&onlineResult.msg)||'Gagal memuat status login.');
      if(!lhiResult||!lhiResult.ok)throw new Error((lhiResult&&lhiResult.msg)||'Gagal memuat monitoring LHI.');
      const rows=Array.isArray(onlineResult.data)?onlineResult.data:[],lhiRows=Array.isArray(lhiResult.data)?lhiResult.data:[];
      const lhiByStaff=new Map(lhiRows.map(x=>[String(x.staff_id||''),x]));
      const onlineCount=rows.filter(x=>x.online).length,done=lhiRows.filter(x=>x.status_hari_ini==='SUDAH_ISI').length,missing=lhiRows.filter(x=>x.status_hari_ini==='BELUM_ISI').length;
      if(meta)meta.innerText=onlineCount+' online dari '+rows.length+' petugas terpantau';
      const doneEl=document.getElementById('lhiTodaySummary'),missingEl=document.getElementById('lhiMissingSummary');
      if(doneEl)doneEl.innerText=done+' / '+lhiRows.length+' petugas';
      if(missingEl)missingEl.innerText=missing+' petugas';
      const snapshot=JSON.stringify(rows.map(x=>{const l=lhiByStaff.get(String(x.staff_id||''))||{};return [x.staff_id,x.nama,x.role,x.bidang,!!x.online,x.last_login_at,x.last_seen_at,x.last_login_device,l.status,l.status_hari_ini,l.laporan_hari_ini,l.total_transaksi_bulan_ini,l.sudah_isi_hari_bulan_ini,l.belum_isi_hari_bulan_ini,l.hari_tidak_isi_berturut_turut,l.ambang_blokir_7_hari,l.hari_ke,l.input_lhi_terakhir,l.belum_selesai,l.belum_selesai_hari]}));
      if(snapshot===IPSRS_ONLINE_LAST_SNAPSHOT)return;
      IPSRS_ONLINE_LAST_SNAPSHOT=snapshot;
      if(!rows.length){box.innerHTML=emptyStateHtml('Belum ada petugas terpantau.');return;}
      box.innerHTML=rows.map(x=>{
        const l=lhiByStaff.get(String(x.staff_id||''))||{},status=x.online?'ONLINE':'OFFLINE',device=x.last_login_device?escapeHtml(x.last_login_device):'-';
        const accountStatus=String(x.status||l.status||'').trim().toUpperCase();
        const loginAccessBadge=accountStatus==='DIBLOKIR_LHI_7_HARI'
          ? '<span style="display:inline-flex;align-items:center;padding:5px 11px;border-radius:999px;background:#FEE2E2;color:#B91C1C;font-size:12px;font-weight:800;white-space:nowrap">AKUN DIBLOKIR</span>'
          : (accountStatus==='AKTIF'
            ? '<span style="display:inline-flex;align-items:center;padding:5px 11px;border-radius:999px;background:#DCFCE7;color:#15803D;font-size:12px;font-weight:800;white-space:nowrap">AKUN AKTIF</span>'
            : '');
        const initials=String(x.nama||x.staff_id||'?').trim().split(/\\s+/).slice(0,2).map(part=>part.charAt(0)).join('').toUpperCase();
        const todayCount=Number(l.laporan_hari_ini||0),todayStatus=l.status_hari_ini==='SUDAH_ISI'?'<span class="lhi-done">Total '+todayCount+' LHI</span>':(l.status_hari_ini==='BELUM_TERJADI'?'BELUM TERJADI':(l.status_hari_ini==='BELUM_ISI_JATAH_LIBUR'?'<span>Total 0 LHI</span><small class="online-lhi-note">Masih dalam jatah libur</small>':'<span class="lhi-missing">Total 0 LHI</span>'));
        const streak=Number(l.hari_tidak_isi_berturut_turut||0);
        const effectiveStreak=(l.hari_ke!==undefined&&l.hari_ke!==null)?Number(l.hari_ke||0):streak+(l.status_hari_ini==='BELUM_ISI'?1:0);
        const blocked=String(l.status||'').toUpperCase()==='DIBLOKIR_LHI_7_HARI'||!!l.akses_diblokir||effectiveStreak>7;
        const canUnblockLhi=accountStatus==='DIBLOKIR_LHI_7_HARI'&&CURRENT_SESSION&&String(CURRENT_SESSION.role||'').toUpperCase()==='KA_IPSRS'&&String(CURRENT_SESSION.staff_id||'')!==String(x.staff_id||'');
        const unblockLhiButton=canUnblockLhi?'<button type="button" data-lhi-unblock="'+escapeHtml(x.staff_id)+'" data-lhi-nama="'+escapeHtml(x.nama)+'" onclick="window.ipsrsUnblockLhi24h&&window.ipsrsUnblockLhi24h(this)" style="margin-left:8px;padding:5px 11px;border-radius:999px;border:1px solid #B91C1C;background:#fff;color:#B91C1C;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap">Buka blokir 24 jam</button>':'';
        const unblockUntilBadge=(l.buka_blokir_sampai&&accountStatus!=='DIBLOKIR_LHI_7_HARI')?'<span style="display:inline-flex;align-items:center;margin-left:8px;padding:5px 11px;border-radius:999px;background:#FEF3C7;color:#92400E;font-size:12px;font-weight:800;white-space:nowrap">WAJIB INPUT LHI s.d. '+escapeHtml(new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(l.buka_blokir_sampai)))+' WIB</span>':'';
        const cardColor=effectiveStreak>7?'lhi-streak-over-7':(effectiveStreak>=4?'lhi-streak-4-7':(effectiveStreak>=1?'lhi-streak-1-3':'lhi-streak-0'));
        return '<article class="online-user-card '+cardColor+'">'
          +'<div class="online-user-main"><div title="'+(x.online?'ONLINE':'OFFLINE')+'" style="width:58px;height:58px;flex:0 0 58px;border-radius:18px;background:'+(x.online?'#DCFCE7':'#F1F5F9')+';display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;box-sizing:border-box"><span style="font-size:9px;line-height:12px;font-weight:800;letter-spacing:.25px;color:'+(x.online?'#15803D':'#64748B')+'">'+(x.online?'ONLINE':'OFFLINE')+'</span><span style="font-size:25px;line-height:28px;font-weight:800;color:'+(x.online?'#15803D':'#475569')+'">'+escapeHtml(initials)+'</span></div><div class="online-identity"><div class="online-name">'+escapeHtml(x.nama)+'</div><div class="online-meta">'+escapeHtml(staffRoleLine_(x))+'</div></div></div>'
          +'<div class="online-badges'+((unblockLhiButton||unblockUntilBadge)?' has-action':'')+'" style="display:flex;align-items:center;justify-content:flex-end;flex-shrink:0;padding-top:7px">'
          +loginAccessBadge+unblockLhiButton+unblockUntilBadge
          +'</div>'
          +'<div class="online-lhi"><div class="online-lhi-title">MONITORING PENGISIAN LHI · '+escapeHtml(monthLabel)+'</div><div class="online-lhi-grid">'
          +'<div class="online-lhi-item online-lhi-today"><b>Isi LHI hari ini</b><span>'+todayStatus+'</span></div>'
          +'<div class="online-lhi-item online-lhi-today"><b>Isi LHI bulan ini</b><span class="lhi-done">Total '+Number(l.total_transaksi_bulan_ini||0)+' LHI</span></div>'
          +'<div class="online-lhi-item online-lhi-today"><b>Belum selesai</b><span class="'+(Number(l.belum_selesai||0)?'lhi-missing':'lhi-done')+'">'+Number(l.belum_selesai||0)+' laporan</span>'+(Number(l.belum_selesai||0)?'<small class="online-lhi-note">Paling lama '+Number(l.belum_selesai_hari||0)+' hari</small>':'')+'</div>'
          +'<div class="online-lhi-item"><b>Input LHI Terakhir</b><span>'+escapeHtml(lastLhiInputText_(l.input_lhi_terakhir))+'</span><span class="online-lhi-day '+(effectiveStreak>=4?'lhi-missing':'')+'">Hari ke-'+effectiveStreak+'/7 (7 hari blokir)'+(blocked?', sudah melewati batas blokir':'')+'</span></div>'
          +'</div></div>'
          +'<div class="online-details"><div class="online-detail"><b>Login terakhir</b>'+formatLoginDateTime_(x.last_login_at)+'</div><div class="online-detail"><b>Aktivitas terakhir</b><span class="online-last-activity">'+formatLastSeen_(x.last_seen_at)+'</span></div><div class="online-detail online-detail-device"><b>Perangkat / browser</b><span class="device-text" title="'+device+'">'+device+'</span></div></div></article>';
      }).join('');
    }catch(e){if(meta)meta.innerText='Gagal memuat monitoring: '+String(e&&e.message||e);}
    finally{IPSRS_ONLINE_REQUEST_ACTIVE=false;}
  }

  function stopOnlineRefresh_(){
    if(IPSRS_ONLINE_REFRESH_TIMER){ clearInterval(IPSRS_ONLINE_REFRESH_TIMER); IPSRS_ONLINE_REFRESH_TIMER=null; }
  }

  // Sama dengan perilaku lama di goPage: muat saat halaman dibuka, segarkan tiap 30 detik
  // selama halaman aktif, dan hentikan saat pindah ke halaman lain.
  IPSRS.hooks.extend('goPage', function(next, name, preserveInputMode){
    const result = next(name, preserveInputMode);
    if(name === 'online'){
      if(!CURRENT_SESSION) return result;
      loadOnlineUsers();
      if(IPSRS_ONLINE_REFRESH_TIMER) clearInterval(IPSRS_ONLINE_REFRESH_TIMER);
      IPSRS_ONLINE_REFRESH_TIMER=setInterval(()=>{ if(CURRENT_SESSION && document.getElementById('page-online')?.classList.contains('active')) loadOnlineUsers(); },30000);
    }else{
      stopOnlineRefresh_();
    }
    return result;
  }, 'monitoring-petugas');
})();
