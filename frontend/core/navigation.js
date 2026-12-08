/*
 * Inti navigasi: identitas pengguna, menu pengguna, heartbeat, Petugas Online, goPage.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // IDENTITY / SIDEBAR / NAVIGASI
  // ============================================================
  function roleContextLabel(session){
    const roleLabel = ROLE_LABELS_CLIENT[session.role] || session.role;
    if(session.role === 'KASIE' || session.role === 'STAF') return roleLabel + ' \u00b7 ' + (session.bidang||'-');
    // (P1 §3.6) session.shift tidak pernah ada di backend (SESSIONS tanpa
    // kolom shift, lihat Config.js/Auth.js) -- untuk PETUGAS_SHIFT tampilkan
    // Bidang saja, sama seperti KASIE/STAF, alih-alih field shift yang selalu
    // kosong.
    if(session.role === 'PETUGAS_SHIFT') return roleLabel + ' \u00b7 ' + (session.bidang||'-');
    return roleLabel;
  }

  function applyIdentityToUI(){
    if(!CURRENT_SESSION) return;
    const nama = CURRENT_SESSION.nama || CURRENT_SESSION.username;
    const meta = (CURRENT_SESSION.staff_id||'-') + ' \u2022 ' + roleContextLabel(CURRENT_SESSION);
    document.getElementById('sbIdentityNama').innerText = nama;
    document.getElementById('sbIdentityNamaMenu').innerText = nama;
    document.getElementById('sbIdentityMeta').innerText = meta;
    document.getElementById('mobileIdentityChip').innerText = CURRENT_SESSION.staff_id || nama;
    document.getElementById('inputIdentityPill').innerText = nama + ' \u00b7 ' + roleContextLabel(CURRENT_SESSION);
    document.querySelectorAll('.readonlyPetugas').forEach(el => { el.value = nama; });

    // Prinsip baru: SEMUA peran bisa melihat semua laporan & panel filter petugas.
    document.getElementById('adminStaffPanel').classList.remove('hidden');
    document.getElementById('dashStaffFilterWrap').classList.remove('hidden');
    document.getElementById('dashStaffCard').classList.remove('hidden');

    // Default Daftar Laporan = semua petugas.
    // Pengguna tetap dapat memilih petugas tertentu melalui dropdown.
    adminSelectedStaffId = '';
    const pill = document.getElementById('adminStaffActivePill');
    if(pill) pill.innerText = 'Menampilkan: Semua Petugas';

    const onlineNav=document.getElementById('nav-online-users');
    if(onlineNav) onlineNav.classList.remove('hidden');
  }

  function canEditReport(){ return IPSRS.hooks.invoke('canEditReport', canEditReport__core, this, arguments); }
  function canEditReport__core(report){
    if(!CURRENT_SESSION || !report) return false;

    // Frontend hanya menentukan apakah UI menampilkan kontrol EDIT.
    // Otorisasi final tetap di backend (apiGetReportById / apiUpdateReport).
    if(CURRENT_SESSION.role === 'KA_IPSRS') return true;

    const ownerId = String(
      report.StaffID ??
      report.staff_id ??
      report.StaffIDSnapshot ??
      report.staff_id_snapshot ??
      ''
    ).trim();

    if(ownerId && ownerId === String(CURRENT_SESSION.staff_id||'').trim()) return true;

    // ADMINISTRASI_EDIT adalah setting server-side. Jika backend mengirim
    // CanEdit=true, gunakan nilai tersebut agar UI tidak berbeda dengan server.
    if(report.CanEdit === true || report.canEdit === true) return true;

    // Delegated permission juga diputuskan server. Jangan menebak dari role.
    return false;
  }

  function toggleUserMenu(){
    const menu = document.getElementById('userMenu');
    const backdrop = document.getElementById('userMenuBackdrop');
    const show = !menu.classList.contains('show');
    menu.classList.toggle('show', show);
    backdrop.classList.toggle('show', show);
  }
  function closeUserMenu(){
    document.getElementById('userMenu').classList.remove('show');
    document.getElementById('userMenuBackdrop').classList.remove('show');
  }

  const PAGE_TITLES = { dashboard:'Dashboard', input:'Input Laporan', laporan:'Laporan', online:'Aktivitas Petugas' };

  function stopIpsrsHeartbeat_(){
    if(IPSRS_HEARTBEAT_TIMER){ clearInterval(IPSRS_HEARTBEAT_TIMER); IPSRS_HEARTBEAT_TIMER=null; }
  }

  function startIpsrsHeartbeat_(){
    stopIpsrsHeartbeat_();
    if(!CURRENT_SESSION) return;
    const beat=()=>{ if(CURRENT_SESSION) authRun('apiHeartbeat').catch(()=>{}); };
    beat();
    IPSRS_HEARTBEAT_TIMER=setInterval(beat,60000);
  }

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

  function openDashboardUnfinishedReports(){
    // Dashboard -> Laporan -> Daftar Laporan:
    // tampilkan seluruh laporan dalam scope hak akses user, lalu filter
    // status "Belum Selesai". Laporan Saya tetap khusus laporan user login.
    window.__IPSRS_DASHBOARD_UNFINISHED_DRILLDOWN = true;
    window.__IPSRS_DASHBOARD_UNFINISHED_TARGET = 'daftar';
    goPage('laporan');
  }

  function ensureDeferredPageReady_(name, timeoutMs){
    const pageId='page-'+String(name||'').trim();
    const existing=document.getElementById(pageId);
    if(existing) return Promise.resolve(true);

    const readyMap=window.__ipsrsPageReady || {};
    const ready=readyMap[name];
    if(!ready || typeof ready.then!=='function'){
      return Promise.resolve(!!document.getElementById(pageId));
    }

    const timeout=Number(timeoutMs)||10000;
    let timer=null;
    const timeoutPromise=new Promise(resolve=>{
      timer=setTimeout(()=>resolve(false),timeout);
    });

    return Promise.race([
      Promise.resolve(ready).then(()=>!!document.getElementById(pageId)).catch(err=>{
        console.error('[IPSRS_PAGE_MOUNT]',name,err);
        return false;
      }),
      timeoutPromise
    ]).then(ok=>{
      if(timer) clearTimeout(timer);
      return ok;
    });
  }

  function showDeferredPageError_(name){
    const label=String(name||'').toLowerCase()==='laporan'?'Laporan':(String(name||'').toLowerCase()==='online'?'Petugas Online':'halaman');
    try{
      if(label==='Laporan' && typeof window.__ipsrsLaporanLoadingError==='function'){
        window.__ipsrsLaporanLoadingError('saya','Halaman Laporan belum siap. Silakan coba lagi.');
        return;
      }
    }catch(_e){}
    console.error('[IPSRS_PAGE_MOUNT] timeout:',name);
  }

  function goPage(){ return IPSRS.hooks.invoke('goPage', goPage__core, this, arguments); }
  function goPage__core(name, preserveInputMode){
    // Deferred pages harus siap sebelum navigasi dijalankan.
    // Ini mencegah race condition: user dapat menekan menu Laporan/Dashboard
    // sebelum fragment HTML selesai di-mount. Tanpa guard ini, getElementById()
    // bernilai null dan seluruh area aplikasi dapat terlihat kosong.
    const deferredNames=new Set(['dashboard','laporan','online']);
    if(deferredNames.has(String(name||'')) && !document.getElementById('page-'+name)){
      const waitName=String(name);
      if(waitName==='laporan' && typeof window.__ipsrsShowLaporanLoading==='function'){
        try{ window.__ipsrsShowLaporanLoading('saya'); }catch(_e){}
      }
      return ensureDeferredPageReady_(waitName,10000).then(function(ready){
        if(!ready){
          if(waitName==='laporan' && typeof window.__ipsrsClearLaporanLoading==='function'){
            try{ window.__ipsrsClearLaporanLoading(); }catch(_e){}
          }
          showDeferredPageError_(waitName);
          return false;
        }
        if(waitName==='laporan' && typeof window.__ipsrsClearLaporanLoading==='function'){
          try{ window.__ipsrsClearLaporanLoading(); }catch(_e){}
        }
        return goPage(waitName,preserveInputMode);
      });
    }

    // Simpan status halaman SEBELUM class active dihapus.
    // Jika dicek setelah navigasi, page-laporan sudah tidak active sehingga
    // invalidasi state Laporan tidak pernah berjalan.
    const wasLaporanActive = document.getElementById('page-laporan')?.classList.contains('active') === true;

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + name).classList.add('active');
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === name));
    closeUserMenu();

    // Klik menu Form Input biasa selalu membuka mode CREATE baru.
    // Edit memanggil goPage('input', true) agar data laporan tetap terisi.
    if(name === 'input' && !preserveInputMode){
      startCreateReportForm(true);

      // Kategori memakai select tersembunyi + trigger teks terpisah.
      // Setiap kembali ke Form Input dalam mode CREATE, reset nilai internal
      // DAN label picker yang terlihat. Ini mencakup navigasi dari menu lain,
      // bukan hanya reset setelah laporan berhasil disimpan.
      const kategori = document.getElementById('Kategori');
      if(kategori) kategori.value = '';
      const kategoriText = document.getElementById('KategoriModalTriggerText');
      if(kategoriText) kategoriText.textContent = 'Pilih kategori…';
      const kategoriTrigger = document.getElementById('KategoriModalTrigger');
      if(kategoriTrigger) kategoriTrigger.setAttribute('aria-expanded','false');

      const area = document.getElementById('AreaKerja');
      if(area) area.value = '';
      const areaPicker = document.getElementById('areaKerjaPicker');
      const areaPickerValue = areaPicker ? areaPicker.querySelector('.area-picker-value') : null;
      if(areaPickerValue) areaPickerValue.textContent = 'Pilih area kerja…';

      // Pastikan opsi Item ikut di-reset setelah Area Kerja dikosongkan.
      if(typeof refreshItemOptions === 'function') refreshItemOptions();
      if(typeof syncKategoriPicker_ === 'function') syncKategoriPicker_();
      if(typeof syncAreaKerjaPicker_ === 'function') syncAreaKerjaPicker_();

      // Setiap membuka Form Input dari menu utama selalu kembali ke
      // BAGIAN AWAL/HEADER FORM, bukan posisi scroll terakhir.
      const resetInputScrollTop = function(){
        const content = document.querySelector('.content');
        if(!content) return;
        try{ content.scrollTo({top:0, behavior:'auto'}); }
        catch(_e){ content.scrollTop = 0; }
      };

      resetInputScrollTop();
      setTimeout(resetInputScrollTop, 80);
      setTimeout(resetInputScrollTop, 250);
    }
    if(name !== 'dashboard'){
      // Batalkan secara logis request Dashboard yang masih berjalan agar
      // response lama tidak menulis kembali ke DOM setelah pindah halaman.
      window.__ipsrsDashboardLoadSeq = (window.__ipsrsDashboardLoadSeq || 0) + 1;
    }

    // Laporan adalah SPA/soft-navigation dan panel "Laporan Saya" serta
    // "Daftar Laporan" sengaja memakai DOM yang sama. Karena rawData juga
    // merupakan state bersama, cache "sudah pernah dimuat" tidak boleh
    // dipertahankan setelah meninggalkan halaman Laporan: jika tidak,
    // Dashboard/fitur lain dapat meninggalkan rawData lama (mis. 309) dan
    // saat kembali ke Laporan Saya loader tidak berjalan lagi.
    //
    // Invalidasi dilakukan HANYA saat benar-benar meninggalkan halaman Laporan.
    // Saat berpindah antar-subtab di dalam Laporan, cache tetap dipakai.
    const leavingLaporan = name !== 'laporan' && wasLaporanActive;
    if(leavingLaporan){
      _laporanSubTabLoaded.monitoring = false;
      _laporanSubTabLoaded.rekap = false;
      _laporanSubTabLoaded.daftar = false;
      _laporanSubTabLoaded.saya = false;
      // Request lama tidak boleh membuat sub-tab tetap dianggap "sedang loading".
      // Saat kembali ke Laporan, request baru wajib boleh dimulai.
      _laporanSubTabLoading.monitoring = false;
      _laporanSubTabLoading.rekap = false;
      _laporanSubTabLoading.daftar = false;
      _laporanSubTabLoading.saya = false;
      _laporanNeedsRefresh = true;

      // Invalidasi response Laporan yang masih berjalan agar tidak boleh
      // menulis rawData setelah user sudah berada di halaman lain.
      window.__IPSRS_LAPORAN_REQUEST_SEQ =
        (Number(window.__IPSRS_LAPORAN_REQUEST_SEQ) || 0) + 1;
      rawData = [];
      // laporan-fast-v2 memiliki cache response tersendiri. Hapus juga agar
      // tidak ada hasil mode Daftar yang dapat terbawa ke Laporan Saya.
      if(typeof window.__invalidateLaporanFastCache === 'function'){
        window.__invalidateLaporanFastCache();
      }
    }
    if(name === 'dashboard'){
      // Setiap kembali ke Dashboard, filter petugas Dashboard selalu kembali
      // ke "Semua Petugas". Bulan Dashboard tetap dipertahankan.
      const dashStaff = document.getElementById('DashStaff');
      if(dashStaff) dashStaff.value = '';

      // Filter dari seluruh halaman Laporan juga dibersihkan saat user pindah
      // ke Dashboard. Tidak menyentuh pilihan periode (bulan/tanggal).
      resetLaporanFilterControls_();

      // Muat daftar petugas secara lazy saat Dashboard pertama kali dibuka.
      // Tidak menambah beban login; request hanya dijalankan sekali per sesi.
      loadAdminStaffListIfNeeded();
      // Dashboard tetap boleh mulai memuat KPI tanpa menunggu dropdown selesai.
      // Keduanya berjalan paralel agar perpindahan halaman tetap cepat.
      resetLaporanUnfinishedState();
      const statusFilter = document.getElementById('FilterStatus');
      if(statusFilter && statusFilter.value === '__BELUM_SELESAI__') statusFilter.value = '';
      loadDashboard();
    }
    if(name === 'laporan'){
      // Setiap masuk ke menu Laporan dari menu utama harus membuka Laporan Saya.
      // Jangan membaca .sub-tab.active lama: pada SPA, DOM/state tab sebelumnya
      // tetap hidup dan dapat membawa mode Daftar (309) ke Laporan Saya.
      // Drill-down Dashboard adalah satu-satunya pengecualian yang sengaja
      // membuka Daftar Laporan.
      // Siklus data baru dibuat setiap kali masuk dari menu utama.
      // Ini memutus seluruh state bersama rawData dari kunjungan sebelumnya.
      resetLaporanSubTabCache();
      _laporanPageInitialized = true;

      // Setiap kembali ke menu Laporan, reset card + FilterBulan ke bulan berjalan.
      // Fragment Laporan tetap terpasang pada SPA, jadi inisialisasi fragment
      // saja tidak cukup untuk menangani kunjungan berikutnya.
      buildMonthOptions();
    }
    if(name === 'online'){
      if(!CURRENT_SESSION) return;
      // Refresh pertama: hanya load data; fungsi sendiri menjaga DOM agar tidak flicker.
      loadOnlineUsers();
      if(IPSRS_ONLINE_REFRESH_TIMER) clearInterval(IPSRS_ONLINE_REFRESH_TIMER);
      IPSRS_ONLINE_REFRESH_TIMER=setInterval(()=>{ if(CURRENT_SESSION && document.getElementById('page-online')?.classList.contains('active')) loadOnlineUsers(); },30000);
    }else if(IPSRS_ONLINE_REFRESH_TIMER){
      clearInterval(IPSRS_ONLINE_REFRESH_TIMER);
      IPSRS_ONLINE_REFRESH_TIMER=null;
    }
  }
