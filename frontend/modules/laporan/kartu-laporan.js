/*
 * Modul LAPORAN: komponen kartu laporan (satu markup) yang dipakai Daftar Laporan, Laporan Saya,
 * dan daftar Laporan Terbaru di Dashboard. Gayanya ada di modules/laporan/laporan.css (kelas rc-*).
 * Dipindah dari modules/dashboard/dashboard.js 08-12-2026 karena kartu ini milik modul Laporan.
 */
(function(){
  window.reportCardMarkup_ = reportCardMarkup_;

  // Komponen kartu laporan tunggal dipakai bersama oleh Dashboard dan Daftar Laporan.
  // Satu markup + satu sumber style: perubahan desain kartu cukup dilakukan sekali.
  function formatReportInputDateTime_(value){
    if(!value) return '-';
    try{
      const d = new Date(value);
      if(Number.isNaN(d.getTime())) return '-';
      const parts = new Intl.DateTimeFormat('id-ID',{
        timeZone:'Asia/Jakarta',
        day:'2-digit',
        month:'2-digit',
        year:'numeric',
        hour:'2-digit',
        minute:'2-digit',
        hour12:false
      }).formatToParts(d);
      const get = type => (parts.find(p => p.type === type)?.value || '');
      return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
    }catch(e){
      return '-';
    }
  }

  function formatReportIncidentTime_(value){
    const s = String(value || '').trim();
    if(!s) return '-';
    const m = s.match(/^(\d{1,2}:\d{2})/);
    return m ? m[1] : s;
  }

  function reportCardMarkup_(row){
    const inputDateTime = formatReportInputDateTime_(row.created_at || row.createdAt || row.CREATED_AT);
    const incidentTime = formatReportIncidentTime_(row.Pukul);
    // Jam kejadian: satu markup, tanda "-" bila kosong (dulu dua cabang yang isinya sama).
    const inputTimeHtml = `
        <span class="rc-time" aria-label="Jam kejadian">
          <svg class="rc-clock-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5"></circle>
            <path d="M12 7.5v5l3.2 1.9"></path>
          </svg>
          <span>${incidentTime === '-' ? '-' : escapeHtml(incidentTime)}</span>
        </span>`;

    return `
      <div class="rc-top">
        <div class="rc-title">
          <span class="rc-date">${escapeHtml(formatTanggalDisplay(row.Tanggal))}</span>
          ${inputTimeHtml}
          <span class="rc-separator" aria-hidden="true"></span>
          <span class="rc-room">${escapeHtml(row.Ruang)}</span>
        </div>
        <span class="pill ${row.Status === 'Selesai' ? 'success' : 'warning'}">
          ${escapeHtml(row.Status)}
        </span>
      </div>
      <div class="rc-line">
        <span class="rc-label">Masalah:</span>
        ${escapeHtml(row.MasalahKegiatan || '-')}
      </div>
      <div class="rc-line">
        <span class="rc-label">Tindak Lanjut:</span>
        ${escapeHtml(row.Tindakan || '-')}
      </div>
      <div class="rc-line rc-petugas">
        <span class="rc-label">Petugas:</span>
        ${escapeHtml(row.Petugas || '-')}
      </div>
      <div class="rc-input-meta">
        <span>Tgl &amp; Jam Input:</span>
        <strong>${escapeHtml(inputDateTime.split(' ')[0])}</strong>
        <svg class="rc-input-clock-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5"></circle>
          <path d="M12 7.5v5l3.2 1.9"></path>
        </svg>
        <strong>${escapeHtml(inputDateTime.split(' ').slice(1).join(' ') || '-')}</strong>
      </div>
    `;
  }
})();
