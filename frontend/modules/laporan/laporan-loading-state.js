/* Modul LAPORAN: jendela penanda muat (ikon kilat dan penghitung detik) untuk keempat subtab Laporan:
 * Laporan Saya, Monitoring Harian, Rekap Bulanan, Daftar Laporan. Gayanya ada di laporan.css
 * (#ipsrsLaporanLoadingOverlay). Tidak memanggil server sendiri.
 */
(function(){
  'use strict';

  var OVERLAY_ID='ipsrsLaporanLoadingOverlay';
  var activeName='';
  var safetyTimer=null;
  var loadingTimer=null;
  var loadingStartedAt=0;

  function el(id){ return document.getElementById(id); }

  var labels={
    saya:['Memuat Laporan Saya','Mohon tunggu, sistem sedang mengambil data laporan Anda.'],
    monitoring:['Memuat Monitoring Harian','Mohon tunggu, sistem sedang mengambil data monitoring.'],
    rekap:['Memuat Rekap Bulanan','Mohon tunggu, sistem sedang mengambil rekap laporan.'],
    daftar:['Memuat Daftar Laporan','Mohon tunggu, sistem sedang mengambil daftar laporan.']
  };

  function getOverlay(){ return el(OVERLAY_ID); }

  function startTimer(){
    loadingStartedAt=Date.now();
    if(loadingTimer) clearInterval(loadingTimer);
    loadingTimer=setInterval(function(){
      var timerEl=el('ipsrsLoadingTimer');
      if(!timerEl) return;
      var seconds=(Date.now()-loadingStartedAt)/1000;
      timerEl.textContent=seconds.toFixed(1).replace('.',',')+' detik';
    },250);
  }

  function stopTimer(){
    if(loadingTimer){
      clearInterval(loadingTimer);
      loadingTimer=null;
    }
    loadingStartedAt=0;
  }


  function show(name){
    if(!labels[name]) return;
    activeName=name;
    var old=getOverlay();
    if(old) old.remove();
    var o=document.createElement('div');
    o.id=OVERLAY_ID;
    o.setAttribute('role','status');
    o.setAttribute('aria-live','polite');
    var modelClass=name==='saya'?'ipsrs-loading-model-1':(name==='monitoring'?'ipsrs-loading-model-2':(name==='rekap'?'ipsrs-loading-model-3':'ipsrs-loading-model-4'));
    var visual=name==='saya'
      ?'<div class="ipsrs-loading-spinner" aria-hidden="true"><div class="ipsrs-lightning-ring"></div><div class="ipsrs-lightning-ring2"></div><div class="ipsrs-lightning">⚡</div></div>'
      :(name==='monitoring'
        ?'<div class="ipsrs-loading-spinner" aria-hidden="true"><div class="ipsrs-electric-arc"></div><div class="ipsrs-electric-arc2"></div><div class="ipsrs-electric-arc3"></div><div class="ipsrs-lightning">⚡</div></div>'
        :(name==='rekap'
          ?'<div class="ipsrs-loading-spinner" aria-hidden="true"><div class="ipsrs-charge-ring"></div><div class="ipsrs-lightning">⚡</div></div>'
          :'<div class="ipsrs-loading-spinner" aria-hidden="true"><div class="ipsrs-neon-bolt">⚡</div></div>'));
    o.innerHTML='<div class="ipsrs-loading-box '+modelClass+'">'+visual
      +'<div class="ipsrs-loading-timer" id="ipsrsLoadingTimer">0,0 detik</div>'
      +'<div class="ipsrs-loading-title">'+escapeHtml(labels[name][0])+'</div>'
      +'<div class="ipsrs-loading-detail">'+escapeHtml(labels[name][1])+'</div>'
      +'</div>';
    document.body.appendChild(o);
    startTimer();

    if(safetyTimer) clearTimeout(safetyTimer);
    safetyTimer=setTimeout(function(){
      if(getOverlay()) clear();
    },30000);
  }

  function clear(){
    var o=getOverlay();
    if(o) o.remove();
    if(safetyTimer){ clearTimeout(safetyTimer); safetyTimer=null; }
    stopTimer();
    activeName='';
  }

  function showError(name,message){
    stopTimer();
    var old=getOverlay();
    if(old) old.remove();
    var o=document.createElement('div');
    o.id=OVERLAY_ID;
    o.setAttribute('role','alert');
    o.innerHTML='<div class="ipsrs-loading-box ipsrs-loading-error">'
      +'<div class="ipsrs-loading-title">Gagal memuat data</div>'
      +'<div class="ipsrs-loading-detail">'+escapeHtml(message||'Silakan coba lagi.')+'</div>'
      +'</div>';
    document.body.appendChild(o);
    if(safetyTimer) clearTimeout(safetyTimer);
    safetyTimer=setTimeout(clear,3500);
  }

  // Subtab yang sedang dimuat mengikuti keadaan navigasi Laporan, sama dengan pemuatnya.
  function currentReportTab(){
    return getActiveLaporanMode_() === 'daftar' ? 'daftar' : 'saya';
  }

  // Penanda muat dipasang lewat jalur resmi core/hooks.js (tidak menimpa fungsi modul lain).
  function loadingExtension(resolveName){
    return function(next){
      var args=Array.prototype.slice.call(arguments,1);
      var name=(typeof resolveName==='function') ? resolveName() : resolveName;
      show(name);
      try{
        var result=next.apply(this,args);
        if(result && typeof result.then==='function'){
          return result.then(function(v){
            clear();
            return v;
          },function(err){
            showError(name,err&&err.message?err.message:'Server tidak dapat dihubungi.');
            throw err;
          });
        }
        clear();
        return result;
      }catch(err){
        showError(name,err&&err.message?err.message:'Terjadi kesalahan.');
        throw err;
      }
    };
  }

  var loadingExtensionsInstalled=false;
  function installLoadingExtensions(){
    if(loadingExtensionsInstalled) return;
    loadingExtensionsInstalled=true;
    IPSRS.hooks.extend('loadReportsBySelectedMonth',loadingExtension(currentReportTab),'laporan');
    IPSRS.hooks.extend('loadStaffMonitoring',loadingExtension('monitoring'),'laporan');
    IPSRS.hooks.extend('loadMonthlyRecap',loadingExtension('rekap'),'laporan');
  }

  // Penanda pemasangan cukup milik modul ini (dulu nama global window.__ipsrsLaporanNavigationLoadingV1).
  var navigasiTerpasang_=false;
  function laporanLoadingInstall(){

    /* Request-level loader: dipertahankan untuk operasi data. */
    installLoadingExtensions();

    /* Navigation-level loader: tampil walaupun data sudah cached. */
    if(!navigasiTerpasang_){
      navigasiTerpasang_=true;
      window.__ipsrsLaporanNavigationStart=function(name){
        if(labels[name]) show(name);
      };
      window.__ipsrsLaporanNavigationDone=function(){
        clear();
      };
    }

    window.__ipsrsShowLaporanLoading=show;
    window.__ipsrsClearLaporanLoading=clear;
    window.__ipsrsLaporanLoadingError=showError;
  }

  function laporanLoadingBoot(){
    laporanLoadingInstall();
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',laporanLoadingBoot); else laporanLoadingBoot();
})();
