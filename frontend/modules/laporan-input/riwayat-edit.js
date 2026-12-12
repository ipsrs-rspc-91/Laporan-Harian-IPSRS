/*
 * Modul FORM INPUT: riwayat perubahan laporan (panel Riwayat di form Edit, untuk KA dan Administrasi).
 * Keadaan form (laporan yang sedang diedit) dimiliki laporan-input.js.
 */
(function(){
  // Fungsi yang dipakai halaman HTML.
  window.toggleHistoryList = toggleHistoryList;

  function toggleHistoryList(){
    const list = document.getElementById('historyList');
    if(!list) return;
    const willShow = list.classList.contains('hidden');
    list.classList.toggle('hidden');
    if(willShow && _historyLoadedForReportId !== _editingReportId){
      loadReportHistory();
    }
  }

  async function loadReportHistory(){
    const list = document.getElementById('historyList');
    if(!list) return;
    list.innerHTML = '<div class="smallnote">Memuat riwayat...</div>';
    try{
      const json = await authRun('apiGetReportHistory', _editingReportId);
      _historyLoadedForReportId = _editingReportId;
      if(!json || !json.ok){
        list.innerHTML = '<div class="smallnote">' + escapeHtml((json&&json.msg)||'Gagal memuat riwayat.') + '</div>';
        return;
      }
      if(!json.data || json.data.length === 0){
        list.innerHTML = emptyStateHtml('Belum ada riwayat perubahan untuk laporan ini.');
        return;
      }
      list.innerHTML = '';
      json.data.forEach(h => {
        const changedFields = Object.keys(h.after).filter(k => h.before[k] !== h.after[k] && k !== 'ID');
        const diffHtml = changedFields.length
          ? changedFields.map(k => '<div class="riwayat-ubah"><b>' + escapeHtml(k) + ':</b> <span class="riwayat-lama">' + escapeHtml(h.before[k]) + '</span> &rarr; <span class="riwayat-baru">' + escapeHtml(h.after[k]) + '</span></div>').join('')
          : '<div class="smallnote">Tidak ada field yang berubah.</div>';
        const row = document.createElement('div');
        row.className = 'riwayat-baris';
        // Waktu ubah ditampilkan dengan format WIB baku aplikasi (audit ulang 12-12-2026: dulu teks mentah server).
        row.innerHTML = '<div class="riwayat-oleh">' + escapeHtml(formatWaktuWib(h.edited_at) || h.edited_at) + ' oleh ' + escapeHtml(h.edited_by_username) + ' (' + escapeHtml(h.edited_by_staff_id) + ')</div>' + diffHtml;
        list.appendChild(row);
      });
    }catch(err){
      list.innerHTML = '<div class="smallnote">Error: ' + escapeHtml(err && err.message ? err.message : err) + '</div>';
    }
  }

})();
