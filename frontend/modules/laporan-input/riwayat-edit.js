/*
 * Modul FORM INPUT: status edit dan riwayat perubahan laporan.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Data bersama modul ini (dipakai file lain), tetap di lingkup global.
let _editingReportId;
let _editTransitionToken;
let _reportFormMode;
let _customDataReady;
let INPUT_EDITABLE_IDS;
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.toggleHistoryList = toggleHistoryList;
  // ============================================================
  // EDIT LAPORAN
  // ============================================================
  _editingReportId = null;
  _editTransitionToken = null;
  _reportFormMode = 'CREATE';
  _customDataReady = Promise.resolve();

  // Satu form dipakai untuk CREATE dan EDIT. Hanya mode, ID laporan,
  // data awal, dan endpoint penyimpanan yang berbeda.
  INPUT_EDITABLE_IDS = ['Tanggal','Pelapor','Pukul','NoLK','Ruang',
    'MasalahKegiatan','Tindakan','SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah','Status',
    'Kategori','AreaKerja','Item','Keterangan'];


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
          ? changedFields.map(k => '<div style="font-size:11.5px; margin-top:3px;"><b>' + escapeHtml(k) + ':</b> <span style="color:var(--danger);">' + escapeHtml(h.before[k]) + '</span> &rarr; <span style="color:var(--success);">' + escapeHtml(h.after[k]) + '</span></div>').join('')
          : '<div class="smallnote">Tidak ada field yang berubah.</div>';
        const row = document.createElement('div');
        row.style.cssText = 'background:#fff; border:1px solid var(--border); border-radius:8px; padding:8px 10px; margin-bottom:8px;';
        row.innerHTML = '<div style="font-size:11.5px; font-weight:700;">' + escapeHtml(h.edited_at) + ' oleh ' + escapeHtml(h.edited_by_username) + ' (' + escapeHtml(h.edited_by_staff_id) + ')</div>' + diffHtml;
        list.appendChild(row);
      });
    }catch(err){
      list.innerHTML = '<div class="smallnote">Error: ' + escapeHtml(err && err.message ? err.message : err) + '</div>';
    }
  }

})();
