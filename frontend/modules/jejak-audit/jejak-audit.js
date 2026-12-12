/*
 * Modul JEJAK AUDIT (10-12-2026, keputusan KA IPSRS: layar khusus KA).
 * Menampilkan catatan audit_log: siapa melakukan apa dan kapan, dengan saringan tanggal, petugas,
 * jenis tindakan, dan teks keterangan, serta unduh Excel. Hanya membaca; server menolak selain KA IPSRS.
 * - Tombol "Buka Jejak Audit" di menu logo, bagian Manajemen (sama seperti Cadangan Data).
 * - Dibuat dari kerangka resmi docs/contoh-modul dan memenuhi batas antar modul (MASTER_PROJECT Bagian 6.2).
 */
(function(){
  window.bukaJejakAudit = bukaJejakAudit;

  const SECTION_ID = 'ipsrsJejakAuditSection';
  const MODAL_ID = 'jejakAuditModal';
  const LABEL = {
    LOGIN: 'Login', LOGIN_FAILED: 'Login gagal', LOGOUT: 'Keluar',
    CREATE_REPORT: 'Laporan dibuat', UPDATE_REPORT: 'Laporan diedit', DELETE_REPORT: 'Laporan dihapus',
    UPDATE_REPORT_AREA: 'Area laporan diubah', REPORT_HISTORY_FAILED: 'Riwayat laporan gagal tersimpan',
    REVIEW_MASTER_ITEM: 'Item baru diperiksa', MASTER_DATA_UPDATE: 'Data master diubah',
    MASTER_DATA_DEACTIVATE: 'Data master dinonaktifkan', MASTER_DATA_CREATE: 'Data master ditambah',
    BLOCK_LOGIN_LHI_7_HARI: 'Diblokir 7 hari tanpa LHI', DEACTIVATE_LHI_DAY_8: 'Blokir hari ke-8',
    OPEN_LHI_GLOBAL_GRACE: 'Kelonggaran dimulai', LHI_GLOBAL_BLOCK_COMPLETED: 'Mode Blok selesai',
    LHI_RESET_CODE_UPGRADE: 'Kode Reset diperkuat', DATA_CORRECTION: 'Koreksi data',
    BACKUP_MANUAL: 'Cadangan data', JEJAK_AUDIT_DIUNDUH: 'Jejak audit diunduh',
    CHANGE_PASSWORD: 'Ganti password', ADMIN_RESET_PASSWORD: 'Reset password oleh admin',
    // Audit ulang 12-12-2026: tindakan yang dicatat server tetapi belum punya nama Indonesia (dulu tampil sebagai kode).
    SET_ACCESS_SETTING: 'Pengaturan akses diubah', SET_EDIT_PERMISSION: 'Izin edit diubah',
    UPDATE_REPORT_DENIED: 'Edit laporan ditolak', LHI_RESET_CODE_UPGRADE_DENIED: 'Penguatan Kode Reset ditolak',
    MODUL_UJI_DIUBAH: 'Modul uji coba diubah', MASTER_DATA_REACTIVATE: 'Data master diaktifkan kembali', REACTIVATE_LHI_GLOBAL_BLOCK_TIMEOUT: 'Mode Blok aktif kembali (batas waktu habis)',
    AUTO_UNBLOCK_LHI_ACCESS_ON_REACTIVATION: 'Blokir dibuka otomatis saat akun diaktifkan',
    LHI_COUNTER_RESET_ON_REACTIVATION: 'Hitungan LHI diulang saat akun diaktifkan'
  };
  let halaman = 0, total = 0, ukuran = 100, petugas = {}, sibuk = false;

  const isKa = isKaIpsrs;
  const hariIniWib = todayLocalISO;
  function waktuWib(iso){ return formatWaktuWib(iso) || '-'; }

  function labelAksi(kode){ return LABEL[kode] || String(kode || '-').replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase()); }
  function teksNilai(v){
    if(v === null || v === undefined || v === '') return '';
    const t = typeof v === 'string' ? v : JSON.stringify(v);
    return t.length > 300 ? t.slice(0, 300) + '...' : t;
  }
  function namaPetugas(id){ return petugas[id] || id || '-'; }
  function el(sel){ const m = document.getElementById(MODAL_ID); return m ? m.querySelector(sel) : null; }

  // Bagian "Jejak Audit" di menu logo, Manajemen.
  function renderSection(){
    const panel = document.getElementById('masterDataManagementPanel');
    if(!panel || !isKa() || document.getElementById(SECTION_ID)) return;
    const sec = document.createElement('div');
    sec.id = SECTION_ID;
    sec.innerHTML = '<h4>Jejak Audit</h4>' +
      '<div class="modal-sub">Catatan otomatis siapa melakukan apa dan kapan: login, laporan dibuat, diedit, dihapus, blokir, perubahan pengaturan. Khusus KA IPSRS.</div>' +
      '<div class="jejak-audit-aksi"><button type="button" class="btn primary" data-jejak-buka>Buka Jejak Audit</button></div>';
    panel.appendChild(sec);
    sec.querySelector('[data-jejak-buka]').addEventListener('click', bukaJejakAudit);
  }

  function pasangModal(){
    let bg = document.getElementById(MODAL_ID);
    if(bg) return bg;
    bg = document.createElement('div');
    bg.id = MODAL_ID;
    bg.className = 'modal-bg';
    bg.setAttribute('role', 'dialog');
    bg.setAttribute('aria-modal', 'true');
    bg.setAttribute('aria-labelledby', 'jejakAuditJudul');
    const hari = hariIniWib();
    bg.innerHTML = '<div class="modal">' +
      '<div class="jejak-audit-kepala"><h3 id="jejakAuditJudul">Jejak Audit</h3><button type="button" class="jejak-audit-tutup" data-jejak-tutup aria-label="Tutup">&times;</button></div>' +
      '<div class="modal-sub">Khusus KA IPSRS. Catatan tidak dapat diubah atau dihapus dari aplikasi.</div>' +
      '<div class="jejak-audit-saring">' +
        '<label>Dari<input type="date" data-jejak-dari value="' + hari.slice(0, 8) + '01"></label>' +
        '<label>Sampai<input type="date" data-jejak-sampai value="' + hari + '"></label>' +
        '<label>Petugas<select data-jejak-petugas><option value="">Semua petugas</option></select></label>' +
        '<label>Tindakan<select data-jejak-aksi><option value="">Semua tindakan</option></select></label>' +
        '<label class="jejak-audit-cari">Cari keterangan<input type="text" data-jejak-cari maxlength="100" placeholder="contoh: nomor laporan atau kata"></label>' +
      '</div>' +
      '<div class="jejak-audit-aksi"><button type="button" class="btn primary" data-jejak-tampil>Tampilkan</button><button type="button" class="btn" data-jejak-unduh>Unduh Excel</button></div>' +
      '<div class="modal-sub" data-jejak-info></div>' +
      '<div class="jejak-audit-daftar" data-jejak-daftar></div>' +
      '<div class="jejak-audit-halaman"><button type="button" class="btn" data-jejak-sebelum>Sebelumnya</button><button type="button" class="btn" data-jejak-sesudah>Berikutnya</button></div>' +
    '</div>';
    (document.getElementById('appShell') || document.body).appendChild(bg);
    bg.querySelector('[data-jejak-tutup]').addEventListener('click', tutup);
    bg.addEventListener('click', e => { if(e.target === bg) tutup(); });
    bg.addEventListener('keydown', e => { if(e.key === 'Escape') tutup(); });
    bg.querySelector('[data-jejak-tampil]').addEventListener('click', () => muat(0));
    bg.querySelector('[data-jejak-cari]').addEventListener('keydown', e => { if(e.key === 'Enter') muat(0); });
    bg.querySelector('[data-jejak-sebelum]').addEventListener('click', () => muat(halaman - 1));
    bg.querySelector('[data-jejak-sesudah]').addEventListener('click', () => muat(halaman + 1));
    bg.querySelector('[data-jejak-unduh]').addEventListener('click', unduh);
    return bg;
  }
  function tutup(){ const bg = document.getElementById(MODAL_ID); if(bg) bg.classList.remove('show'); }

  async function bukaJejakAudit(){
    if(!isKa()) return;
    const bg = pasangModal();
    bg.classList.add('show');
    // Daftar petugas dimuat dulu agar kartu langsung menampilkan nama, bukan kode petugas.
    await muatPilihan();
    await muat(0);
  }

  async function muatPilihan(){
    try{
      const [st, jn] = await Promise.all([authRun('apiListStaff'), authRun('apiGetJejakAuditJenis', {})]);
      const selP = el('[data-jejak-petugas]'), selA = el('[data-jejak-aksi]');
      if(st && st.ok && selP && selP.options.length <= 1){
        (st.data || []).slice().sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id')).forEach(x => {
          petugas[x.staff_id] = x.nama || x.staff_id;
          const o = document.createElement('option'); o.value = x.staff_id; o.textContent = x.nama || x.staff_id; selP.appendChild(o);
        });
      }
      if(jn && jn.ok && selA && selA.options.length <= 1){
        (jn.data || []).forEach(x => {
          const o = document.createElement('option'); o.value = x.action;
          o.textContent = labelAksi(x.action) + ' (' + Number(x.jumlah || 0).toLocaleString('id-ID') + ')';
          selA.appendChild(o);
        });
      }
    }catch(_e){ /* pilihan saringan bersifat pelengkap; daftar tetap bisa dimuat */ }
  }

  function saringan(){
    return {
      dari: (el('[data-jejak-dari]') || {}).value || '',
      sampai: (el('[data-jejak-sampai]') || {}).value || '',
      staffId: (el('[data-jejak-petugas]') || {}).value || '',
      aksi: (el('[data-jejak-aksi]') || {}).value || '',
      cari: ((el('[data-jejak-cari]') || {}).value || '').trim()
    };
  }

  async function muat(h){
    if(sibuk) return;
    const daftar = el('[data-jejak-daftar]'), info = el('[data-jejak-info]');
    if(!daftar) return;
    sibuk = true;
    info.className = 'modal-sub'; info.textContent = 'Memuat jejak audit...';
    try{
      const json = await authRun('apiGetJejakAudit', Object.assign(saringan(), { halaman: Math.max(0, h) }));
      if(!json || !json.ok){ info.className = 'msg-err'; info.textContent = (json && json.msg) || 'Jejak audit gagal dimuat.'; return; }
      halaman = json.halaman || 0; total = json.total || 0; ukuran = json.ukuran || 100;
      const baris = json.data || [];
      const awal = total ? halaman * ukuran + 1 : 0, akhir = halaman * ukuran + baris.length;
      info.textContent = total ? 'Menampilkan ' + awal + ' sampai ' + akhir + ' dari ' + total.toLocaleString('id-ID') + ' catatan.' : 'Tidak ada catatan untuk saringan ini.';
      daftar.innerHTML = baris.map(kartu).join('');
      el('[data-jejak-sebelum]').disabled = halaman <= 0;
      el('[data-jejak-sesudah]').disabled = akhir >= total;
    }catch(err){
      info.className = 'msg-err'; info.textContent = 'Jejak audit gagal dimuat: ' + (err && err.message ? err.message : err);
    }finally{ sibuk = false; }
  }

  function kartu(r){
    const lama = teksNilai(r.old_value), baru = teksNilai(r.new_value);
    const rinci = [];
    if(r.report_id) rinci.push('Laporan: ' + escapeHtml(r.report_id));
    if(r.field_changed) rinci.push('Kolom: ' + escapeHtml(r.field_changed));
    if(lama || baru) rinci.push('Sebelum: ' + escapeHtml(lama || '-') + '. Sesudah: ' + escapeHtml(baru || '-'));
    if(r.version_before != null || r.version_after != null) rinci.push('Versi ' + escapeHtml(r.version_before == null ? '-' : r.version_before) + ' menjadi ' + escapeHtml(r.version_after == null ? '-' : r.version_after));
    return '<div class="jejak-audit-kartu">' +
      '<div class="jejak-audit-baris1"><span class="jejak-audit-waktu">' + escapeHtml(waktuWib(r.timestamp)) + '</span><span class="jejak-audit-jenis">' + escapeHtml(labelAksi(r.action)) + '</span></div>' +
      '<div class="jejak-audit-petugas">' + escapeHtml(namaPetugas(r.staff_id)) + '</div>' +
      (r.keterangan ? '<div class="jejak-audit-ket">' + escapeHtml(r.keterangan) + '</div>' : '') +
      (rinci.length ? '<div class="jejak-audit-rinci">' + rinci.join('<br>') + '</div>' : '') +
    '</div>';
  }

  async function unduh(){
    const tombol = el('[data-jejak-unduh]'), info = el('[data-jejak-info]');
    if(!tombol || tombol.disabled) return;
    tombol.disabled = true;
    const teksAwal = info.textContent;
    info.className = 'modal-sub'; info.textContent = 'Menyiapkan file Excel...';
    try{
      const [json, XLSX] = await Promise.all([authRun('apiUnduhJejakAudit', saringan()), window.muatPustakaExcel()]);
      if(!json || !json.ok){ info.className = 'msg-err'; info.textContent = (json && json.msg) || 'Unduh gagal.'; return; }
      const judul = ['Waktu (WIB)', 'ID Petugas', 'Nama Petugas', 'Tindakan', 'Kode Tindakan', 'Laporan', 'Keterangan', 'Kolom', 'Nilai Sebelum', 'Nilai Sesudah'];
      const isi = (json.data || []).map(r => [waktuWib(r.timestamp), r.staff_id || '', namaPetugas(r.staff_id), labelAksi(r.action), r.action || '', r.report_id || '', r.keterangan || '', r.field_changed || '', teksNilai(r.old_value), teksNilai(r.new_value)]);
      const ws = XLSX.utils.aoa_to_sheet([judul].concat(isi));
      ws['!cols'] = [18, 14, 24, 26, 24, 16, 50, 16, 30, 30].map(w => ({ wch: w }));
      judul.forEach((_t, c) => {
        const sel = ws[XLSX.utils.encode_cell({ r: 0, c })];
        if(sel) sel.s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '0E5F78' } }, alignment: { vertical: 'center', wrapText: true } };
      });
      if(isi.length) ws['!autofilter'] = { ref: 'A1:J' + (isi.length + 1) };
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Jejak Audit');
      const f = json.saringan || saringan();
      XLSX.writeFile(wb, 'jejak-audit-' + f.dari + '-sampai-' + f.sampai + '.xlsx');
      info.textContent = 'File Excel berisi ' + isi.length.toLocaleString('id-ID') + ' catatan sudah diunduh. ' + teksAwal;
    }catch(err){
      info.className = 'msg-err'; info.textContent = 'Unduh gagal: ' + (err && err.message ? err.message : err);
    }finally{ tombol.disabled = false; }
  }

  const pilihManajemen = document.getElementById('logoChoiceManagement');
  if(pilihManajemen) pilihManajemen.addEventListener('click', renderSection);
})();
