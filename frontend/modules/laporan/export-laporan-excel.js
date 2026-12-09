/* Modul LAPORAN: unduh Excel. Pustaka SheetJS baru dimuat saat tombol unduh ditekan. */
(function () {
  'use strict';

  if (window.__IPSRS_EXCEL_EXPORT_V1) return;
  window.__IPSRS_EXCEL_EXPORT_V1 = true;

  // xlsx-js-style: versi SheetJS 0.18.5 yang bisa menulis gaya sel (garis, warna, tebal, rata, lipat teks).
  const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js';
  const XLSX_SRI = 'sha384-OUW9euuUyxyHcAhTqbhI+Iyb8LMssXt/cpz0yXhs9UWG2/R/uaWdakx/4cfww7Vb';
  let xlsxPromise = null;

  // Dua pilihan susunan kolom (permintaan KA IPSRS 07-12-2026):
  // - COLUMNS_FORM: 17 kolom mengikuti urutan Form Input.
  // - COLUMNS: 25 kolom sesuai isi database (termasuk ID, Seksi/Tim, waktu input dan ubah).
  // Kolom berupa [judul, daftar nama data] atau [judul, fungsi(row)].
  const COLUMNS = [
    ['ID Laporan', ['ID', 'report_id', 'ReportID', 'id']],
    ['Tanggal', ['Tanggal', 'tanggal']],
    ['Pukul', ['Pukul', 'pukul']],
    ['Pelapor', ['Pelapor', 'pelapor']],
    ['No LK', ['NoLK', 'no_lk', 'No_LK']],
    ['Ruang', ['Ruang', 'ruang']],
    ['Masalah/Kegiatan', ['MasalahKegiatan', 'masalah_kegiatan', 'Masalah', 'masalah']],
    ['Tindakan', ['Tindakan', 'tindakan']],
    ['Keterangan', ['Keterangan', 'keterangan']],
    ['Petugas', ['Petugas', 'petugas', 'staff_name']],
    ['Seksi/Tim', ['Bidang', 'bidang']],
    ['Status', ['Status', 'status']],
    ['Kategori', ['Kategori', 'kategori']],
    ['Area Kerja', ['AreaKerja', 'area_kerja', 'Area']],
    ['Item', ['Item', 'item']],
    // Temuan S16 (09-12-2026): server sudah mengisi kolom Unit dan Spare Part/Material sendiri-sendiri
    // (termasuk dari kolom lama). Dulu kolom Spare Part/Material mengambil cadangan dari kolom lama
    // SparePartUnit, Type, Jumlah, sehingga laporan jenis UNIT tampil juga sebagai Spare Part di Excel.
    ['Status Unit', ['UnitStatus', 'unit_status']],
    ['Nama Unit', ['UnitName', 'unit_name']],
    ['Tipe Unit', ['UnitType', 'unit_type']],
    ['Jumlah Unit', ['UnitJumlah', 'unit_jumlah']],
    ['Status Spare Part/Material', ['SparePartMaterialStatus', 'spare_part_material_status']],
    ['Nama Spare Part/Material', ['SparePartMaterial', 'spare_part_material']],
    ['Tipe Spare Part/Material', ['SparePartMaterialType', 'spare_part_material_type']],
    ['Jumlah Spare Part/Material', ['SparePartMaterialJumlah', 'spare_part_material_jumlah']],
    ['Waktu Input', ['created_at', 'createdAt', 'CREATED_AT']],
    ['Waktu Diubah', ['updated_at', 'updatedAt']]
  ];

  // Sisi Unit dan Spare Part/Material yang terisi pada satu laporan (bisa keduanya). Bila keduanya terisi,
  // kolom susunan Form Input berisi dua baris dalam satu sel: baris Unit lalu baris Spare Part/Material.
  function spmuSides(row) {
    const side = (label, keys) => {
      const nama = firstFilled(row, keys[0]);
      return nama === '' ? null : { label, nama, tipe: firstFilled(row, keys[1]), jumlah: firstFilled(row, keys[2]) };
    };
    const sides = [
      side('Unit', [['UnitName', 'unit_name'], ['UnitType', 'unit_type'], ['UnitJumlah', 'unit_jumlah']]),
      side('Spare Part/Material', [['SparePartMaterial', 'spare_part_material'], ['SparePartMaterialType', 'spare_part_material_type'], ['SparePartMaterialJumlah', 'spare_part_material_jumlah']])
    ].filter(Boolean);
    if (sides.length) return sides;
    // Data yang hanya punya kolom lama (satu sisi): jenisnya dibaca dari SparePartUnitKind.
    const kind = String(firstFilled(row, ['SparePartUnitKind', 'spare_part_unit_kind'])).toUpperCase();
    const legacy = side(kind === 'UNIT' ? 'Unit' : 'Spare Part/Material', [['SparePartUnit', 'spare_part_unit'], ['Type', 'type'], ['Jumlah', 'jumlah']]);
    return kind && legacy ? [legacy] : [];
  }

  function spmuColumn(field) {
    return row => spmuSides(row).map(side => side[field]).join('\n');
  }

  const COLUMNS_FORM = [
    ['Tanggal', ['Tanggal', 'tanggal']],
    ['Pukul', ['Pukul', 'pukul']],
    ['Pelapor', ['Pelapor', 'pelapor']],
    ['No LK', ['NoLK', 'no_lk', 'No_LK']],
    ['Ruang', ['Ruang', 'ruang']],
    ['Masalah/Kegiatan', ['MasalahKegiatan', 'masalah_kegiatan', 'Masalah', 'masalah']],
    ['Tindakan', ['Tindakan', 'tindakan']],
    ['Kategori', ['Kategori', 'kategori']],
    ['Area Kerja', ['AreaKerja', 'area_kerja', 'Area']],
    ['Item', ['Item', 'item']],
    ['Unit atau Spare Part', spmuColumn('label')],
    ['Nama Unit/Spare Part', spmuColumn('nama')],
    ['Tipe', spmuColumn('tipe')],
    ['Jumlah', spmuColumn('jumlah')],
    ['Keterangan', ['Keterangan', 'keterangan']],
    ['Status', ['Status', 'status']],
    ['Petugas', ['Petugas', 'petugas', 'staff_name']]
  ];

  // Format tanggal Indonesia: Tanggal jadi dd/mm/yyyy; Waktu Input/Diubah jadi dd/mm/yyyy, Pukul HH:MM (WIB).
  function formatTanggal(value) {
    const m = /^(\d{4})[-/](\d{2})[-/](\d{2})/.exec(String(value == null ? '' : value).trim());
    return m ? m[3] + '/' + m[2] + '/' + m[1] : value;
  }

  function formatWaktu(value) {
    const text = String(value == null ? '' : value).trim();
    if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text)) return formatTanggal(value);
    const date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(text) ? text.replace(' ', 'T') : text.replace(' ', 'T') + 'Z');
    if (isNaN(date.getTime())) return value;
    const wib = new Date(date.getTime() + 7 * 3600 * 1000);
    const two = n => String(n).padStart(2, '0');
    return two(wib.getUTCDate()) + '/' + two(wib.getUTCMonth() + 1) + '/' + wib.getUTCFullYear() +
      ', Pukul ' + two(wib.getUTCHours()) + ':' + two(wib.getUTCMinutes());
  }

  function cellValue(row, col) {
    const value = typeof col[1] === 'function' ? col[1](row) : firstValue(row, col[1]);
    if (col[0] === 'Tanggal') return formatTanggal(value);
    if (col[0] === 'Waktu Input' || col[0] === 'Waktu Diubah') return formatWaktu(value);
    return value;
  }

  function firstValue(row, keys) {
    for (const key of keys) {
      if (row && row[key] !== undefined && row[key] !== null) return row[key];
    }
    return '';
  }

  // Seperti firstValue, tetapi teks kosong dilewati.
  function firstFilled(row, keys) {
    for (const key of keys) {
      const value = row ? row[key] : null;
      if (value !== undefined && value !== null && String(value).trim() !== '') return value;
    }
    return '';
  }

  function safeCell(value) {
    let text = value == null ? '' : String(value);
    // Prevent spreadsheet formula execution for text values originating in reports.
    if (/^[\u0000-\u0020]*[=+@-]/.test(text)) text = "'" + text;
    return text;
  }

  function filePart(value) {
    return String(value || '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'laporan';
  }

  function filename(suffix) {
    const date = new Date();
    const stamp = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('');
    return 'Laporan-IPSRS-' + filePart(suffix) + '-' + stamp;
  }

  function csvFallback(rows, name, columns) {
    columns = columns || COLUMNS;
    const values = [
      columns.map(col => col[0]),
      ...rows.map(row => columns.map(col => safeCell(cellValue(row, col))))
    ];
    const csv = '\uFEFF' + values.map(line =>
      line.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(',')
    ).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name + '.csv';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (xlsxPromise) return xlsxPromise;
    xlsxPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = XLSX_URL;
      script.integrity = XLSX_SRI;
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.onload = () => window.XLSX ? resolve(window.XLSX) : reject(new Error('Library Excel tidak tersedia.'));
      script.onerror = () => reject(new Error('Library Excel gagal dimuat.'));
      document.head.appendChild(script);
    });
    return xlsxPromise;
  }

  // Tata letak otomatis: lebar kolom menyesuaikan isi, garis tipis di semua sel,
  // judul kolom tebal berwarna, baris belang tipis, teks panjang dilipat.
  const WIDE_TEXT = ['Masalah/Kegiatan', 'Tindakan', 'Keterangan'];
  const CENTER_TEXT = ['Tanggal', 'Pukul', 'No LK', 'Status', 'Jumlah', 'Jumlah Unit', 'Jumlah Spare Part/Material', 'Unit atau Spare Part'];

  function columnWidth(data, c) {
    const title = String(data[0][c] || '');
    if (WIDE_TEXT.indexOf(title) >= 0) return 45;
    let longest = title.length;
    for (let r = 1; r < data.length; r++) {
      const text = String(data[r][c] == null ? '' : data[r][c]);
      for (const line of text.split(/\r?\n/)) longest = Math.max(longest, line.length);
    }
    return Math.min(32, Math.max(8, longest + 2));
  }

  function styleSheet(XLSX, sheet, data) {
    sheet['!cols'] = data[0].map((_, c) => ({ wch: columnWidth(data, c) }));
    sheet['!rows'] = [{ hpt: 30 }];
    if (!XLSX.utils || typeof XLSX.utils.encode_cell !== 'function') return;
    const line = { style: 'thin', color: { rgb: 'A6A6A6' } };
    const border = { top: line, bottom: line, left: line, right: line };
    for (let r = 0; r < data.length; r++) {
      for (let c = 0; c < data[0].length; c++) {
        const ref = XLSX.utils.encode_cell({ r, c });
        if (!sheet[ref]) sheet[ref] = { t: 's', v: '' };
        const title = String(data[0][c] || '');
        if (r === 0) {
          sheet[ref].s = {
            font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
            fill: { patternType: 'solid', fgColor: { rgb: '1F4E78' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border
          };
        } else {
          const style = {
            font: { sz: 10 },
            alignment: {
              horizontal: CENTER_TEXT.indexOf(title) >= 0 ? 'center' : 'left',
              vertical: 'top',
              wrapText: true
            },
            border
          };
          if (r % 2 === 0) style.fill = { patternType: 'solid', fgColor: { rgb: 'EEF3F8' } };
          sheet[ref].s = style;
        }
      }
    }
  }

  async function exportRows(rows, suffix, columns) {
    columns = columns || COLUMNS;
    if (!Array.isArray(rows) || rows.length === 0) {
      alert('Tidak ada laporan yang tampil untuk diunduh.');
      return;
    }

    const baseName = filename(suffix);
    try {
      const XLSX = await loadXlsx();
      const data = [
        columns.map(col => col[0]),
        ...rows.map(row => columns.map(col => safeCell(cellValue(row, col))))
      ];
      const sheet = XLSX.utils.aoa_to_sheet(data);
      sheet['!autofilter'] = { ref: sheet['!ref'] };
      styleSheet(XLSX, sheet, data);
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, 'Laporan IPSRS');
      XLSX.writeFile(book, baseName + '.xlsx', { compression: true });
      setMessage('Excel berhasil dibuat: ' + rows.length + ' laporan.');
    } catch (error) {
      console.warn('[IPSRS_EXCEL_EXPORT] XLSX unavailable; using Excel-compatible CSV.', error);
      csvFallback(rows, baseName, columns);
      setMessage('Library XLSX tidak tersedia. File CSV kompatibel Excel telah diunduh.');
    }
  }

  function setMessage(message) {
    const el = document.getElementById('msgReport');
    if (el) el.textContent = message;
  }

  function currentDisplayedRows() {
    // The renderer publishes the full filtered dataset for the selected month.
    // Prefer it over DOM rows so bulk export includes every matching report,
    // even when the table is paginated or only part of the list is visible.
    if (Array.isArray(window.__IPSRS_RENDERED_REPORT_ROWS)) {
      return window.__IPSRS_RENDERED_REPORT_ROWS.slice();
    }
    const tbody = document.getElementById('reportTableBody');
    if (!tbody) return [];
    const store = window.__IPSRS_REPORTS || {};
    return Array.from(tbody.querySelectorAll('tr[data-report-id]'))
      .map(tr => store[String(tr.dataset.reportId || '')])
      .filter(Boolean);
  }

  function reportById(id) {
    const store = window.__IPSRS_REPORTS || {};
    return store[String(id || '')] || null;
  }

  function exportOne(id, button) {
    const row = reportById(id);
    if (!row) {
      alert('Data laporan tidak ditemukan. Muat ulang daftar laporan lalu coba kembali.');
      return;
    }
    if (button) button.disabled = true;
    exportRows([row], 'ID-' + filePart(id)).finally(() => {
      if (button && button.isConnected) button.disabled = false;
    });
  }

  function addSingleButton(parent, row, compact) {
    if (!parent || !row) return;
    if (parent.querySelector(':scope > .ipsrs-export-single')) return;
    const id = String(row.ID ?? row.report_id ?? row.ReportID ?? row.id ?? '').trim();
    if (!id) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn ipsrs-export-single';
    button.textContent = compact ? 'Excel' : 'Download Excel';
    button.title = 'Unduh laporan ini sebagai file Excel';
    button.setAttribute('aria-label', 'Download Excel untuk laporan ' + id);
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      exportOne(id, button);
    });
    parent.appendChild(button);
  }

  // Jendela pilihan susunan kolom sebelum mengunduh.
  function chooseLayout() {
    return new Promise(resolve => {
      const old = document.getElementById('ipsrsExcelChoice');
      if (old) old.remove();
      const bg = document.createElement('div');
      bg.id = 'ipsrsExcelChoice';
      bg.className = 'modal-bg show';
      bg.setAttribute('role', 'dialog');
      bg.setAttribute('aria-modal', 'true');
      bg.innerHTML = '<div class="modal" style="max-width:420px">' +
        '<h3 style="margin:0 0 6px">Download Excel</h3>' +
        '<div class="modal-sub" style="margin-bottom:12px">Pilih susunan kolom file Excel.</div>' +
        '<div style="display:grid;gap:8px">' +
        '<button type="button" class="btn primary" data-excel-choice="form" style="min-height:44px">Sesuai Form Input (' + COLUMNS_FORM.length + ' kolom)</button>' +
        '<button type="button" class="btn" data-excel-choice="database" style="min-height:44px">Sesuai Database (' + COLUMNS.length + ' kolom)</button>' +
        '<button type="button" class="btn" data-excel-choice="" style="min-height:40px">Batal</button>' +
        '</div></div>';
      const done = value => { bg.remove(); document.removeEventListener('keydown', onKey); resolve(value); };
      const onKey = e => { if (e.key === 'Escape') done(''); };
      bg.addEventListener('click', e => {
        const btn = e.target.closest ? e.target.closest('[data-excel-choice]') : null;
        if (btn) done(btn.getAttribute('data-excel-choice'));
        else if (e.target === bg) done('');
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(bg);
    });
  }

  function installToolbar() {
    const button = document.getElementById('btnDownloadLaporanExcel');
    if (button && !button.dataset.exportBound) {
      button.dataset.exportBound = '1';
      button.addEventListener('click', async () => {
        const choice = await chooseLayout();
        if (!choice) return;
        const rows = currentDisplayedRows();
        button.disabled = true;
        const oldText = button.textContent;
        button.textContent = 'Menyiapkan Excel...';
        try {
          if (choice === 'form') await exportRows(rows, 'Daftar-Tampil-Form', COLUMNS_FORM);
          else await exportRows(rows, 'Daftar-Tampil-Database', COLUMNS);
        } finally {
          button.disabled = false;
          button.textContent = oldText || 'Download Excel';
        }
      });
    }
  }

  function injectStyles() {
    if (document.getElementById('ipsrsExcelExportStyles')) return;
    const style = document.createElement('style');
    style.id = 'ipsrsExcelExportStyles';
    style.textContent = [
      '.ipsrs-export-excel{border-color:#217346!important;color:#217346!important;font-weight:700!important}',
      '.ipsrs-export-single{font-size:11px!important;padding:5px 8px!important;margin:2px!important;border-color:#217346!important;color:#217346!important;white-space:nowrap!important}',
      '#reportCardList>.ipsrs-export-single{align-self:flex-start;margin-top:10px!important}',
      '.ipsrs-export-single:disabled,#btnDownloadLaporanExcel:disabled{opacity:.6;cursor:wait}'
    ].join('');
    document.head.appendChild(style);
  }

  function start() {
    injectStyles();
    const pageReady = window.__ipsrsPageReady && window.__ipsrsPageReady.laporan;
    if (pageReady && typeof pageReady.then === 'function') {
      pageReady.then(installToolbar).catch(error => console.warn('[IPSRS_EXCEL_EXPORT] Page not ready.', error));
    } else {
      installToolbar();
    }
  }

  start();
})();
