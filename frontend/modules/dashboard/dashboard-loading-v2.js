/*
 * Modul DASHBOARD: layar memuat Dashboard (overlay dan penghitung waktu).
 * Menjamin Page_Dashboard siap lalu langsung meneruskan navigasi.
 * Chart.js dimuat paralel oleh core/loader.js sehingga tidak lagi menjadi
 * gerbang sebelum request Dashboard dimulai.
 * Tidak mengubah logika data Dashboard.
 */
(function(){
  'use strict';

  let hideTimer = null;
  let navigationBusy = false;
  let activeLoadSeq = 0;
  let dashboardTimerInterval = null;
  let dashboardTimerStartedAt = 0;

  function ensureOverlay(){
    let overlay = document.getElementById('dashboardLoadingOverlay');
    if(overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'dashboardLoadingOverlay';
    overlay.setAttribute('role','status');
    overlay.setAttribute('aria-live','polite');
    overlay.innerHTML = '<div class="dashboard-loading-card"><div class="dashboard-loading-spinner" aria-hidden="true"></div><div class="dashboard-loading-title">Memuat Dashboard</div><div class="dashboard-loading-text" id="dashboardLoadingText">Menyiapkan dashboard...</div><div class="dashboard-loading-duration" id="dashboardLoadingDuration" hidden aria-hidden="true">⏱ 0,0 detik</div></div>';

    // Audit X4 (10-12-2026): gaya layar memuat Dashboard ada di modules/dashboard/dashboard.css.
    document.body.appendChild(overlay);
    return overlay;
  }

  function setText(text){
    const el = document.getElementById('dashboardLoadingText');
    if(el) el.textContent = text;
  }

  function stopDashboardTimer_(){
    if(dashboardTimerInterval){
      clearInterval(dashboardTimerInterval);
      dashboardTimerInterval = null;
    }
  }

  function startDashboardTimer_(){
    stopDashboardTimer_();
    const el = document.getElementById('dashboardLoadingDuration');
    if(!el) return;
    el.hidden = false;
    el.setAttribute('aria-hidden','false');
    dashboardTimerStartedAt = performance.now();
    el.textContent = '⏱ 0,0 detik';
    dashboardTimerInterval = setInterval(function(){
      const seconds = (performance.now() - dashboardTimerStartedAt) / 1000;
      el.textContent = '⏱ ' + seconds.toFixed(1).replace('.',',') + ' detik';
    }, 100);
  }

  function showLoading(text, seq){
    navigationBusy = true;
    activeLoadSeq = seq == null ? activeLoadSeq : seq;
    if(hideTimer) clearTimeout(hideTimer);
    setText(text || 'Menyiapkan dashboard...');
    ensureOverlay().classList.add('show');
    startDashboardTimer_();
  }

  function hideLoading(){
    stopDashboardTimer_();
    navigationBusy = false;
    if(hideTimer) clearTimeout(hideTimer);
    const overlay = document.getElementById('dashboardLoadingOverlay');
    if(overlay) overlay.classList.remove('show');
  }

  function showDashboardError_(text, seq){
    if(seq != null && seq !== activeLoadSeq) return;
    stopDashboardTimer_();
    navigationBusy = false;
    if(hideTimer) clearTimeout(hideTimer);
    setText(text || 'Gagal memuat Dashboard.');
    ensureOverlay().classList.add('show');
    hideTimer = setTimeout(hideLoading, 1800);
  }

  function dashboardDomReady(){
    return !!(
      document.getElementById('DashBulan') &&
      document.getElementById('DashStaff') &&
      document.getElementById('statPetugasAktif') &&
      document.getElementById('statTotal')
    );
  }

  function waitForDashboardMount(deadline){
    const ready = window.__ipsrsPageReady && window.__ipsrsPageReady.dashboard;
    if(ready && typeof ready.then === 'function'){
      return Promise.race([
        ready.then(function(){ return true; }).catch(function(err){
          console.error('Dashboard page mount error:', err);
          return false;
        }),
        new Promise(function(resolve){
          const remain = Math.max(0, deadline - Date.now());
          setTimeout(function(){ resolve(false); }, remain);
        })
      ]).then(function(result){
        return result === true && dashboardDomReady();
      });
    }
    return new Promise(function(resolve){
      function check(){
        if(dashboardDomReady()) return resolve(true);
        if(Date.now() >= deadline) return resolve(false);
        setTimeout(check, 40);
      }
      check();
    });
  }

  window.__ipsrsDashboardLoadingStart = function(seq){
    showLoading('Sedang mengambil data statistik...', seq);
  };

  window.__ipsrsDashboardLoadingDone = function(seq, ok){
    if(seq !== activeLoadSeq) return;
    if(ok) hideLoading();
    else showDashboardError_('Dashboard gagal mengambil data. Silakan coba lagi.', seq);
  };

  if(!window.IPSRS || !IPSRS.hooks) return;

  // Layar memuat Dashboard sebagai perluasan resmi goPage (core/hooks.js).
  IPSRS.hooks.extend('goPage', function(next, name, preserveInputMode){
    if(name !== 'dashboard'){
      // Batalkan secara logis request Dashboard yang masih berjalan agar response lama tidak
      // menulis kembali ke layar setelah pindah halaman (dipindah dari core/navigation.js 10-12-2026).
      window.__ipsrsDashboardLoadSeq = (window.__ipsrsDashboardLoadSeq || 0) + 1;
      hideLoading();
      return next(name, preserveInputMode);
    }

    if(navigationBusy) return;

    // Setiap kembali ke Dashboard, pilihan petugas kembali ke "Semua Petugas"; bulan tetap (dulu di core/navigation.js).
    const dashStaff = document.getElementById('DashStaff');
    if(dashStaff) dashStaff.value = '';

    showLoading('Menyiapkan dashboard...');
    const deadline = Date.now() + 10000;

    waitForDashboardMount(deadline).then(function(pageReady){
      if(!pageReady){
        showDashboardError_('Dashboard gagal disiapkan. Silakan coba lagi.');
        return false;
      }

      // Chart.js tidak lagi ditunggu di sini. Ia sudah dimuat paralel sejak
      // startup; navigasi Dashboard langsung memulai loadDashboard/API.
      setText('Sedang mengambil data statistik...');
      try{
        next(name, preserveInputMode);
      }catch(err){
        console.error('Dashboard navigation error:', err);
        showDashboardError_('Gagal memuat Dashboard.');
        return false;
      }
      return true;
    }).catch(function(err){
      console.error('Dashboard loading error:', err);
      showDashboardError_('Gagal memuat Dashboard.');
    });
  }, 'dashboard');
})();