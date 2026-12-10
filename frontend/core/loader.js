/*
 * Pemuat aplikasi LHI. Membaca daftar resmi di core/manifest.js, mengunduh semua file
 * secara paralel (preload), lalu menjalankannya berurutan. Halaman Dashboard, Laporan,
 * dan Online dipasang tertunda; navigasi menunggu window.__ipsrsPageReady (app.js).
 */
(async function(){
  const manifest = window.IPSRS_MANIFEST;
  if(!manifest){ console.error('[IPSRS_LOADER] core/manifest.js belum dimuat'); return; }
  const initialMounts = manifest.pages.initial;
  const deferredMounts = manifest.pages.deferred;

  window.__ipsrsPageReady = window.__ipsrsPageReady || {};
  window.__ipsrsPageReady.dashboard = null;
  window.__ipsrsPageReady.laporan = null;
  window.__ipsrsPageReady.online = null;

  // Mulai unduh semua script secara paralel; urutan eksekusi tetap dikendalikan di bawah.
  manifest.scripts.concat(manifest.optional).forEach(function(entry){
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'script';
    link.href = entry.src;
    if(/^https:/.test(entry.src)) link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  });

  async function fragment(id,url){
    const el=document.getElementById(id);
    if(!el) throw new Error('Mount point not found: '+id);
    const r=await fetch(url,{cache:'no-store'});
    if(!r.ok) throw new Error('Gagal memuat '+url+' ('+r.status+')');
    el.outerHTML=await r.text();
    const mounted=document.getElementById(id);
    const pageName=id.replace(/^page-/,'');
    const activeNav=document.querySelector('.nav-item.active');
    if(mounted&&mounted.classList.contains('page')&&activeNav&&activeNav.dataset.page===pageName) mounted.classList.add('active');
    if(pageName==='laporan'&&typeof window.buildMonthOptions==='function'){
      try{ window.buildMonthOptions(); }catch(e){ console.warn('[IPSRS_MONTH_PICKER]',e); }
    }
    return true;
  }

  // integrity (SRI) dipakai untuk pustaka dari CDN: browser menolak file yang isinya tidak sama persis (R20).
  function script(src, integrity){
    return new Promise(function(resolve,reject){
      const s=document.createElement('script');
      if(integrity){ s.integrity=integrity; s.crossOrigin='anonymous'; }
      s.src=src;
      s.onload=resolve;
      s.onerror=function(){ reject(new Error('Gagal memuat '+src)); };
      document.body.appendChild(s);
    });
  }

  // Pagar kegagalan modul (10-12-2026): file inti wajib termuat, karena tanpa inti aplikasi tidak bisa jalan.
  // File modul yang gagal diunduh atau error saat dijalankan dicatat di IPSRS.modulGagal lalu dilewati,
  // sehingga modul lain dan aplikasi tetap berjalan.
  const IPSRS = window.IPSRS = window.IPSRS || {};
  IPSRS.modulGagal = IPSRS.modulGagal || [];
  function catatGagal(entry, alasan){
    IPSRS.modulGagal.push({ modul: entry.module || entry.tag || '-', file: entry.src, alasan: String(alasan && alasan.message || alasan) });
    console.error('[IPSRS_MODUL_GAGAL] Modul '+(entry.module || entry.tag)+' dilewati: '+entry.src, alasan);
  }
  function entriDariFile(url){
    if(!url) return null;
    const semua = manifest.scripts.concat(manifest.optional);
    for(const entry of semua){ if(url.indexOf(entry.src.split('?')[0]) !== -1) return entry; }
    return null;
  }
  window.addEventListener('error', function(ev){
    const entry = entriDariFile(ev && ev.filename);
    if(entry && entry.module !== 'core') catatGagal(entry, ev.error || ev.message);
  });

  try{
    await Promise.all(Object.entries(initialMounts).map(function(pair){ return fragment(pair[0],pair[1]); }));
    for(const entry of manifest.scripts){
      if(entry.module === 'core'){ await script(entry.src, entry.integrity); continue; }
      await script(entry.src, entry.integrity).catch(function(e){ catatGagal(entry, e); });
    }
    window.__ipsrsPageReady.dashboard = fragment('page-dashboard', deferredMounts['page-dashboard']);
    window.__ipsrsPageReady.laporan = fragment('page-laporan', deferredMounts['page-laporan']);
    window.__ipsrsPageReady.online = fragment('page-online', deferredMounts['page-online']);
    for(const entry of manifest.optional){
      await script(entry.src).catch(function(e){ catatGagal(entry, e); });
    }
    Promise.all([window.__ipsrsPageReady.dashboard, window.__ipsrsPageReady.laporan, window.__ipsrsPageReady.online])
      .catch(function(e){ console.warn('Deferred page load:',e); });
    window.__ipsrsChartReady = script(manifest.chart.src, manifest.chart.integrity).catch(function(e){ console.warn('Deferred Chart.js load:', e); throw e; });
  }catch(e){
    console.error(e);
    const t=document.querySelector('.auth-loading-text');
    if(t) t.textContent='Gagal memuat aplikasi. Silakan muat ulang halaman.';
  }
})();
