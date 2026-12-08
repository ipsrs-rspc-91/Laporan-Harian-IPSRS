/*
 * Modul REKAP: rekap bulanan per petugas.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.loadMonthlyRecap = loadMonthlyRecap;
  // ============================================================
  // REKAP BULANAN
  // ============================================================
  function loadMonthlyRecap(){ return IPSRS.hooks.invoke('loadMonthlyRecap', loadMonthlyRecap__core, this, arguments); }
  async function loadMonthlyRecap__core(){
    const bulan = document.getElementById('RekapBulan').value;
    const staffBody = document.getElementById('rekapStaffBody');
    const bidangBody = document.getElementById('rekapBidangBody');
    staffBody.innerHTML = '<tr><td colspan="6" class="smallnote">Memuat rekap...</td></tr>';
    bidangBody.innerHTML = '';
    try{
      const json = await authRun('apiGetMonthlyRecap', bulan);
      if(!json || !json.ok){
        staffBody.innerHTML = '<tr><td colspan="6" class="smallnote">' + escapeHtml((json&&json.msg)||'Gagal memuat rekap.') + '</td></tr>';
        return false;
      }
      renderMonthlyRecap(json);
      return true;
    }catch(err){
      staffBody.innerHTML = '<tr><td colspan="6" class="smallnote">Error: ' + escapeHtml(err && err.message ? err.message : err) + '</td></tr>';
      return false;
    }
  }

  function renderMonthlyRecap(json){
    const r = json.ringkasan || {};
    const grid = document.getElementById('rekapSummaryGrid');
    grid.innerHTML = `
      <div class="stat-card">
        <div class="s-value">${r.total_staff||0}</div>
        <div class="s-label">Total Staf Aktif</div>
      </div>
      <div class="stat-card">
        <div class="s-value">${r.total_staff_days_sudah_isi||0}</div>
        <div class="s-label">Staff-hari Sudah Isi</div>
      </div>
      <div class="stat-card">
        <div class="s-value">${r.total_staff_days_belum_isi||0}</div>
        <div class="s-label">Staff-hari Belum Isi</div>
      </div>
      <div class="stat-card">
        <div class="s-value">${r.persentase_kepatuhan||0}%</div>
        <div class="s-label">Persentase Kepatuhan</div>
      </div>
      <div class="smallnote" style="grid-column:1/-1">Hari wajib sudah dikurangi jatah libur 2 hari per minggu (Senin sampai Minggu).</div>
    `;

    const staffBody = document.getElementById('rekapStaffBody');
    const perStaff = json.per_staff || [];
    if(perStaff.length === 0){
      staffBody.innerHTML = '<tr><td colspan="6">' + emptyStateHtml('Belum ada data staf.') + '</td></tr>';
    } else {
      staffBody.innerHTML = perStaff.map(s => `
        <tr>
          <td>${escapeHtml(s.nama)}</td>
          <td>${escapeHtml(s.jabatan||s.role_label)}</td>
          <td>${escapeHtml(s.bidang||'-')}</td>
          <td>${s.sudah_isi_hari_bulan_ini}</td>
          <td>${s.belum_isi_hari_bulan_ini}</td>
          <td>${s.total_transaksi_bulan_ini}</td>
        </tr>
      `).join('');
    }

    const bidangBody = document.getElementById('rekapBidangBody');
    const perBidang = json.per_bidang || [];
    if(perBidang.length === 0){
      bidangBody.innerHTML = '<tr><td colspan="4">' + emptyStateHtml('Belum ada data seksi/tim.') + '</td></tr>';
    } else {
      bidangBody.innerHTML = perBidang.map(b => `
        <tr>
          <td>${escapeHtml(b.bidang)}</td>
          <td>${b.jumlah_staf}</td>
          <td>${b.hari_isi}</td>
          <td>${b.total_transaksi}</td>
        </tr>
      `).join('');
    }
  }

})();
