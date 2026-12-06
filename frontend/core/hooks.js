/*
 * Jalur resmi antar modul LHI (dimuat sebelum app.js).
 *
 * Aturan: modul TIDAK BOLEH menimpa fungsi global milik modul lain
 * (contoh lama: `const original = window.goPage; window.goPage = ...`).
 * Gunakan salah satu jalur berikut:
 *
 * 1. Titik perluasan (extension point) untuk mengubah alur sebuah fungsi inti:
 *      IPSRS.hooks.extend('goPage', function(next, name, preserve){ ...; return next(name, preserve); }, 'dashboard');
 *    Fungsi inti di app.js memanggil IPSRS.hooks.invoke(...). Perluasan yang didaftarkan
 *    belakangan membungkus yang lebih awal (urutan sama dengan urutan modul di manifest).
 *    Daftar titik perluasan yang sah ada di POINTS.
 *
 * 2. Peristiwa (event) untuk bereaksi setelah sesuatu terjadi:
 *      IPSRS.hooks.on('login:success', function(payload){ ... }, 'laporan');
 *    Daftar peristiwa yang sah ada di EVENTS.
 */
(function(){
  const IPSRS = window.IPSRS = window.IPSRS || {};
  if(IPSRS.hooks) return;

  const POINTS = ['performLogin','goPage','authRun','canEditReport','applyFilters','renderReportTable','loadReportsBySelectedMonth','loadStaffMonitoring','loadMonthlyRecap'];
  const EVENTS = ['login:success'];
  const extensions = {};
  const listeners = {};

  function assertKnown(list, name, kind){
    if(list.indexOf(name) === -1) throw new Error('[IPSRS_HOOKS] '+kind+' tidak dikenal: '+name);
  }

  IPSRS.hooks = {
    points: POINTS.slice(),
    events: EVENTS.slice(),

    extend: function(point, wrapper, owner){
      assertKnown(POINTS, point, 'Titik perluasan');
      if(typeof wrapper !== 'function') throw new Error('[IPSRS_HOOKS] wrapper wajib berupa fungsi: '+point);
      (extensions[point] = extensions[point] || []).push({ wrapper: wrapper, owner: owner || 'tanpa-nama' });
    },

    invoke: function(point, base, self, args){
      const list = extensions[point] || [];
      let chain = base;
      for(let i = 0; i < list.length; i++){
        const wrapper = list[i].wrapper;
        const next = chain;
        chain = function(){ return wrapper.apply(this, [next.bind(this)].concat(Array.prototype.slice.call(arguments))); };
      }
      return chain.apply(self, args);
    },

    on: function(event, listener, owner){
      assertKnown(EVENTS, event, 'Peristiwa');
      if(typeof listener !== 'function') throw new Error('[IPSRS_HOOKS] listener wajib berupa fungsi: '+event);
      (listeners[event] = listeners[event] || []).push({ listener: listener, owner: owner || 'tanpa-nama' });
    },

    emit: function(event, payload){
      assertKnown(EVENTS, event, 'Peristiwa');
      (listeners[event] || []).forEach(function(item){
        try{ item.listener(payload); }
        catch(error){ console.warn('[IPSRS_HOOKS] '+event+' gagal di modul '+item.owner+':', error); }
      });
    },

    // Untuk pemeriksaan: siapa saja yang memperluas / mendengar.
    describe: function(){
      const out = { extensions: {}, events: {} };
      Object.keys(extensions).forEach(function(k){ out.extensions[k] = extensions[k].map(function(x){ return x.owner; }); });
      Object.keys(listeners).forEach(function(k){ out.events[k] = listeners[k].map(function(x){ return x.owner; }); });
      return out;
    }
  };
})();
