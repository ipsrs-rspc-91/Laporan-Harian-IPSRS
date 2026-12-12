/*
 * Inti periode: tanggal lokal, format tanggal, pilihan bulan (dipakai Dashboard dan Laporan).
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // BULAN (dipakai di Dashboard & Laporan)
  // ============================================================
  // Cek ulang 10-12-2026: tanggal hari ini selalu menurut WIB (MASTER_PROJECT NF-02), bukan jam perangkat.
  // Satu fungsi untuk semua modul (dulu ditulis ulang di Cadangan, Jejak Audit, dan Monitoring Petugas).
  function todayLocalISO(){
    return new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Jakarta' }).format(new Date());
  }

  // Waktu WIB baku aplikasi: "dd/mm/yyyy, Pukul jj:mm" (ringkas: "dd/mm/yyyy jj:mm" untuk kartu laporan).
  // Satu fungsi untuk semua modul; nilai kosong atau tidak sah menghasilkan teks kosong.
  function formatWaktuWib(value, ringkas){
    if(!value) return '';
    const d = new Date(value);
    if(Number.isNaN(d.getTime())) return '';
    const p = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Jakarta', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(d);
    const g = k => (p.find(x => x.type === k) || {}).value || '';
    return g('day')+'/'+g('month')+'/'+g('year')+(ringkas ? ' ' : ', Pukul ')+g('hour')+':'+g('minute');
  }

  /** Format 'YYYY-MM-DD' -> 'DD/MM/YYYY' untuk ditampilkan ke user. */
  function formatTanggalDisplay(value){
    if(value === undefined || value === null || value === '') return '';

    const text = String(value).trim();

    // Google Apps Script dapat mengirim nilai Date dari Sheets sebagai ISO UTC.
    // Contoh: 2026-09-18T17:00:00.000Z sebenarnya adalah 19/09/2026
    // pukul 00:00 WIB. Jangan mengambil YYYY-MM-DD mentah karena itu tanggal UTC.
    const isoDateTimeMatch = text.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/);
    if(isoDateTimeMatch){
      const d = new Date(text);
      if(!Number.isNaN(d.getTime())){
        const parts = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Jakarta',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        }).formatToParts(d);
        const get = type => parts.find(p => p.type === type)?.value || '';
        return get('day') + '/' + get('month') + '/' + get('year');
      }
    }

    // Nilai date-only dari backend: YYYY-MM-DD.
    const isoDateMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(isoDateMatch){
      return isoDateMatch[3] + '/' + isoDateMatch[2] + '/' + isoDateMatch[1];
    }

    // Fallback untuk tanggal yang sudah berbentuk DD/MM/YYYY.
    const slashMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if(slashMatch){
      return slashMatch[1].padStart(2,'0') + '/' + slashMatch[2].padStart(2,'0') + '/' + slashMatch[3];
    }

    return text;
  }

  // Temuan R23 (cek ulang 10-12-2026): dulu hanya 12 bulan ke belakang, sehingga mulai September 2027 laporan
  // lama tidak bisa dibuka. Kini semua bulan sejak data pertama (laporan tertua 12-09-2026) sampai bulan ini.
  const BULAN_AWAL_DATA_ = { tahun: 2026, bulan: 8 }; // September 2026 (bulan dihitung dari 0)
  function buildMonthOptions(){
    // Bulan berjalan menurut WIB, bukan jam perangkat (audit ulang 12-12-2026).
    const wib = todayLocalISO().split('-').map(Number);
    const now = new Date(wib[0], wib[1] - 1, 1);
    const opts = [];
    const jumlahBulan = Math.max(1, (now.getFullYear() - BULAN_AWAL_DATA_.tahun) * 12 + (now.getMonth() - BULAN_AWAL_DATA_.bulan) + 1);
    for(let i=0; i<jumlahBulan; i++){
      const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
      const val = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
      const label = d.toLocaleDateString('id-ID', { month:'long', year:'numeric' });
      opts.push({val, label});
    }
    ['DashBulan','FilterBulan','MonBulan','RekapBulan'].forEach(id => {
      const sel = document.getElementById(id);
      if(!sel) return;
      sel.innerHTML = '';
      opts.forEach(o => {
        const el = document.createElement('option');
        el.value = o.val; el.innerText = o.label;
        sel.appendChild(el);
      });
      sel.value = opts[0].val;
    });

    // Kartu bulan pada Daftar Laporan adalah pemilih bulan langsung.
    // Pilihan selalu Januari-Desember pada tahun berjalan dan ditampilkan
    // singkat: Jan 2026, Feb 2026, ... Des 2026.
    // Kartu bulan Laporan milik modul laporan (modules/laporan/laporan-list.js, dipindah 08-12-2026).
    if(typeof window.buildLaporanCardMonthOptions_ === 'function') window.buildLaporanCardMonthOptions_();

    // Tanggal Form Input tidak diisi di sini (audit ulang 12-12-2026): pemiliknya Form Input, yang sengaja
    // mengosongkannya agar petugas memilih tanggal dan jam sendiri; dulu terisi diam-diam tanpa tampil.
    const monTanggal = document.getElementById('MonTanggal');
    if(monTanggal) monTanggal.value = todayLocalISO();
  }

  // Dipanggil index.html setiap kali fragment Laporan dipasang ulang.
  window.buildMonthOptions = buildMonthOptions;

