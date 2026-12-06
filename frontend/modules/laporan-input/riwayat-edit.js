/*
 * Modul FORM INPUT: status edit dan riwayat perubahan laporan.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Semua bagian berbagi lingkup global yang sama dan dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // EDIT LAPORAN
  // ============================================================
  let _editingReportId = null;
  let _editTransitionToken = null;
  let _reportFormMode = 'CREATE';
  let _customDataReady = Promise.resolve();

  // Satu form dipakai untuk CREATE dan EDIT. Hanya mode, ID laporan,
  // data awal, dan endpoint penyimpanan yang berbeda.
  const INPUT_EDITABLE_IDS = ['Tanggal','Pelapor','Pukul','NoLK','Ruang',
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
