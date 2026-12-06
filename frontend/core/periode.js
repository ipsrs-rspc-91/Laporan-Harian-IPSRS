/*
 * Inti periode: tanggal lokal, format tanggal, pilihan bulan (dipakai Dashboard dan Laporan).
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // BULAN (dipakai di Dashboard & Laporan)
  // ============================================================
  /**
   * Tanggal hari ini dalam format YYYY-MM-DD berdasarkan waktu LOKAL device
   * (bukan UTC). PENTING: jangan pakai new Date().toISOString().slice(0,10) --
   * itu bug: toISOString() mengonversi ke UTC dulu, jadi untuk petugas shift
   * yang membuka form dini hari WIB (00:00-06:59), tanggalnya ikut mundur
   * jadi "kemarin" (karena WIB = UTC+7, kemarin belum lewat tengah malam UTC).
   * Akibatnya laporan yang baru dibuat tidak terhitung "hari ini" di monitoring.
   */
  function todayLocalISO(){
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth()+1).padStart(2,'0');
    const day = String(d.getDate()).padStart(2,'0');
    return y + '-' + m + '-' + day;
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

  function buildMonthOptions(){
    const now = new Date();
    const opts = [];
    for(let i=0; i<12; i++){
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
    buildLaporanCardMonthOptions_();

    const tanggalEl = document.getElementById('Tanggal');
    if(tanggalEl) tanggalEl.value = todayLocalISO();
    const monTanggal = document.getElementById('MonTanggal');
    if(monTanggal) monTanggal.value = todayLocalISO();
  }

  // Dipanggil index.html setiap kali fragment Laporan dipasang ulang.
  window.buildMonthOptions = buildMonthOptions;

  function buildLaporanCardMonthOptions_(){
    const sel = document.getElementById('lapBulanPicker');
    if(!sel) return;

    const now = new Date();
    const year = now.getFullYear();
    const shortMonths = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const currentMonth = now.getMonth() + 1;

    sel.innerHTML = '';
    for(let month=1; month<=12; month++){
      const value = year + '-' + String(month).padStart(2,'0');
      const option = document.createElement('option');
      option.value = value;
      option.innerText = shortMonths[month-1] + ' ' + year;
      sel.appendChild(option);
    }

    // Setiap kali menu Laporan dibuka, card selalu kembali ke bulan berjalan.
    // Pilihan bulan sebelumnya tidak dipertahankan saat berpindah menu.
    const currentValue = year + '-' + String(currentMonth).padStart(2,'0');
    const filter = document.getElementById('FilterBulan');
    if(filter) filter.value = currentValue;
    sel.value = currentValue;
    renderLaporanCardMonthDisplay_(sel.value);
  }

  function renderLaporanCardMonthDisplay_(value){
    const display = document.getElementById('lapBulanPickerDisplay');
    if(!display) return;
    const val = String(value || '').trim();
    const match = val.match(/^(\d{4})-(\d{2})$/);
    if(!match) return;
    const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const monthIndex = Number(match[2]) - 1;
    if(monthIndex < 0 || monthIndex > 11) return;
    const monthEl = display.querySelector('.lap-bulan-picker-month');
    const yearEl = display.querySelector('.lap-bulan-picker-year');
    if(monthEl) monthEl.innerText = months[monthIndex];
    if(yearEl) yearEl.innerText = match[1];
  }

  function selectLaporanCardMonth(value){
    const val = String(value || '').trim();
    if(!/^\d{4}-\d{2}$/.test(val)) return;
    renderLaporanCardMonthDisplay_(val);

    const filter = document.getElementById('FilterBulan');
    if(filter) filter.value = val;

    // Kartu bulan dan FilterBulan memakai sumber nilai yang sama.
    // Muat ulang daftar sesuai bulan yang dipilih tanpa mengubah filter lain.
    if(typeof window.loadReportsBySelectedMonth === 'function'){
      window.loadReportsBySelectedMonth(false);
    }
  }
