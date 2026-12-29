import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Jawaban tiruan status blokir: tes tampilan berjalan sebagai petugas yang tidak diblokir,
// tanpa bergantung pada server.
async function mockUnblockedLhiStatus(page){
  await page.route('**/functions/v1/lhi-block-status', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, blocked: false })
  }));
}

// Tes tidak boleh memanggil server produksi (temuan R139, 10-12-2026): sejak fungsi LHI menolak asal selain
// aplikasi resmi (R137), panggilan dari alamat tes lokal ditolak dan memunculkan galat. Semua tes memakai
// jawaban tiruan status blokir ini; tes yang butuh jawaban lain mendaftarkan tiruannya sendiri (yang terakhir dipakai).
// Audit ulang 12-12-2026: 51 pemanggilan ulang tiruan yang sama di dalam tes dihapus karena sudah dipasang di sini.
test.beforeEach(async ({ page }) => { await mockUnblockedLhiStatus(page); });

// These tests exercise authenticated app-shell UI without authenticating.
// The production global-lock renderer injects display:block!important into
// #loginScreen, so toggling only the .hidden class does not isolate the form.
// Hide that startup-only layer with an inline important rule for these tests.
async function exposeAppShellForIsolatedUiTest(page){
  await page.evaluate(() => {
    const login = document.getElementById('loginScreen');
    if(login){
      login.style.setProperty('display', 'none', 'important');
      login.setAttribute('aria-hidden', 'true');
    }
    const loading = document.getElementById('authLoading');
    if(loading) loading.style.setProperty('display', 'none', 'important');
    const shell = document.getElementById('appShell');
    if(shell){
      shell.classList.remove('hidden');
      shell.style.setProperty('display', 'flex', 'important');
      shell.style.setProperty('visibility', 'visible', 'important');
    }
    const content = document.querySelector('#appShell main.content');
    if(content){
      content.style.setProperty('display', 'block', 'important');
      content.style.setProperty('visibility', 'visible', 'important');
    }
    const input = document.getElementById('page-input');
    if(input){
      input.classList.add('active');
      input.style.setProperty('display', 'block', 'important');
      input.style.setProperty('visibility', 'visible', 'important');
    }
  });
}

test('IPSRS unauthenticated startup smoke test', async ({ page }) => {
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', error => consoleErrors.push(error.message));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#authLoading')).toBeAttached();
  await expect(page.locator('#loginScreen')).toBeAttached();
  await expect(page.locator('#appShell')).toBeAttached();
  await expect(page.locator('#page-dashboard')).toBeAttached({timeout:10000});
  await expect(page.locator('#page-laporan')).toBeAttached({timeout:10000});
  await expect(page.locator('#page-online')).toBeAttached({timeout:10000});
  await page.waitForTimeout(4000);
  const criticalErrors = consoleErrors.filter(msg =>
    !/favicon|Failed to load resource: the server responded with a status of 404/i.test(msg)
  );
  expect(criticalErrors, 'Critical browser console/page errors').toEqual([]);
});

test('IPSRS critical frontend assets are reachable', async ({ request }) => {
  const indexResponse = await request.get('/index.html');
  expect(indexResponse.ok(), '/index.html').toBeTruthy();
  const indexHtml = await indexResponse.text();
  // index.html memuat core; daftar resmi seluruh modul ada di core/manifest.js.
  const indexAssets = [...indexHtml.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/gi)].map(m => m[1]);
  expect(indexAssets.some(src => src.startsWith('core/manifest.js?v=')), 'index.html loads core/manifest.js').toBeTruthy();
  expect(indexAssets.some(src => src.startsWith('core/loader.js?v=')), 'index.html loads core/loader.js').toBeTruthy();
  const manifestResponse = await request.get('/core/manifest.js');
  expect(manifestResponse.ok(), '/core/manifest.js').toBeTruthy();
  const manifestText = await manifestResponse.text();
  const manifestAssets = [...manifestText.matchAll(/src:\s*'([^']+)'/g)].map(m => m[1]).filter(src => !/^https?:/i.test(src));
  const critical = [
    'core/app-core.js','core/navigation.js','core/init.js','modules/laporan-input/laporan-input.js','modules/dashboard/dashboard.js','core/config.js','modules/laporan/laporan-list.js','modules/auth/login-fast.js',
    'modules/dashboard/dashboard-loading-v2.js','modules/hak-akses/access-policy-ui.js','modules/master-data/master-data-management.js',
    'modules/laporan-input/required-fields-ui.js','modules/hak-akses/access-control.js','modules/laporan/kartu-laporan.js',
    'modules/laporan/laporan-loading-state.js','modules/laporan-input/lhi-draft-autosave.js','modules/kategori/kategori-modal.js',
    'modules/laporan/export-laporan-excel.js'
  ];
  for (const file of critical) {
    expect(manifestAssets.some(src => src.split('?')[0] === file), file + ' is registered in core/manifest.js').toBeTruthy();
  }
  const assets = ['/index.html', ...indexAssets.filter(src => !/^https?:/i.test(src)), ...manifestAssets]
    .map(src => '/' + src.replace(/^\.?\//, ''))
    .filter((v, i, a) => a.indexOf(v) === i);
  for (const path of assets) {
    const response = await request.get(path);
    expect(response.ok(), path).toBeTruthy();
  }
});

// Antrean jendela pengingat (permintaan KA IPSRS 12-12-2026): pengingat sesudah login tampil bergantian,
// satu per satu sesuai urutan, tidak bertumpuk. Sejak 13-12-2026 Laporan Belum Selesai 25 hari paling awal
// (10 Laporan lama, 20 Disiplin LHI, 30 Cek List, 40 Cadangan), dan giliran Laporan lama ditahan selama
// pemeriksaan ke server sehingga tetap pertama walau jawabannya datang belakangan.
test('core hooks: login reminders are queued and shown one at a time in priority order', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.IPSRS && IPSRS.hooks && typeof IPSRS.hooks.tahanJendela === 'function', null, { timeout: 20000 });
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', token: 't' });
    window.__buatUji = (id) => () => { const d = document.createElement('div'); d.id = id; d.className = 'uji-jendela'; d.textContent = id; document.body.appendChild(d); };
    IPSRS.hooks.tahanJendela('ujiLaporanLama', 10, 'uji');   // Laporan lama masih memeriksa ke server
    IPSRS.hooks.antreJendela('ujiCadangan', 40, window.__buatUji('ujiCadangan'), 'uji');
    IPSRS.hooks.antreJendela('ujiDisiplin', 20, window.__buatUji('ujiDisiplin'), 'uji');
    IPSRS.hooks.antreJendela('ujiCekList', 30, () => {}, 'uji');   // memutuskan tidak tampil: giliran dilewati
  });
  const terbuka = () => page.evaluate(() => Array.from(document.querySelectorAll('.uji-jendela')).map(x => x.id));
  // Selama ditahan, jendela lain tidak mendahului walau jeda kumpul (800 ms) sudah lewat.
  await page.waitForTimeout(1500);
  expect(await terbuka()).toEqual([]);
  await page.evaluate(() => IPSRS.hooks.antreJendela('ujiLaporanLama', 10, window.__buatUji('ujiLaporanLama'), 'uji'));
  await expect.poll(terbuka).toEqual(['ujiLaporanLama']);
  await page.waitForTimeout(600);
  expect(await terbuka()).toEqual(['ujiLaporanLama']);
  for (const [tutup, berikut] of [['ujiLaporanLama', 'ujiDisiplin'], ['ujiDisiplin', 'ujiCadangan']]) {
    await page.evaluate((id) => document.getElementById(id).remove(), tutup);
    await expect.poll(terbuka).toEqual([berikut]);
  }
  await page.evaluate(() => document.getElementById('ujiCadangan').remove());
  await page.waitForTimeout(500);
  expect(await terbuka()).toEqual([]);
  // Tahanan yang dilepas tanpa jendela (tidak ada laporan lama) tidak menahan pengingat lain.
  await page.evaluate(() => {
    IPSRS.hooks.tahanJendela('ujiLaporanLama', 10, 'uji');
    IPSRS.hooks.antreJendela('ujiDisiplin', 20, window.__buatUji('ujiDisiplin'), 'uji');
    setTimeout(() => IPSRS.hooks.lepasJendela('ujiLaporanLama'), 300);
  });
  await expect.poll(terbuka).toEqual(['ujiDisiplin']);
});

// Permintaan KA IPSRS 13-12-2026: dengan modul asli, pengingat Laporan Belum Selesai 25 hari tampil pertama
// walau jawaban server datang 2,5 detik sesudah pengingat lain (Disiplin LHI) sudah menunggu.
test('old report reminder is shown first after login even when its server check answers late', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsCheckOldReportReminder === 'function' && IPSRS.hooks && typeof IPSRS.hooks.tahanJendela === 'function', null, { timeout: 15000 });
  const muncul = await page.evaluate(async () => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', token: 't' });
    const iso = (d) => { const x = new Date(Date.now() - d * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.__ipsrsFetchOverdueReports = () => new Promise(r => setTimeout(() => r({ ok: true, data: [{ ID: 'R-LAMA', Tanggal: iso(30), Status: 'Belum Selesai', Item: 'Item Lama', Ruang: 'R1', MasalahKegiatan: 'x', Tindakan: 'y' }] }), 2500));
    const urut = [];
    new MutationObserver(() => {
      for (const id of ['ipsrsOldReportReminder', 'ujiDisiplin']) if (document.getElementById(id) && !urut.includes(id)) urut.push(id);
    }).observe(document.body, { childList: true, subtree: true });
    IPSRS.hooks.emit('login:success', {});
    IPSRS.hooks.antreJendela('ujiDisiplin', 20, () => { const d = document.createElement('div'); d.id = 'ujiDisiplin'; document.body.appendChild(d); }, 'uji');
    for (let i = 0; i < 60 && !document.getElementById('ipsrsOldReportReminder'); i++) await new Promise(r => setTimeout(r, 100));
    const saatLaporanTampil = urut.slice();
    document.getElementById('ipsrsOldReportReminder')?.remove();
    for (let i = 0; i < 30 && !document.getElementById('ujiDisiplin'); i++) await new Promise(r => setTimeout(r, 100));
    return { saatLaporanTampil, akhir: urut };
  });
  expect(muncul).toEqual({ saatLaporanTampil: ['ipsrsOldReportReminder'], akhir: ['ipsrsOldReportReminder', 'ujiDisiplin'] });
});

// Permintaan KA IPSRS 13-12-2026 (celah ditutup 16-12-2026): pengingat lain yang masuk antrean SELAMA proses login
// (sebelum login selesai, misalnya pemeriksa Disiplin LHI tiap 10 detik) tetap menunggu sampai pengingat Laporan
// Belum Selesai 25 hari tampil dan ditutup.
test('old report reminder stays first even if another reminder is queued while login is still running', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsCheckOldReportReminder === 'function' && IPSRS.hooks && typeof IPSRS.hooks.tahanJendela === 'function', null, { timeout: 15000 });
  const hasil = await page.evaluate(async () => {
    const iso = (d) => { const x = new Date(Date.now() - d * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    window.__ipsrsFetchOverdueReports = () => new Promise(r => setTimeout(() => r({ ok: true, data: [{ ID: 'R-LAMA', Tanggal: iso(30), Status: 'Belum Selesai', Item: 'Item Lama', Ruang: 'R1', MasalahKegiatan: 'x', Tindakan: 'y' }] }), 1000));
    const urut = [];
    new MutationObserver(() => {
      for (const id of ['ipsrsOldReportReminder', 'ujiDisiplin']) if (document.getElementById(id) && !urut.includes(id)) urut.push(id);
    }).observe(document.body, { childList: true, subtree: true });
    const intiLogin = async () => {
      window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', token: 't' });   // sesi sudah ada sebelum login selesai
      await new Promise(r => setTimeout(r, 200));
      IPSRS.hooks.antreJendela('ujiDisiplin', 20, () => { const d = document.createElement('div'); d.id = 'ujiDisiplin'; document.body.appendChild(d); }, 'uji');
      await new Promise(r => setTimeout(r, 1500));   // memuat data awal
      return true;
    };
    const ok = await IPSRS.hooks.invoke('performLogin', intiLogin, null, ['', '', false, null, false]);
    const saatLoginSelesai = urut.slice();
    IPSRS.hooks.emit('login:success', {});
    for (let i = 0; i < 60 && !document.getElementById('ipsrsOldReportReminder'); i++) await new Promise(r => setTimeout(r, 100));
    const saatLaporanTampil = urut.slice();
    document.getElementById('ipsrsOldReportReminder')?.remove();
    for (let i = 0; i < 30 && !document.getElementById('ujiDisiplin'); i++) await new Promise(r => setTimeout(r, 100));
    return { ok, saatLoginSelesai, saatLaporanTampil, akhir: urut };
  });
  expect(hasil).toEqual({ ok: true, saatLoginSelesai: [], saatLaporanTampil: ['ipsrsOldReportReminder'], akhir: ['ipsrsOldReportReminder', 'ujiDisiplin'] });
});

test('core hooks: modules extend core functions through official extension points', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.IPSRS && window.IPSRS.hooks && typeof window.goPage === 'function', null, { timeout: 15000 });
  await page.waitForFunction(() => {
    const d = window.IPSRS.hooks.describe();
    return (d.extensions.loadMonthlyRecap || []).length > 0;
  }, null, { timeout: 15000 });
  const described = await page.evaluate(() => window.IPSRS.hooks.describe());
  expect(described.extensions.performLogin).toEqual(['auth', 'laporan']);
  expect(described.extensions.goPage).toEqual(['monitoring-petugas', 'dashboard']);
  // 08-12-2026: penyaring Monitoring di tampilan dibuang; server sudah hanya mengirim petugas aktif.
  expect(described.extensions.authRun || []).toEqual([]);
  expect(described.extensions.canEditReport).toEqual(['hak-akses']);
  // 09-12-2026: pemuat, filter, dan tabel Laporan satu sumber di laporan-list.js (laporan-fast-v2.js dihapus);
  // yang tersisa hanya penanda muat dari laporan-loading-state.js.
  expect(described.extensions.applyFilters || []).toEqual([]);
  expect(described.extensions.renderReportTable || []).toEqual([]);
  expect(described.extensions.loadReportsBySelectedMonth).toEqual(['laporan']);
  expect(described.extensions.loadStaffMonitoring).toEqual(['laporan']);
  expect(described.extensions.loadMonthlyRecap).toEqual(['laporan']);
  expect(described.events['login:success']).toEqual(['hak-akses', 'lhi-disiplin', 'laporan', 'cadangan', 'modul-uji']);
  expect(described.events['hakakses:dirender']).toEqual(['modul-uji']);
  // Modul Cek List Utilitas mendengar dari dua berkasnya: form (cek-list-utilitas.js) dan grafik (cek-list-grafik.js).
  expect(described.events['modulUji:berubah']).toEqual(['cek-list-utilitas', 'cek-list-utilitas']);
  expect(described.events['forminput:direset']).toEqual(['cek-list-utilitas']);
  expect(described.events['forminput:terisi']).toEqual(['cek-list-utilitas']);
  expect(described.events['masterdata:berubah']).toEqual(['laporan', 'monitoring', 'cek-list-utilitas']);
});

// Pagar kegagalan modul (10-12-2026): modul yang gagal diunduh atau error saat dijalankan dilewati dan dicatat,
// sedangkan aplikasi dan modul lain tetap berjalan.
test('Module failure guard: a broken module is skipped and the rest of the app still starts', async ({ page }) => {
  await page.route(/modules\/rekap\/rekap\.js/, route => route.abort());
  await page.route(/modules\/monitoring\/monitoring\.js/, route => route.fulfill({
    status: 200, contentType: 'application/javascript', body: "throw new Error('uji modul rusak');"
  }));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-dashboard')).toBeAttached({ timeout: 15000 });
  await expect(page.locator('#page-laporan')).toBeAttached({ timeout: 15000 });
  await page.waitForFunction(() => typeof window.loadDashboard === 'function' && window.IPSRS && window.IPSRS.hooks
    && (window.IPSRS.hooks.describe().events['login:success'] || []).indexOf('cadangan') !== -1, null, { timeout: 15000 });
  const gagal = await page.evaluate(() => window.IPSRS.modulGagal.map(x => x.modul).sort());
  expect(gagal).toEqual(['monitoring', 'rekap']);
  await expect(page.locator('#loginScreen')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.auth-loading-text')).not.toHaveText(/Gagal memuat aplikasi/);
});

test('Hook guard: an extension that throws does not stop the core flow', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.IPSRS && window.IPSRS.hooks, null, { timeout: 15000 });
  const hasil = await page.evaluate(async () => {
    const H = window.IPSRS.hooks;
    H.extend('renderReportTable', function(){ throw new Error('uji'); }, 'modul-uji');
    const sinkron = H.invoke('renderReportTable', function(){ return 'inti jalan'; }, null, []);
    H.extend('authRun', async function(){ throw new Error('uji async'); }, 'modul-uji-async');
    const asinkron = await H.invoke('authRun', async function(aksi){ return 'api ' + aksi; }, null, ['apiWhoAmI']);
    let errorInti = '';
    try { H.invoke('renderReportTable', function(){ throw new Error('inti gagal'); }, null, []); }
    catch (e) { errorInti = e.message; }
    return { sinkron, asinkron, errorInti, tercatat: window.IPSRS.perluasanGagal.map(x => x.modul) };
  });
  expect(hasil.sinkron).toBe('inti jalan');
  expect(hasil.asinkron).toBe('api apiWhoAmI');
  expect(hasil.errorInti).toBe('inti gagal');
  expect(hasil.tercatat).toEqual(expect.arrayContaining(['modul-uji', 'modul-uji-async']));
});

test('Excel export module and Daftar Laporan button load without login', async ({ page }) => {
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-laporan')).toBeAttached({ timeout: 10000 });
  await expect(page.locator('#btnDownloadLaporanExcel')).toBeAttached({ timeout: 10000 });
  const moduleLoaded = await page.evaluate(() => window.__IPSRS_EXCEL_EXPORT_V1 === true);
  expect(moduleLoaded, 'Excel export module initialized').toBeTruthy();
  expect(runtimeErrors, 'Excel export module must not introduce runtime errors').toEqual([]);
});

test('Excel export downloads only reports rendered in the current list', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#btnDownloadLaporanExcel')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => document.getElementById('btnDownloadLaporanExcel')?.dataset.exportBound === '1');

  // Set up synthetic visible rows only after the application has finished installing
  // the export handler, so normal page initialization cannot overwrite the test data.
  await page.evaluate(() => {
    document.getElementById('authLoading')?.classList.add('hidden');
    document.getElementById('appShell')?.classList.remove('hidden');
    document.getElementById('page-laporan')?.classList.add('active');
    document.getElementById('subtab-daftar')?.classList.remove('hidden');
    const reportOne = {
      ID: 'TEST-ONLY-1', Tanggal: '2026-10-22', Pukul: '08:00',
      Ruang: 'Ruang Uji', MasalahKegiatan: '=1+1', Tindakan: 'Uji ekspor',
      Petugas: 'Petugas Uji', Status: 'Selesai'
    };
    const reportTwo = {
      ID: 'TEST-ONLY-2', Tanggal: '2026-10-21', Pukul: '09:00',
      Ruang: 'Ruang Uji 2', MasalahKegiatan: 'Laporan bulan berjalan kedua',
      Tindakan: 'Uji ekspor kedua', Petugas: 'Petugas Uji', Status: 'Belum'
    };
    // Simulate two filtered reports for the selected month while only one
    // row is currently present in the DOM (e.g. a paginated table).
    window.__IPSRS_RENDERED_REPORT_ROWS = [reportOne, reportTwo];
    // Deterministic SheetJS stub: test the export handler without depending on a CDN.
    window.XLSX = {
      utils: {
        aoa_to_sheet: data => { window.__ipsrsExportTestData = data; return { '!ref': 'A1' }; },
        book_new: () => ({}),
        book_append_sheet: () => {}
      },
      writeFile: (_book, filename) => { window.__ipsrsExportTestFile = filename; }
    };
    document.getElementById('reportTableBody').innerHTML =
      '<tr data-report-id="TEST-ONLY-1"><td>synthetic test row</td></tr>';
  });
  // Pilihan 1: sesuai database (25 kolom).
  await page.locator('#btnDownloadLaporanExcel').click();
  await page.locator('#ipsrsExcelChoice [data-excel-choice="database"]').click();
  await page.waitForFunction(() => !!window.__ipsrsExportTestFile);
  const result = await page.evaluate(() => ({
    filename: window.__ipsrsExportTestFile,
    data: window.__ipsrsExportTestData
  }));
  expect(result.filename).toContain('Daftar-Tampil-Database');
  expect(result.filename).toMatch(/\.xlsx$/);
  expect(result.data).toHaveLength(3);
  expect(result.data[0]).toHaveLength(25);
  expect(result.data[1][0]).toBe('TEST-ONLY-1');
  expect(result.data[1][result.data[0].indexOf('Masalah/Kegiatan')]).toBe("'=1+1");
  expect(result.data[2][0]).toBe('TEST-ONLY-2');

  // Pilihan 2: sesuai Form Input (17 kolom), spare part/unit dalam satu set kolom.
  await page.evaluate(() => {
    window.__ipsrsExportTestFile = null;
    window.__IPSRS_RENDERED_REPORT_ROWS[0].Pelapor = 'Pelapor Uji';
    window.__IPSRS_RENDERED_REPORT_ROWS[0].SparePartUnitKind = 'SPARE PART / MATERIAL';
    window.__IPSRS_RENDERED_REPORT_ROWS[0].SparePartUnit = 'Kapasitor';
    window.__IPSRS_RENDERED_REPORT_ROWS[0].Jumlah = 2;
  });
  await page.locator('#btnDownloadLaporanExcel').click();
  await page.locator('#ipsrsExcelChoice [data-excel-choice="form"]').click();
  await page.waitForFunction(() => !!window.__ipsrsExportTestFile);
  const form = await page.evaluate(() => ({ filename: window.__ipsrsExportTestFile, data: window.__ipsrsExportTestData }));
  expect(form.filename).toContain('Daftar-Tampil-Form');
  expect(form.data[0]).toHaveLength(17);
  const col = name => form.data[0].indexOf(name);
  expect(form.data[1][col('Pelapor')]).toBe('Pelapor Uji');
  expect(form.data[1][col('Unit atau Spare Part')]).toBe('Spare Part/Material');
  expect(form.data[1][col('Nama Unit/Spare Part')]).toBe('Kapasitor');
  expect(form.data[1][col('Jumlah')]).toBe('2');
  expect(form.data[0]).not.toContain('ID Laporan');
  expect(form.data[1][col('Tanggal')]).toBe('22/10/2026');
  expect(result.data[1][result.data[0].indexOf('Tanggal')]).toBe('22/10/2026');

  // Batal: tidak ada file yang dibuat.
  await page.evaluate(() => { window.__ipsrsExportTestFile = null; });
  await page.locator('#btnDownloadLaporanExcel').click();
  await page.locator('#ipsrsExcelChoice [data-excel-choice=""]').click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__ipsrsExportTestFile)).toBeNull();
});

test('Individual report rows do not add duplicate Excel buttons', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#btnDownloadLaporanExcel')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => document.getElementById('btnDownloadLaporanExcel')?.dataset.exportBound === '1'
    && typeof window.renderReportTable === 'function', null, { timeout: 15000 });
  await page.evaluate(() => {
    document.getElementById('authLoading')?.classList.add('hidden');
    document.getElementById('appShell')?.classList.remove('hidden');
    document.getElementById('page-laporan')?.classList.add('active');
    document.getElementById('subtab-daftar')?.classList.remove('hidden');
    window.renderReportTable([{
      ID: 'TEST-DETAIL-1', Tanggal: '2026-10-22', Pukul: '09:00',
      Ruang: 'Ruang Detail Uji', NoLK: 'LK-TEST-1',
      MasalahKegiatan: 'Uji unduh per laporan', Tindakan: 'Verifikasi',
      Keterangan: 'Data sintetis', Petugas: 'Petugas Uji', Bidang: 'ME',
      Status: 'Selesai', Kategori: 'ME', AreaKerja: 'Ruang Uji',
      Item: 'Item Uji', CanEdit: false
    }]);
  });
  // Kebijakan UI saat ini: unduhan Excel tersedia melalui satu tombol toolbar,
  // bukan tombol tambahan di setiap baris laporan.
  await expect(page.locator('#reportTableBody .ipsrs-export-single')).toHaveCount(0);
  await expect(page.locator('#btnDownloadLaporanExcel')).toBeVisible();
});

test('Delete Report control is present but hidden outside edit mode', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const deleteButton = page.locator('#btnDeleteReport');
  await expect(deleteButton).toBeAttached();
  await expect(deleteButton).toBeHidden();
});

test('dashboard-load', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-dashboard')).toBeAttached({timeout:10000});
  await expect(page.locator('#DashBulan')).toBeAttached();
  await expect(page.locator('#statTotal')).toBeAttached();
  await expect(page.locator('#statSelesai')).toBeAttached();
  await expect(page.locator('#statBelum')).toBeAttached();
});

test('unfinished-drilldown', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const card = page.locator('#dashBelumSelesaiCard');
  await expect(card).toBeAttached({timeout:10000});
  await expect(card).toHaveAttribute('onclick', 'openDashboardUnfinishedReports()');
  const fnType = await page.evaluate(() => typeof window.openDashboardUnfinishedReports);
  expect(fnType).toBe('function');
});

test('dashboard-spare-part-table', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dashSparePartCard')).toBeAttached({timeout:10000});
  await expect(page.locator('#dashUnitBaruCard')).toBeAttached();
  await expect(page.locator('#dashSparePartStats')).toBeAttached();
  await expect(page.locator('#dashUnitBaruStats')).toBeAttached();
  await expect(page.locator('#statSparePartTotalQty')).toBeAttached();
  await expect(page.locator('#statUnitBaruTotalQty')).toBeAttached();
});

test('dashboard-mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const dashboard = page.locator('#page-dashboard');
  await expect(dashboard).toBeAttached({timeout:10000});
  const overflow = await dashboard.evaluate(el => el.scrollWidth > el.clientWidth);
  expect(overflow, 'Dashboard must not overflow horizontally on mobile').toBeFalsy();
  const tableWraps = page.locator('.dashboard-new-item-table-wrap');
  await expect(tableWraps).toHaveCount(2, { timeout: 10000 });
});

test('SPMU empty selectors have no placeholder helper text', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#spmuUnitChoice')).toBeAttached({timeout:10000});
  await expect(page.locator('#spmuSpareChoice')).toBeAttached({timeout:10000});
  await expect(page.locator('#spmuUnitTitle')).toHaveText('UNIT');
  await expect(page.locator('#spmuSpareTitle')).toHaveText('SPARE PART / MATERIAL');
  await expect(page.locator('#spmuUnitSummary')).toHaveText('');
  await expect(page.locator('#spmuSpareSummary')).toHaveText('');
  await expect(page.locator('#spmuUnitChoice')).not.toContainText('Pilih UNIT');
  await expect(page.locator('#spmuSpareChoice')).not.toContainText('Pilih SPARE PART / MATERIAL');
});

test('mobile-input-keyboard-scroll-keeps-next-field-visible-checkpoint-mode', async ({ page }) => {
  await page.addInitScript(() => {
    const mockVisualViewport = {
      offsetTop: 0, height: 430,
      addEventListener() {}, removeEventListener() {}
    };
    try {
      Object.defineProperty(window, 'visualViewport', {
        configurable: true, get: () => mockVisualViewport
      });
    } catch (_) {}
  });

  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const appShell = page.locator('#appShell');
  await expect(appShell).toBeAttached();
  // This test covers the authenticated app-shell keyboard layout, not the
  // global LHI lock overlay. Remove startup-only overlays in this isolated UI test.
  await exposeAppShellForIsolatedUiTest(page);

  const content = page.locator('main.content');
  const ruang = page.locator('#Ruang');
  const masalah = page.locator('#MasalahKegiatan');
  const tindakan = page.locator('#Tindakan');

  await expect(ruang).toBeAttached();
  await expect(masalah).toBeAttached();
  await expect(tindakan).toBeAttached();
  // Script aplikasi dimuat dinamis; tunggu sampai bagian aplikasi utama (pemasang handler keyboard)
  // selesai dimuat agar uji tidak gagal karena balapan waktu muat.
  await page.waitForFunction(() => typeof window.goPage === 'function', null, { timeout: 15000 });

  // Contract: production follows the 2026-10-05 checkpoint:
  // Android resizes the content viewport when the keyboard opens.
  const viewportMode = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewportMode).toContain('interactive-widget=resizes-content');

  // RUANG -> MASALAH/Kegiatan.
  await content.evaluate(el => { el.scrollTop = 0; });
  const masalahBefore = await masalah.evaluate(el => el.getBoundingClientRect().bottom);
  await ruang.focus();
  // Tunggu animasi gulir selesai (bukan jeda tetap) agar uji tidak gagal hanya karena mesin uji lambat.
  await expect.poll(() => masalah.evaluate(el => el.getBoundingClientRect().bottom), { timeout: 5000 })
    .toBeLessThanOrEqual(430 - 33);
  const masalahAfter = await masalah.evaluate(el => el.getBoundingClientRect().bottom);

  expect(masalahAfter, 'Masalah/Kegiatan must be above the keyboard after Ruang focus')
    .toBeLessThanOrEqual(430 - 33);
  expect(masalahAfter, 'Masalah/Kegiatan must move upward proportionally')
    .toBeLessThan(masalahBefore);

  // MASALAH/Kegiatan -> TINDAKAN
  await content.evaluate(el => { el.scrollTop = 0; });
  const tindakanBefore = await tindakan.evaluate(el => el.getBoundingClientRect().bottom);
  await masalah.focus();
  await expect.poll(() => tindakan.evaluate(el => el.getBoundingClientRect().bottom), { timeout: 5000 })
    .toBeLessThanOrEqual(430 - 33 + 1);
  const tindakanAfter = await tindakan.evaluate(el => el.getBoundingClientRect().bottom);

  // Allow 1 CSS px for sub-pixel layout rounding in Chromium mobile viewport metrics.
  expect(tindakanAfter, 'Tindakan must be above the keyboard after Masalah/Kegiatan focus')
    .toBeLessThanOrEqual(430 - 33 + 1);
  expect(tindakanAfter, 'Tindakan must move upward proportionally')
    .toBeLessThan(tindakanBefore);

  expect(runtimeErrors, 'No runtime error may abort keyboard next-field scroll').toEqual([]);
});

test('area picker Item Baru opens modal and preserves selected item when fields are populated', async ({ page }) => {
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => typeof window.buildAreaKerjaPicker_ === 'function', null, { timeout: 10000 });
  await exposeAppShellForIsolatedUiTest(page);
  await expect(page.locator('#itemModalBg')).toBeAttached({ timeout: 10000 });

  const setup = await page.evaluate(() => {
    const area = document.getElementById('AreaKerja');
    const item = document.getElementById('Item');
    if (!area || !item || typeof window.buildAreaKerjaPicker_ !== 'function') {
      return { areaExists: !!area, itemExists: !!item, pickerBuilder: typeof window.buildAreaKerjaPicker_ };
    }

    // Arrange a realistic, already-filled form locally. No API calls or writes.
    const areaName = 'M.E. Umum';
    if (![...area.options].some(o => o.value === areaName)) area.add(new Option(areaName, areaName));
    area.value = areaName;
    item.innerHTML = '';
    item.add(new Option('Pilih item…', ''));
    item.add(new Option('Lampu LED', 'Lampu LED'));
    item.add(new Option('+ Tambah Item Baru', '__ADD_NEW__'));
    item.value = 'Lampu LED';
    window.buildAreaKerjaPicker_();
    return {
      areaExists: true,
      itemExists: true,
      pickerBuilder: typeof window.buildAreaKerjaPicker_,
      selectedArea: area.value,
      selectedItem: item.value
    };
  });

  expect(setup.areaExists && setup.itemExists, 'Area and Item controls must exist').toBeTruthy();
  expect(setup.pickerBuilder, 'Real area picker builder must be callable').toBe('function');
  expect(setup.selectedArea).toBe('M.E. Umum');
  expect(setup.selectedItem).toBe('Lampu LED');

  await page.locator('#areaKerjaPicker .area-picker-trigger').click();
  await page.locator('.area-item-picker-group-head').filter({ hasText: 'M.E.' }).first().click();
  await page.locator('.area-item-picker-area[data-area-value="M.E. Umum"]').click();
  await page.locator('.area-item-picker-add-item').click();

  await expect(page.locator('#itemModalBg')).toBeVisible({ timeout: 2000 });
  await expect(page.locator('#itemBaruAreaLabel')).toHaveText('M.E. Umum');
  await expect(page.locator('#itemBaruInput')).toBeVisible();
  await expect(page.locator('#Item')).toHaveValue('Lampu LED');
  expect(runtimeErrors, 'No runtime errors in the real picker click path').toEqual([]);
});

test('add-item modal opens from input form when report fields are populated', async ({ page }) => {
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await exposeAppShellForIsolatedUiTest(page);

  // Modal harus tersedia bersama fragment input, tanpa menunggu fragment Laporan.
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  await expect(page.locator('#itemModalBg')).toBeAttached({ timeout: 10000 });
  await expect(page.locator('#itemBaruAreaLabel')).toBeAttached();
  await expect(page.locator('#itemBaruInput')).toBeAttached();
  // Tunggu script Form Input selesai dimuat (bukan hanya HTML-nya) agar uji tidak bergantung pada kecepatan mesin uji.
  await page.waitForFunction(() => typeof window.handleItemChange === 'function', null, { timeout: 15000 });

  // Isi form secara lokal saja. Tidak login, tidak memanggil simpan, dan tidak menulis ke API/DB.
  const setup = await page.evaluate(async () => {
    const values = {
      Tanggal: '2026-10-12',
      Pelapor: 'Uji Regresi',
      Ruang: 'Ruang Uji',
      MasalahKegiatan: 'Uji modal saat formulir terisi',
      Tindakan: 'Uji regresi tanpa menyimpan laporan'
    };
    const fields = {};
    for (const [id, value] of Object.entries(values)) {
      const el = document.getElementById(id);
      fields[id] = !!el;
      if (el) el.value = value;
    }

    const area = document.getElementById('AreaKerja');
    const item = document.getElementById('Item');
    if (area && ![...area.options].some(o => o.value === 'Rapat dan Pertemuan')) {
      area.add(new Option('Rapat dan Pertemuan', 'Rapat dan Pertemuan'));
    }
    if (area) area.value = 'Rapat dan Pertemuan';
    if (item && ![...item.options].some(o => o.value === '__ADD_NEW__')) {
      item.add(new Option('+ Tambah Item Baru', '__ADD_NEW__'));
    }
    if (item) item.value = '__ADD_NEW__';

    const handlerType = typeof window.handleItemChange;
    if (handlerType === 'function') window.handleItemChange();
    return new Promise(resolve => setTimeout(() => resolve({
      fields,
      areaExists: !!area,
      itemExists: !!item,
      handlerType,
      modalHasShow: !!document.getElementById('itemModalBg')?.classList.contains('show'),
      modalAreaLabel: document.getElementById('itemBaruAreaLabel')?.textContent
    }), 500));
  });

  expect(Object.values(setup.fields).every(Boolean), 'Representative report fields must exist').toBeTruthy();
  expect(setup.areaExists && setup.itemExists, 'Area and Item controls must exist').toBeTruthy();
  expect(setup.handlerType, 'The real Item change handler must be available').toBe('function');
  expect(setup.modalHasShow, 'Add-item modal must open after report fields have values').toBeTruthy();
  expect(setup.modalAreaLabel).toBe('Rapat dan Pertemuan');
  await expect(page.locator('#itemModalBg')).toBeVisible();
  expect(runtimeErrors, 'No runtime error may prevent opening the add-item modal').toEqual([]);
});

test('area picker stays open and explains when Item Baru is tapped without selecting an area', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  // Wadah #page-input sudah ada di index.html sebelum skrip dimuat; tunggu pemilih Area benar-benar siap.
  await page.waitForFunction(() => typeof window.buildAreaKerjaPicker_ === 'function' && document.getElementById('AreaKerja') && document.getElementById('Item'), null, { timeout: 20000 });
  await page.locator('#appShell').evaluate(el => el.classList.remove('hidden'));

  const setup = await page.evaluate(() => {
    const area = document.getElementById('AreaKerja');
    const item = document.getElementById('Item');
    if (!area || !item || typeof window.buildAreaKerjaPicker_ !== 'function') {
      return { ready: false, builder: typeof window.buildAreaKerjaPicker_ };
    }
    area.value = '';
    item.value = '';
    window.buildAreaKerjaPicker_();
    return { ready: true, areaValue: area.value };
  });
  expect(setup.ready, 'Real area picker builder must be available').toBeTruthy();
  expect(setup.areaValue).toBe('');

  await page.locator('#areaKerjaPicker .area-picker-trigger').click();
  await expect(page.locator('#areaItemPickerModalBg')).toBeVisible();
  await page.locator('.area-item-picker-add-item').click();

  await expect(page.locator('#areaItemPickerModalBg')).toBeVisible();
  await expect(page.locator('.area-item-picker-item-list'))
    .toContainText('Pilih sub-area di kolom kiri dulu, lalu tekan Item Baru.');
  await expect(page.locator('#itemModalBg')).not.toBeVisible();
});

test('direct Area Kerja group selection is retained for Item Baru', async ({ page }) => {
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  // Wadah #page-input sudah ada di index.html sebelum skrip dimuat; tunggu pemilih Area benar-benar siap.
  await page.waitForFunction(() => typeof window.buildAreaKerjaPicker_ === 'function' && document.getElementById('AreaKerja') && document.getElementById('Item'), null, { timeout: 20000 });
  await page.locator('#appShell').evaluate(el => el.classList.remove('hidden'));

  const setup = await page.evaluate(() => {
    const area = document.getElementById('AreaKerja');
    const item = document.getElementById('Item');
    if (!area || !item || typeof window.buildAreaKerjaPicker_ !== 'function') return false;
    if (![...area.options].some(o => o.value.trim().toLowerCase() === 'rapat/pertemuan')) {
      area.add(new Option('Rapat/Pertemuan', 'Rapat/Pertemuan'));
    }
    area.value = '';
    item.value = '';
    // Reproduce the production lifecycle: picker is built more than once before use.
    window.buildAreaKerjaPicker_();
    window.buildAreaKerjaPicker_();
    return [...area.options].some(o => o.value.trim().toLowerCase() === 'rapat/pertemuan');
  });
  expect(setup, 'Rapat/Pertemuan direct area must exist').toBeTruthy();

  await page.locator('#areaKerjaPicker .area-picker-trigger').click();
  await page.locator('.area-item-picker-group-head').filter({ hasText: 'Rapat/Pertemuan' }).click();
  await expect(page.locator('.area-item-picker-item-list')).not.toContainText('Pilih kelompok dan area kerja');
  await page.locator('.area-item-picker-add-item').click();

  await expect(page.locator('#itemModalBg')).toBeVisible({ timeout: 2500 });
  await expect(page.locator('#itemBaruAreaLabel')).toHaveText('Rapat/Pertemuan');
  expect(runtimeErrors, 'No runtime errors for direct group selection').toEqual([]);
});

test('server notice keeps ESTAFET inline and paragraph text justified', async ({ page }) => {
  // Diperiksa dari tampilan yang benar-benar dirender (gaya ada di lhi-disiplin.css sejak 09-12-2026).
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.renderLhiGlobalBlockScreen_ === 'function', null, { timeout: 20000 });
  const r = await page.evaluate(() => {
    window.renderLhiGlobalBlockScreen_('x', { noncompliant_staff: [] });
    const notice = document.querySelector('#loginScreen .lhi-server-notice');
    const heading = notice.querySelector(':scope > strong');
    const p = notice.querySelector('p');
    const estafet = p.querySelector('strong');
    return { heading: getComputedStyle(heading).display, estafet: getComputedStyle(estafet).display, estafetText: estafet.textContent,
      estafetColor: getComputedStyle(estafet).color, estafetWeight: getComputedStyle(estafet).fontWeight,
      align: getComputedStyle(p).textAlign, alignLast: getComputedStyle(p).textAlignLast, afterEstafet: estafet.nextSibling && estafet.nextSibling.textContent };
  });
  expect(r).toEqual({ heading: 'block', estafet: 'inline', estafetText: 'ESTAFET', estafetColor: 'rgb(192, 0, 0)', estafetWeight: '900', align: 'justify', alignLast: 'left', afterEstafet: '.' });
});

test('LHI successful CREATE confirmation clears the real input form after OK', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  await expect(page.locator('#page-laporan')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => !!window.__IPSRS_LHI_DRAFT_V1);
  await exposeAppShellForIsolatedUiTest(page);

  const setup = await page.evaluate(() => {
    sessionStorage.setItem('ipsrs_session_v1', JSON.stringify({
      staff_id: 'TEST-SAVE-RESET-STAFF', nama: 'Petugas Uji Simpan'
    }));
    const values = {
      Tanggal: '2026-12-03',
      Pukul: '08:00',
      Pelapor: 'Petugas Uji',
      NoLK: 'LK-RESET-01',
      Ruang: 'Briefing',
      MasalahKegiatan: 'Briefing',
      Tindakan: 'Briefing',
      SparePartUnitKind: 'UNIT',
      SparePartUnitStatus: 'BARU',
      SparePartUnit: 'Pompa uji',
      Type: 'T-01',
      Jumlah: '1',
      Keterangan: 'Uji reset'
    };
    for(const [id,value] of Object.entries(values)){
      const el=document.getElementById(id);
      if(el) el.value=value;
    }
    const api=window.__IPSRS_LHI_DRAFT_V1;
    const key=api.getStorageKey();
    api.saveNow();
    const stored=localStorage.getItem(key);
    const modal=document.getElementById('saveSuccessModalBg');
    if(modal) modal.classList.add('show');
    return {key,stored:!!stored,closeHandler:typeof window.closeSaveSuccessModal};
  });
  expect(setup.stored, 'A report draft exists before successful-save confirmation').toBeTruthy();
  expect(setup.closeHandler, 'The real OK handler must be globally callable').toBe('function');

  // Gunakan klik browser sungguhan pada tombol OK, bukan memanggil handler dari evaluate.
  await page.locator('#saveSuccessModalBg button').filter({ hasText: 'OK' }).click();
  // Tunggu tanda selesai reset dari aplikasi, bukan jeda tetap.
  await expect(page.locator('#lhiDraftAutosaveNotice [data-draft-label]')).toContainText('Laporan berhasil disimpan', { timeout: 5000 });
  await expect.poll(() => page.evaluate(() => document.getElementById('Ruang')?.value), { timeout: 5000 }).toBe('');

  const after = await page.evaluate(key => {
    const ids = ['Pelapor','NoLK','Ruang','MasalahKegiatan','Tindakan','SparePartUnit','Type','Jumlah','Keterangan','Kategori','AreaKerja','Item','Status'];
    const values = Object.fromEntries(ids.map(id => [id, document.getElementById(id)?.value ?? null]));
    return {
      values,
      draft: localStorage.getItem(key),
      label: document.querySelector('#lhiDraftAutosaveNotice [data-draft-label]')?.textContent || ''
    };
  }, setup.key);
  for(const [id,value] of Object.entries(after.values)){
    expect(value, id + ' must be empty after CREATE confirmation').toBe('');
  }
  expect(after.draft, 'The previous local draft must be deleted after OK').toBeNull();
  expect(after.label).toContain('Laporan berhasil disimpan');
});

test('LHI draft autosave persists locally and isolates each staff member', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => !!window.__IPSRS_LHI_DRAFT_V1);

  const result = await page.evaluate(() => {
    const api = window.__IPSRS_LHI_DRAFT_V1;
    const sessionKey = 'ipsrs_session_v1';
    sessionStorage.setItem(sessionKey, JSON.stringify({
      staff_id: 'TEST-DRAFT-STAFF-A', nama: 'Petugas Uji A'
    }));

    const key = api.getStorageKey();
    const ruang = document.getElementById('Ruang');
    const masalah = document.getElementById('MasalahKegiatan');
    const tindakan = document.getElementById('Tindakan');
    ruang.value = 'Ruang Uji Draft';
    masalah.value = 'Pemeriksaan pompa transfer';
    tindakan.value = 'Pengecekan panel dan motor';
    const saved = api.saveNow();
    const stored = JSON.parse(localStorage.getItem(key) || 'null');

    ruang.value = '';
    masalah.value = '';
    tindakan.value = '';
    sessionStorage.setItem(sessionKey, JSON.stringify({
      staff_id: 'TEST-DRAFT-STAFF-B', nama: 'Petugas Uji B'
    }));
    const otherStaffRestore = api.restoreNow();
    const otherStaffFieldsStayedEmpty =
      ruang.value === '' && masalah.value === '' && tindakan.value === '';

    sessionStorage.setItem(sessionKey, JSON.stringify({
      staff_id: 'TEST-DRAFT-STAFF-A', nama: 'Petugas Uji A'
    }));
    const restored = api.restoreNow();
    const restoredValues = {
      ruang: ruang.value,
      masalah: masalah.value,
      tindakan: tindakan.value
    };

    const successModal = document.getElementById('saveSuccessModalBg');

    return {
      key, saved, storedStaffId: stored && stored.staffId,
      otherStaffRestore, otherStaffFieldsStayedEmpty,
      restored, restoredValues, successModalAvailable: !!successModal
    };
  });

  expect(result.saved, 'Draft must be saved to localStorage').toBeTruthy();
  expect(result.storedStaffId).toBe('TEST-DRAFT-STAFF-A');
  expect(result.otherStaffRestore, 'A different staff member must not restore another staff draft').toBeFalsy();
  expect(result.otherStaffFieldsStayedEmpty).toBeTruthy();
  expect(result.restored).toBeTruthy();
  expect(result.restoredValues).toEqual({
    ruang: 'Ruang Uji Draft',
    masalah: 'Pemeriksaan pompa transfer',
    tindakan: 'Pengecekan panel dan motor'
  });
  expect(result.successModalAvailable).toBeTruthy();
  // Let change events raised during restoration finish before simulating the
  // successful-save modal; this mirrors the real app's post-save reset path.
  await page.waitForTimeout(25);
  await page.evaluate(() => window.__IPSRS_LHI_DRAFT_V1.clear());
  await expect.poll(async () => page.evaluate(key => localStorage.getItem(key), result.key))
    .toBeNull();
  await expect(page.locator('#lhiDraftAutosaveNotice [data-draft-label]'))
    .toHaveText('Laporan berhasil disimpan — draft lama sudah dibersihkan');
  // A queued autosave after clear must not recreate the old draft.
  await page.evaluate(() => window.__IPSRS_LHI_DRAFT_V1.saveNow());
  await expect.poll(async () => page.evaluate(key => localStorage.getItem(key), result.key))
    .toBeNull();
  const restoreBlockedAfterClear = await page.evaluate(() => window.__IPSRS_LHI_DRAFT_V1.restoreNow());
  expect(restoreBlockedAfterClear, 'A cleared draft must not be restored by the page activation observer').toBeFalsy();
  // Blur after Save + OK must not reactivate autosave or recreate the previous draft.
  await page.locator('#Ruang').evaluate(el => el.dispatchEvent(new Event('focusout', { bubbles: true })));
  await page.evaluate(() => window.__IPSRS_LHI_DRAFT_V1.saveNow());
  await expect.poll(async () => page.evaluate(key => localStorage.getItem(key), result.key)).toBeNull();
  // Synthetic events from reset/synchronization code must not unlock autosave
  // or recreate the previous report draft after successful save.
  await page.locator('#Ruang').evaluate(el => {
    el.value = 'Briefing lama';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('click', { bubbles: true }));
  });
  await page.evaluate(() => window.__IPSRS_LHI_DRAFT_V1.saveNow());
  await expect.poll(async () => page.evaluate(key => localStorage.getItem(key), result.key))
    .toBeNull();
});

test('backup reminder asks KA IPSRS to back up and downloads one backup file', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsCheckBackupReminder === 'function', null, { timeout: 15000 });
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS' });
    window.__backupCalls = [];
    window.authRun = async (fn, ...args) => {
      if (/Backup/.test(fn)) window.__backupCalls.push(fn);
      if (fn === 'apiGetBackupStatus') return { ok: true, last_backup_at: null, days_since: null, due: true, interval_days: 30, tables: ['reports', 'staff'] };
      if (fn === 'apiExportBackupTable') return { ok: true, table: args[0], count: 1, rows: [{ id: 1 }] };
      if (fn === 'apiRecordBackupDone') return { ok: true, last_backup_at: new Date().toISOString() };
      return { ok: true };
    };
    try { localStorage.clear(); } catch (_e) {}
    window.__ipsrsCheckBackupReminder();
  });
  const notice = page.locator('#ipsrsBackupReminder');
  await expect(notice).toBeVisible({ timeout: 10000 });
  await expect(notice).toContainText('hardisk eksternal');
  await expect(notice).toContainText('Google Drive');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    notice.locator('[data-backup-run]').click()
  ]);
  expect(download.suggestedFilename()).toMatch(/^cadangan-lhi-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(notice).toContainText('sudah diunduh');
  const calls = await page.evaluate(() => window.__backupCalls);
  expect(calls).toEqual(['apiGetBackupStatus', 'apiGetBackupStatus', 'apiExportBackupTable', 'apiExportBackupTable', 'apiRecordBackupDone']);
});

// Modul Jejak Audit (10-12-2026, keputusan KA IPSRS: layar khusus KA).
test('Jejak Audit: KA opens the audit trail, filters, pages, and downloads Excel; others cannot open it', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.bukaJejakAudit === 'function', null, { timeout: 15000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS' });
    window.__calls = [];
    window.authRun = async (fn, arg) => {
      window.__calls.push([fn, arg ? JSON.parse(JSON.stringify(arg)) : null]);
      if (fn === 'apiListStaff') return { ok: true, data: [{ staff_id: 'S1', nama: 'Petugas Uji' }] };
      if (fn === 'apiGetJejakAuditJenis') return { ok: true, data: [{ action: 'LOGIN', jumlah: 5 }, { action: 'DELETE_REPORT', jumlah: 1 }] };
      if (fn === 'apiGetJejakAudit') {
        const h = arg.halaman || 0;
        return { ok: true, total: 150, halaman: h, ukuran: 100, data: Array.from({ length: h ? 50 : 100 }, (_v, i) => ({
          audit_id: i, timestamp: '2026-12-10T01:00:00Z', staff_id: 'S1', action: i === 0 ? 'DELETE_REPORT' : 'LOGIN',
          report_id: i === 0 ? 'R-1' : null, keterangan: i === 0 ? 'Hapus <b>uji</b>' : '', field_changed: null, old_value: null, new_value: null
        })) };
      }
      if (fn === 'apiUnduhJejakAudit') return { ok: true, data: [{ timestamp: '2026-12-10T01:00:00Z', staff_id: 'S1', action: 'LOGIN' }], saringan: { dari: '2026-12-01', sampai: '2026-12-10' } };
      return { ok: true };
    };
    window.XLSX = { utils: { aoa_to_sheet: (rows) => ({ __rows: rows }), encode_cell: () => 'A1', book_new: () => ({}), book_append_sheet: () => {} },
      writeFile: (_wb, name) => { window.__file = name; } };
  });
  await page.evaluate(() => window.bukaJejakAudit());
  const modal = page.locator('#jejakAuditModal');
  await expect(modal).toBeVisible();
  await expect(modal.locator('.jejak-audit-kartu')).toHaveCount(100);
  await expect(modal).toContainText('Menampilkan 1 sampai 100 dari 150 catatan');
  const pertama = modal.locator('.jejak-audit-kartu').first();
  await expect(pertama).toContainText('Laporan dihapus');
  await expect(pertama).toContainText('Petugas Uji');
  await expect(pertama).toContainText('10/12/2026, Pukul 08:00');
  await expect(pertama).toContainText('Hapus <b>uji</b>');
  await expect(modal.locator('.jejak-audit-kartu b')).toHaveCount(0);
  await expect(modal.locator('[data-jejak-aksi] option')).toHaveCount(3);
  await expect(modal.locator('[data-jejak-sebelum]')).toBeDisabled();
  await modal.locator('[data-jejak-sesudah]').click();
  await expect(modal).toContainText('Menampilkan 101 sampai 150 dari 150 catatan');
  await expect(modal.locator('[data-jejak-sesudah]')).toBeDisabled();
  await modal.locator('[data-jejak-aksi]').selectOption('LOGIN');
  await modal.locator('[data-jejak-tampil]').click();
  await expect(modal).toContainText('Menampilkan 1 sampai 100 dari 150 catatan');
  await modal.locator('[data-jejak-unduh]').click();
  await expect.poll(() => page.evaluate(() => window.__file)).toBe('jejak-audit-2026-12-01-sampai-2026-12-10.xlsx');
  const calls = await page.evaluate(() => window.__calls);
  const terakhir = calls.filter(c => c[0] === 'apiGetJejakAudit').pop();
  expect(terakhir[1].aksi).toBe('LOGIN');
  expect(terakhir[1].halaman).toBe(0);
  expect(calls.filter(c => c[0] === 'apiUnduhJejakAudit')[0][1].aksi).toBe('LOGIN');
  await modal.locator('[data-jejak-tutup]').click();
  await expect(modal).toBeHidden();
  await page.evaluate(() => { window.getSession = () => ({ role: 'STAF', staff_id: 'S1' }); window.bukaJejakAudit(); });
  await expect(modal).toBeHidden();
});

// Modul SISTEM_INFO (menu logo): Info Sistem menampilkan versi dari server, dan bagian Manajemen memuat
// bagian milik modul lain (Cadangan Data, Jejak Audit) tanpa modul itu mengubah file sistem-info.
test('Menu logo: Info Sistem shows server versions and Manajemen hosts the Cadangan and Jejak Audit sections', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.bukaJejakAudit === 'function' && document.getElementById('logoChoiceSystemInfo'), null, { timeout: 15000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS' });
    window.authRun = async (fn) => {
      if (fn === 'apiGetSystemInfo') return { ok: true, data: { api_version: 'uji-api-123', database_migration: '20261210080000' } };
      if (fn === 'apiGetBackupStatus') return { ok: true, last_backup_at: null, days_since: null, due: true, interval_days: 30, tables: [] };
      return { ok: true, data: [] };
    };
  });
  await page.evaluate(() => document.getElementById('logoChoiceSystemInfo').click());
  await expect(page.locator('#systemInfoContent')).toContainText('uji-api-123', { timeout: 10000 });
  await expect(page.locator('#systemInfoContent')).toContainText('20261210080000');
  await page.evaluate(() => document.getElementById('logoChoiceManagement').click());
  await expect(page.locator('#masterDataManagementPanel')).toBeVisible();
  await expect(page.locator('#ipsrsBackupSection')).toContainText('Cadangan Data');
  await expect(page.locator('#ipsrsJejakAuditSection')).toContainText('Jejak Audit');
  await expect(page.locator('#masterDataManagementPanel > h4')).toHaveCSS('margin-bottom', '8px');
});

// Cek ulang posisi modul 10-12-2026: saringan Laporan diisi modul Laporan sendiri dari peristiwa masterdata:berubah.
// Bug A: "Semua area" hilang setelah data master dimuat. Bug B: pilihan kartu Dashboard (__DASH_) ikut terhapus.
test('Laporan filters keep built-in options when master data changes', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ipsrsPageReady && window.__ipsrsPageReady.laporan && typeof window.appendAreaKerjaOption === 'function', null, { timeout: 15000 });
  await page.evaluate(() => window.__ipsrsPageReady.laporan);
  await page.waitForFunction(() => document.getElementById('FilterArea'), null, { timeout: 10000 });
  await page.evaluate(() => window.appendAreaKerjaOption('AREA UJI POSISI'));
  const area = await page.evaluate(() => Array.from(document.getElementById('FilterArea').options).map(o => [o.value, o.text]));
  expect(area[0]).toEqual(['', 'Semua area']);
  expect(area.some(o => o[0] === 'AREA UJI POSISI')).toBe(true);
  const kategori = await page.evaluate(() => Array.from(document.getElementById('FilterKategori').options).map(o => o.value));
  expect(kategori[0]).toBe('');
  expect(kategori).toContain('__DASH_SPARE_PART__');
  expect(kategori).toContain('__DASH_UNIT_BARU__');
});

// Kartu Spare Part Baru / Unit Baru di Dashboard membuka Laporan lewat pintu tunggal bukaLaporan (modul Laporan).
test('Dashboard new-category card opens Laporan with the matching category filter', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.openDashboardNewCategory === 'function' && typeof window.bukaLaporan === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.laporan, null, { timeout: 15000 });
  await page.evaluate(() => window.__ipsrsPageReady.laporan);
  const hasil = await page.evaluate(() => {
    let dibuka = null;
    const asli = window.goPage;
    window.goPage = (nama) => { dibuka = nama; };
    try{ window.openDashboardNewCategory('unit'); } finally { window.goPage = asli; }
    const target = window.getDashboardCategoryTarget_();
    const nilai = document.getElementById('FilterKategori').value;
    window.clearDashboardCategoryTarget_();
    return { dibuka, target, nilai, sisa: window.getDashboardCategoryTarget_() };
  });
  expect(hasil).toEqual({ dibuka: 'laporan', target: 'unit', nilai: '__DASH_UNIT_BARU__', sisa: '' });
});

async function mockAuthRun(page, responses){
  await page.evaluate((responses) => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji' });
    window.__mockCalls = [];
    window.authRun = async (fn, ...args) => {
      window.__mockCalls.push(fn);
      return responses[fn] || { ok: true };
    };
  }, responses);
}

test('rekap bulanan renders per-staff recap and clears the loading indicator', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadMonthlyRecap === 'function' && document.getElementById('rekapStaffBody'), null, { timeout: 15000 });
  await mockAuthRun(page, {
    apiGetMonthlyRecap: {
      ok: true,
      ringkasan: { total_staff: 2, total_staff_days_sudah_isi: 9, total_staff_days_belum_isi: 3, persentase_kepatuhan: 75 },
      per_staff: [
        { nama: 'Petugas Uji A', jabatan: 'Teknisi', bidang: 'ME', sudah_isi_hari_bulan_ini: 5, belum_isi_hari_bulan_ini: 1, total_transaksi_bulan_ini: 7 },
        { nama: 'Petugas Uji B', jabatan: 'Teknisi', bidang: 'SIPIL', sudah_isi_hari_bulan_ini: 4, belum_isi_hari_bulan_ini: 2, total_transaksi_bulan_ini: 4 }
      ],
      per_bidang: []
    }
  });
  const ok = await page.evaluate(() => window.loadMonthlyRecap());
  expect(ok).toBe(true);
  await expect(page.locator('#rekapStaffBody tr')).toHaveCount(2);
  await expect(page.locator('#rekapStaffBody')).toContainText('Petugas Uji A');
  await expect(page.locator('#rekapSummaryGrid')).toContainText('75%');
  await expect(page.locator('#ipsrsLaporanLoadingOverlay')).toHaveCount(0, { timeout: 5000 });
});

test('monitoring harian counts filled and unfilled staff and clears the loading indicator', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadStaffMonitoring === 'function' && document.getElementById('monStaffGrid'), null, { timeout: 15000 });
  const staff = (nama, st) => ({ staff_id: nama, nama, jabatan: 'Teknisi', role_label: 'Staf', bidang: 'ME', status: 'Aktif', status_hari_ini: st, laporan_hari_ini: st === 'SUDAH_ISI' ? 1 : 0, sudah_isi_hari_bulan_ini: 3, belum_isi_hari_bulan_ini: 1, total_transaksi_bulan_ini: 3 });
  await mockAuthRun(page, {
    apiGetStaffMonitoring: { ok: true, data: [staff('Petugas Uji A', 'SUDAH_ISI'), staff('Petugas Uji B', 'BELUM_ISI')], hari_wajib_terhitung: 6, tanggal: '2026-12-06', bulan: '2026-12' }
  });
  const ok = await page.evaluate(() => window.loadStaffMonitoring());
  expect(ok).toBe(true);
  const grid = page.locator('#monStaffGrid');
  await expect(grid).toContainText('Petugas Uji A');
  await expect(grid).toContainText('Sudah Isi');
  await expect(grid).toContainText('Belum Isi');
  await expect(page.locator('#monSummaryGrid')).toContainText('50');
  await expect(page.locator('#ipsrsLaporanLoadingOverlay')).toHaveCount(0, { timeout: 5000 });
});

test('old report reminder lists only unfinished reports aged 25 days or more', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsCheckOldReportReminder === 'function', null, { timeout: 15000 });
  const iso = d => { const x = new Date(Date.now() - d * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  await mockAuthRun(page, {
    apiGetOverdueReports: { ok: true, data: [
      { ID: 'R-LAMA', Tanggal: iso(30), Status: 'Belum Selesai', Item: 'Item Lama Belum', Ruang: 'R1', MasalahKegiatan: 'x', Tindakan: 'y' },
      { ID: 'R-SELESAI', Tanggal: iso(40), Status: 'Selesai', Item: 'Item Lama Selesai', Ruang: 'R2', MasalahKegiatan: 'x', Tindakan: 'y' },
      { ID: 'R-BARU', Tanggal: iso(3), Status: 'Belum Selesai', Item: 'Item Masih Baru', Ruang: 'R3', MasalahKegiatan: 'x', Tindakan: 'y' }
    ] }
  });
  await page.evaluate(() => window.__ipsrsCheckOldReportReminder());
  const box = page.locator('#ipsrsOldReportReminder');
  await expect(box).toBeVisible({ timeout: 10000 });
  await expect(box).toContainText('Item Lama Belum');
  await expect(box).not.toContainText('Item Lama Selesai');
  await expect(box).not.toContainText('Item Masih Baru');
});

test('desktop form input scrolls so Simpan is visible after choosing Item, keeping Item on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 640 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.goPage === 'function' && document.getElementById('btnSaveInput') && document.documentElement.dataset.desktopSaveScrollBound === '1', null, { timeout: 15000 });
  await page.evaluate(() => {
    const hide = id => { const e = document.getElementById(id); if (e) e.style.setProperty('display', 'none', 'important'); };
    hide('loginScreen'); hide('authLoading');
    const sh = document.getElementById('appShell'); sh.classList.remove('hidden'); sh.style.setProperty('display', 'flex', 'important');
    window.goPage('input');
  });
  // goPage mengembalikan posisi gulir ke atas sesaat setelah pindah halaman; tunggu sampai selesai.
  await page.waitForTimeout(1000);
  const pos = () => page.evaluate(() => {
    const c = document.querySelector('.content').getBoundingClientRect();
    return { top: c.top, bottom: c.bottom, item: document.getElementById('Item').getBoundingClientRect().top, save: document.getElementById('btnSaveInput').getBoundingClientRect().bottom };
  });
  const before = await pos();
  expect(before.save).toBeGreaterThan(before.bottom);
  await page.evaluate(() => {
    const s = document.getElementById('Item'); const o = document.createElement('option'); o.value = 'UJI'; o.textContent = 'Item uji'; s.appendChild(o);
    s.value = 'UJI'; s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect.poll(async () => { const p = await pos(); return p.save <= p.bottom; }, { timeout: 5000 }).toBe(true);
  const after = await pos();
  expect(after.item).toBeGreaterThanOrEqual(after.top);
});

test('Typing in Ruang does not shift the form (draft notice stays stable)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => !!window.__IPSRS_LHI_DRAFT_V1);
  await page.evaluate(() => {
    sessionStorage.setItem('ipsrs_session_v1', JSON.stringify({ staff_id: 'TEST-FLICKER', nama: 'Uji Kedip' }));
    const s = id => { const e = document.getElementById(id); if (e) e.style.setProperty('display', 'none', 'important'); };
    s('loginScreen'); s('authLoading');
    const sh = document.getElementById('appShell'); sh.classList.remove('hidden'); sh.style.setProperty('display', 'flex', 'important');
    goPage('input');
  });
  await page.waitForTimeout(1200);
  await page.locator('#Ruang').click();
  await page.keyboard.type('An');
  await page.waitForTimeout(1500);
  const measure = () => page.evaluate(() => {
    const n = document.getElementById('lhiDraftAutosaveNotice');
    return {
      top: Math.round(document.getElementById('Ruang').getBoundingClientRect().top),
      label: n ? n.querySelector('[data-draft-label]').textContent : ''
    };
  });
  const before = await measure();
  expect(before.label).toContain('Draft tersimpan');
  await page.evaluate(() => {
    window.__ruangTops = new Set();
    (function loop() { window.__ruangTops.add(Math.round(document.getElementById('Ruang').getBoundingClientRect().top)); if (!window.__stopLoop) requestAnimationFrame(loop); })();
  });
  for (const k of ['g', 'g', 'Backspace', 'r']) { await page.keyboard.press(k); await page.waitForTimeout(250); }
  await page.waitForTimeout(1200);
  const tops = await page.evaluate(() => { window.__stopLoop = true; return [...window.__ruangTops]; });
  expect(tops, 'Ruang field must not move while typing').toEqual([before.top]);
  expect((await measure()).label).toBe(before.label);
});

async function openInputAsStaff_(page, viewport) {
  await page.setViewportSize(viewport);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#page-input')).toBeAttached({ timeout: 10000 });
  await page.waitForFunction(() => typeof window.goPage === 'function' && typeof window.openSaveSuccessModal === 'function' && !!window.__IPSRS_LHI_DRAFT_V1, null, { timeout: 15000 });
  await page.evaluate(() => {
    sessionStorage.setItem('ipsrs_session_v1', JSON.stringify({ staff_id: 'TEST-SCROLL', nama: 'Uji Geser' }));
    const s = id => { const e = document.getElementById(id); if (e) e.style.setProperty('display', 'none', 'important'); };
    s('loginScreen'); s('authLoading');
    const sh = document.getElementById('appShell'); sh.classList.remove('hidden'); sh.style.setProperty('display', 'flex', 'important');
    goPage('input');
  });
  await page.waitForTimeout(1200);
}

async function recordScroll_(page, action, ms = 1200) {
  await page.evaluate(() => {
    const c = document.querySelector('.content'); window.__scrollSeq = []; const t0 = performance.now();
    (function loop() { const v = Math.round(c.scrollTop); const q = window.__scrollSeq; if (q[q.length - 1] !== v) q.push(v); if (performance.now() - t0 < 1500) requestAnimationFrame(loop); })();
  });
  await action();
  await page.waitForTimeout(ms);
  return page.evaluate(() => window.__scrollSeq);
}

function reversals_(seq) {
  let dir = 0, rev = 0;
  for (let i = 1; i < seq.length; i++) {
    if (Math.abs(seq[i] - seq[i - 1]) < 3) continue;
    const d = Math.sign(seq[i] - seq[i - 1]);
    if (dir && d !== dir) rev++;
    dir = d;
  }
  return rev;
}

for (const viewport of [{ width: 412, height: 860 }, { width: 1366, height: 768 }]) {
  test(`OK after save returns to the top in one move without bouncing (${viewport.width}px)`, async ({ page }) => {
    await openInputAsStaff_(page, viewport);
    await page.fill('#Ruang', 'Anggrek 5');
    await page.fill('#MasalahKegiatan', 'AC bocor');
    await page.fill('#Tindakan', 'Ganti selang');
    await page.evaluate(() => { document.querySelector('.content').scrollTop = 99999; document.activeElement && document.activeElement.blur(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => window.openSaveSuccessModal('Laporan berhasil disimpan.'));
    await page.waitForTimeout(300);
    const seq = await recordScroll_(page, () => page.locator('#saveSuccessModalBg button').filter({ hasText: 'OK' }).click());
    expect(reversals_(seq), 'scroll positions after OK: ' + seq.join(' > ')).toBe(0);
    expect(seq[seq.length - 1]).toBe(0);
    expect(await page.inputValue('#Ruang')).toBe('');
  });
}

test('Opening Unit/Spare Part does not jump the form behind the dialog', async ({ page }) => {
  await openInputAsStaff_(page, { width: 412, height: 860 });
  const choice = page.locator('#page-input .spmu-choice:visible').first();
  await choice.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  const seq = await recordScroll_(page, () => choice.click());
  expect(reversals_(seq), 'scroll positions after tapping Unit: ' + seq.join(' > ')).toBe(0);
});

test('escapeHtml also escapes quotes so text cannot break out of HTML attributes', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.escapeHtml === 'function' || typeof escapeHtml === 'function', null, { timeout: 15000 });
  const out = await page.evaluate(() => (window.escapeHtml || escapeHtml)('a"b\'c<d>&e'));
  expect(out).toBe('a&quot;b&#39;c&lt;d&gt;&amp;e');
  const injected = await page.evaluate(() => {
    const box = document.createElement('div');
    box.innerHTML = '<span title="' + (window.escapeHtml || escapeHtml)('x" onmouseover="window.__xss=1') + '">t</span>';
    return { attrs: box.firstChild.getAttributeNames(), title: box.firstChild.getAttribute('title') };
  });
  expect(injected.attrs).toEqual(['title']);
  expect(injected.title).toBe('x" onmouseover="window.__xss=1');
});

test('monitoring harian counts every staff without LHI today as unfilled, while the 2-day weekly leave quota keeps compliance', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadStaffMonitoring === 'function' && document.getElementById('monStaffGrid'), null, { timeout: 15000 });
  const staff = (nama, st) => ({ staff_id: nama, nama, jabatan: 'Teknisi', role_label: 'Staf', bidang: 'ME', status: 'Aktif', status_hari_ini: st, laporan_hari_ini: st === 'SUDAH_ISI' ? 1 : 0, sudah_isi_hari_bulan_ini: 3, belum_isi_hari_bulan_ini: 0, total_transaksi_bulan_ini: 3 });
  await mockAuthRun(page, {
    apiGetStaffMonitoring: { ok: true, data: [staff('Petugas Uji A', 'SUDAH_ISI'), staff('Petugas Uji Libur', 'BELUM_ISI_JATAH_LIBUR')], hari_wajib_terhitung: 4, tanggal: '2026-12-08', bulan: '2026-12' }
  });
  const ok = await page.evaluate(() => window.loadStaffMonitoring());
  expect(ok).toBe(true);
  // Teks jatah libur tidak ditampilkan (permintaan KA IPSRS 10-12-2026). Belum Isi Hari Ini menghitung semua yang
  // belum ada LHI hari ini (permintaan KA IPSRS 12-12-2026); jatah libur tetap tidak menurunkan kepatuhan (B2).
  await expect(page.locator('#monStaffGrid')).not.toContainText(/jatah libur/i);
  await expect(page.locator('#monStaffGrid .staff-monitor-card', { hasText: 'Petugas Uji Libur' })).toContainText('Belum Isi');
  const summary = page.locator('#monSummaryGrid');
  await expect(summary).toContainText('100%');
  await expect(summary.locator('.stat-card', { hasText: 'Belum Isi Hari Ini' }).locator('.s-value')).toHaveText('1');
  // Kalimat jumlah petugas dalam jatah libur dihapus atas permintaan KA IPSRS (10-12-2026).
  await expect(page.locator('#monMsg')).not.toContainText('masih dalam jatah libur');
});

test('Form Input dialogs exist before the Laporan page is mounted (S7)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('page-input') && document.getElementById('page-input').children.length > 0, null, { timeout: 15000 });
  const found = await page.evaluate(() => ['saveSuccessModalBg', 'areaModalBg'].map(id => {
    const el = document.getElementById(id);
    return el ? document.querySelectorAll('#' + id).length : 0;
  }));
  expect(found).toEqual([1, 1]);
  await page.waitForFunction(() => document.getElementById('page-laporan') && document.getElementById('page-laporan').children.length > 0, null, { timeout: 15000 });
  const afterLaporan = await page.evaluate(() => ['saveSuccessModalBg', 'areaModalBg'].map(id => document.querySelectorAll('#' + id).length));
  expect(afterLaporan).toEqual([1, 1]);
});

test('Logout without Ingat Saya clears the password field (S8)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.doLogout === 'function' && document.getElementById('loginPassword'), null, { timeout: 15000 });
  const cleared = await page.evaluate(() => {
    try { localStorage.removeItem('ipsrs_remember_v2'); localStorage.removeItem('ipsrs_remember_v1'); } catch (_e) {}
    const remember = document.getElementById('loginRemember');
    if (remember) remember.checked = false;
    document.getElementById('loginPassword').value = 'rahasia-uji';
    window.doLogout();
    return document.getElementById('loginPassword').value;
  });
  expect(cleared).toBe('');
});

test('Tambah Kategori is not offered because kategori baku is locked', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('page-input') && document.getElementById('page-input').children.length > 0, null, { timeout: 15000 });
  const leftovers = await page.evaluate(() => ({
    modal: !!document.getElementById('kategoriModalBg'),
    button: !!document.querySelector('[data-kat-add-new], .kategori-picker-add'),
    fn: typeof window.simpanKategoriBaru + typeof window.openTambahKategoriModal
  }));
  expect(leftovers).toEqual({ modal: false, button: false, fn: 'undefinedundefined' });
});

test('Dashboard status chart returns after an empty period (S9)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadDashboard === 'function' && document.getElementById('statusChart') && document.getElementById('DashBulan'), null, { timeout: 20000 });
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji' });
    const stats = (selesai, belum) => ({ ok: true, data: { total: selesai + belum, selesai, belum, kategori: [], area: [], staff: [], recent: [], monitoring_today: { data: [] } } });
    window.authRun = async (fn, bulan) => fn === 'apiDashboardStats' ? (bulan === '2026-01' ? stats(0, 0) : stats(3, 1)) : { ok: true };
    const sel = document.getElementById('DashBulan');
    ['2026-01', '2026-02'].forEach(v => { if (![...sel.options].some(o => o.value === v)) sel.add(new Option(v, v)); });
  });
  const state = await page.evaluate(async () => {
    const sel = document.getElementById('DashBulan');
    sel.value = '2026-01';
    await window.loadDashboard();
    const emptyShown = !!document.querySelector('.chart-wrap .chart-empty') && document.getElementById('statusChart').style.display === 'none';
    sel.value = '2026-02';
    await window.loadDashboard();
    const canvas = document.getElementById('statusChart');
    return {
      emptyShown,
      canvasBack: !!canvas && canvas.style.display !== 'none',
      emptyGone: !document.querySelector('.chart-wrap .chart-empty'),
      legend: document.getElementById('statusLegend').textContent.replace(/\s+/g, ' ').trim()
    };
  });
  expect(state.emptyShown).toBe(true);
  expect(state.canvasBack).toBe(true);
  expect(state.emptyGone).toBe(true);
  expect(state.legend).toContain('Selesai');
});

test('Filter Petugas Daftar Laporan does not load Dashboard behind Laporan (S10)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.selectAdminStaff === 'function' && document.getElementById('adminStaffSelect'), null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji' });
    window.__calls = [];
    window.authRun = async (fn) => { window.__calls.push(fn); return { ok: true, data: [] }; };
    const dashSel = document.getElementById('DashStaff');
    const before = dashSel ? dashSel.value : '';
    window.selectAdminStaff('STAF-UJI');
    await new Promise(r => setTimeout(r, 300));
    const overlay = document.getElementById('dashboardLoadingOverlay');
    return {
      dashboardCalls: window.__calls.filter(f => f === 'apiDashboardStats').length,
      overlayShown: !!(overlay && overlay.classList.contains('show')),
      dashUnchanged: (dashSel ? dashSel.value : '') === before
    };
  });
  expect(result).toEqual({ dashboardCalls: 0, overlayShown: false, dashUnchanged: true });
});

// Izin Edit Khusus (29-12-2026): target "Semua tim (kecuali KA IPSRS)" tersedia, dan izin aktif (kolom boolean)
// tampil AKTIF dengan tombol Cabut yang benar-benar mencabut (dulu tampil NONAKTIF dan tidak dapat dicabut).
test('Hak Akses edit permission offers Semua tim, replaces the Administrasi switch and shows boolean active permissions correctly', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenAccessPanel === 'function', null, { timeout: 20000 });
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.__kirim = [];
    window.authRun = async (fn, ...args) => {
      if (fn === 'apiGetAccessControl') return { ok: true, laporan_tim: 'AKTIF', lhi_global_block: 'NONAKTIF' };
      if (fn === 'apiListStaff') return { ok: true, data: [{ staff_id: 'KAIPSRS', nama: 'Herry', role: 'KA_IPSRS', status: 'Aktif' }, { staff_id: 'KASIE-ME', nama: 'Pantiarso', role: 'KASIE', status: 'Aktif' }, { staff_id: 'A1', nama: 'Andi', role: 'PETUGAS', status: 'Aktif' }] };
      if (fn === 'apiListEditPermissions') return { ok: true, data: [{ permission_id: 'P1', granted_to_staff_id: 'KASIE-ME', granted_to_staff_name: 'Pantiarso', target_staff_id: 'SEMUA_TIM', target_staff_name: 'Semua tim (kecuali KA IPSRS)', is_active: true }] };
      if (fn === 'apiSetEditPermission') { window.__kirim.push(args); return { ok: true }; }
      return { ok: true, data: null };
    };
  });
  await page.evaluate(() => window.__ipsrsOpenAccessPanel());
  await expect(page.locator('#permTarget input').first()).toHaveAttribute('value', 'SEMUA_TIM');
  // Saklar "Administrasi — Izin Edit" sudah digabung ke Izin Edit Khusus (29-12-2026).
  await expect(page.locator('#accessContent')).not.toContainText('Administrasi — Izin Edit');
  await expect(page.locator('#accessContent [data-key="ADMINISTRASI_EDIT"]')).toHaveCount(0);
  await expect(page.locator('#accessContent [data-key="LAPORAN_TIM"]')).toHaveCount(1);
  await expect(page.locator('#permTarget .access-target-item').first()).toHaveText('Semua tim (kecuali KA IPSRS)');
  const baris = page.locator('.access-table tbody tr').first();
  await expect(baris).toContainText('Semua tim (kecuali KA IPSRS)');
  await expect(baris.locator('td').nth(2)).toHaveText('AKTIF');
  await expect(baris.locator('button')).toHaveText('Cabut');
  await baris.locator('button').click();
  await expect.poll(() => page.evaluate(() => window.__kirim)).toEqual([['KASIE-ME', 'SEMUA_TIM', false]]);
  // Memberi izin Semua tim dari formulir: pilihan per petugas ikut dinonaktifkan.
  await page.locator('#permGrantee').selectOption('KASIE-ME');
  await page.locator('#permTarget input[value="SEMUA_TIM"]').check();
  await expect(page.locator('#permTarget input[value="A1"]')).toBeDisabled();
  await page.locator('button', { hasText: 'Simpan Izin' }).click();
  await expect.poll(() => page.evaluate(() => window.__kirim.length)).toBe(2);
  expect(await page.evaluate(() => window.__kirim[1])).toEqual(['KASIE-ME', 'SEMUA_TIM', true]);
});

// Izin Edit Khusus untuk beberapa petugas sekaligus (permintaan KA IPSRS 29-12-2026: ketua tim dengan 4 anak buah).
test('Hak Akses edit permission can be given for several staff at once', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenAccessPanel === 'function', null, { timeout: 20000 });
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.__kirim = [];
    const staf = [['KAIPSRS', 'Herry', 'KA_IPSRS'], ['KETUA', 'Ketua Tim', 'PETUGAS'], ['T1', 'Anggota 1', 'PETUGAS'], ['T2', 'Anggota 2', 'PETUGAS'], ['T3', 'Anggota 3', 'PETUGAS'], ['T4', 'Anggota 4', 'PETUGAS'], ['X9', 'Lain', 'PETUGAS']]
      .map(([staff_id, nama, role]) => ({ staff_id, nama, role, status: 'Aktif' }));
    window.authRun = async (fn, ...args) => {
      if (fn === 'apiGetAccessControl') return { ok: true, laporan_tim: 'AKTIF', lhi_global_block: 'NONAKTIF' };
      if (fn === 'apiListStaff') return { ok: true, data: staf };
      if (fn === 'apiListEditPermissions') return { ok: true, data: [] };
      if (fn === 'apiSetEditPermission') { window.__kirim.push(args); return args[1] === 'T3' ? { ok: false, msg: 'Uji gagal' } : { ok: true }; }
      return { ok: true, data: null };
    };
    window.__pesan = []; window.alert = (m) => window.__pesan.push(String(m));
  });
  await page.evaluate(() => window.__ipsrsOpenAccessPanel());
  await page.locator('#permGrantee').selectOption('KETUA');
  // Petugas yang diberi izin tidak muncul sebagai pilihan untuk dirinya sendiri; KA IPSRS tidak ada di daftar.
  await expect(page.locator('#permTarget .access-target-item[data-staf="KETUA"]')).toBeHidden();
  await expect(page.locator('#permTarget .access-target-item[data-staf="KAIPSRS"]')).toHaveCount(0);
  // Tanpa pilihan: ditolak tanpa memanggil server.
  await page.locator('button', { hasText: 'Simpan Izin' }).click();
  expect(await page.evaluate(() => [window.__kirim.length, window.__pesan[0]])).toEqual([0, 'Pilih minimal satu petugas atau Semua tim.']);
  for (const id of ['T1', 'T2', 'T3', 'T4']) await page.locator(`#permTarget input[value="${id}"]`).check();
  await expect(page.locator('#permTargetJumlah')).toHaveText('(4 petugas dipilih)');
  await page.locator('button', { hasText: 'Simpan Izin' }).click();
  await expect.poll(() => page.evaluate(() => window.__kirim.length)).toBe(4);
  expect(await page.evaluate(() => window.__kirim)).toEqual([['KETUA', 'T1', true], ['KETUA', 'T2', true], ['KETUA', 'T3', true], ['KETUA', 'T4', true]]);
  // Satu yang gagal disebut namanya; yang lain tetap tersimpan.
  await expect.poll(() => page.evaluate(() => window.__pesan[1] || '')).toContain('Anggota 3: Uji gagal');
});

test('Hak Akses button follows the logged-in account', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenAccessPanel === 'function', null, { timeout: 20000 });
  await page.evaluate(() => { window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' }); });
  await expect(page.locator('#accessBtn')).toHaveCount(1, { timeout: 5000 });
  await expect(page.locator('#accessBtn')).not.toHaveAttribute('hidden', '', { timeout: 5000 });
  await page.evaluate(() => { window.getSession = () => ({ role: 'STAF', staff_id: 'STAF-UJI', nama: 'Uji', token: 't2' }); });
  await expect(page.locator('#accessBtn')).toHaveAttribute('hidden', '', { timeout: 5000 });
  const opened = await page.evaluate(() => { window.__ipsrsOpenAccessPanel(); return document.getElementById('accessBg').classList.contains('show'); });
  expect(opened).toBe(false);
});

// Modul MODUL_UJI (MASTER_PROJECT Bagian 6.4): kartu Modul Uji Coba menumpang di panel Hak Akses lewat
// peristiwa hakakses:dirender, dan KA memindahkan modul ke tahap berikutnya.
test('Modul Uji Coba: KA sees the trial module card in Hak Akses and moves a module to the next stage', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenAccessPanel === 'function' && typeof window.modulUjiAktif === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.__ujiPanggilan = [];
    window.authRun = async (fn, data) => {
      window.__ujiPanggilan.push({ fn, data });
      if (fn === 'apiGetAccessControl') return { ok: true, laporan_tim: 'AKTIF', lhi_global_block: 'NONAKTIF' };
      if (fn === 'apiListStaff') return { ok: true, data: [{ staff_id: 'S1', nama: 'Petugas Satu', role: 'STAF', role_label: 'Staf', status: 'Aktif' }] };
      if (fn === 'apiGetLhiGraceStatus') return { ok: false };
      if (fn === 'apiGetModulUji') return { ok: true, hari_target: 30, data: [{ kode: 'cek-list', nama: 'Cek List Utilitas', keterangan: '', tahap: 'UJI_KA', nama_tahap: 'Uji KA', petugas_terpilih: [], error_7_hari: 0, error_terakhir_at: null, hari_lancar: 0, hari_target: 30, siap_tetap: false }] };
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [] };
      return { ok: true, data: [] };
    };
  });
  page.on('dialog', d => d.accept());
  await page.evaluate(() => window.__ipsrsOpenAccessPanel());
  const kartu = page.locator('#modulUjiKartu');
  await expect(kartu).toContainText('Cek List Utilitas', { timeout: 10000 });
  await expect(kartu).toContainText('Sementara');
  await kartu.locator('[data-modul-aksi="bertahap"]').click();
  await kartu.locator('input[type="checkbox"][value="S1"]').check();
  await kartu.locator('[data-simpan-pilih]').click();
  await expect.poll(() => page.evaluate(() => (window.__ujiPanggilan.find(x => x.fn === 'apiSetModulUji') || {}).data)).toEqual({ kode: 'cek-list', tahap: 'BERTAHAP', petugasTerpilih: ['S1'] });
});

// Modul baru tetap tersembunyi sampai server menyebutnya boleh dipakai akun ini; error modul uji di perangkat
// dikirim sekali, dan error modul yang tidak sedang diuji tidak dikirim.
test('Modul Uji: trial modules stay hidden until the server lists them and device errors are reported once', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function', null, { timeout: 20000 });
  expect(await page.evaluate(() => window.modulUjiAktif('cek-list'))).toBe(false);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'STAF', staff_id: 'S1', nama: 'Uji', token: 't' });
    window.__ujiPanggilan = [];
    window.__ujiBerubah = null;
    IPSRS.hooks.on('modulUji:berubah', p => { window.__ujiBerubah = p; }, 'uji');
    window.authRun = async (fn, data) => {
      window.__ujiPanggilan.push({ fn, data });
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list', tahap: 'BERTAHAP' }] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list') === true, null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__ujiBerubah)).toEqual({ modul: ['cek-list'] });
  await page.evaluate(() => {
    const kirim = (kode) => window.dispatchEvent(new ErrorEvent('error', { message: 'Uji error', filename: location.origin + '/modules/' + kode + '/a.js', lineno: 3 }));
    kirim('cek-list'); kirim('cek-list'); kirim('dashboard');
  });
  await expect.poll(() => page.evaluate(() => window.__ujiPanggilan.filter(x => x.fn === 'apiCatatErrorModul').map(x => x.data))).toEqual([{ kode: 'cek-list', pesan: 'Uji error (baris 3)' }]);
});

// Modul uji coba CEK_LIST_UTILITAS (11-12-2026): Form Input tetap biasa; di jendela Tanggal & Jam, setelah memilih
// tanggal lalu jam, akun yang diizinkan saklar memilih kiri OK Cek List (form biru, Kategori/Area Kerja/Item otomatis)
// atau kanan OK LHI (form biasa); akun lain tetap melihat tombol OK biasa.
test('Cek List Utilitas: allowed account chooses OK Cek List for a blue auto-filled form or OK LHI for the normal form; others see the normal form', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && document.getElementById('Pukul') && typeof window.setInputSelectValue === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  const masuk = async (modul) => page.evaluate((m) => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.authRun = async (fn) => fn === 'apiModulUjiSaya' ? { ok: true, modul: m } : { ok: true, data: [] };
    IPSRS.hooks.emit('login:success', {});
  }, modul);
  const nilai = () => page.evaluate(() => ['Kategori', 'AreaKerja', 'Item'].map(id => document.getElementById(id).value));
  const biru = () => page.evaluate(() => document.querySelector('#page-input .card').classList.contains('cek-list-aktif'));
  const pilihTanggalJam = async () => {
    await page.evaluate(() => window.openDateTimePicker());
    await page.locator('#datetimeDays button.datetime-day:not([disabled])').first().click();
    await page.locator('#datetimeGoTimeBtn').click();
    await page.locator('#datetimeHour [role="option"]').nth(8).click();
    await page.locator('#datetimeMinute [role="option"]').nth(1).click();
  };

  await masuk([{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }]);
  await expect(page.locator('#datetimeFooterTime')).toHaveClass(/cek-list-dua-tombol/, { timeout: 5000 });
  // Form Input tetap tampil seperti biasa sebelum memilih.
  await expect(page.locator('#Ruang')).toBeVisible();
  await expect(page.locator('#btnSaveInput')).toBeVisible();
  await pilihTanggalJam();
  // Di jendela jam: kiri OK Cek List, kanan OK LHI; tombol OK asli tersembunyi.
  const tombol = page.locator('#cekListTombolPilihan [data-cek-list]');
  expect((await tombol.allTextContents()).map(x => x.trim())).toEqual(['OK [Cek List]', 'OK [LHI]']);
  await expect(page.locator('#datetimeFooterTime > [onclick="applyDateTimePicker()"]')).toBeHidden();
  await page.locator('[data-cek-list="CEK_LIST"]').click();
  await expect(page.locator('#datetimePickerBackdrop')).toHaveClass(/hidden/);
  expect(await page.evaluate(() => !!document.getElementById('Tanggal').value && !!document.getElementById('Pukul').value)).toBe(true);
  expect(await biru()).toBe(true);
  await expect(page.locator('#cekListBanner')).toHaveCount(0);
  expect(await nilai()).toEqual(['PEMERIKSAAN / INSPEKSI', 'Cek List Utilitas', 'Cek List LVMDP + Gardu PLN + Chiller']);
  await expect(page.locator('#inputPageTitle')).toHaveText('Input Cek List');
  // Buka lagi Tanggal & Jam lalu OK LHI: kembali ke form biasa dan isian otomatis dikosongkan.
  await pilihTanggalJam();
  await page.locator('[data-cek-list="LHI"]').click();
  expect(await biru()).toBe(false);
  expect((await nilai()).slice(0, 2)).toEqual(['', '']);
  // Tombol Kembali ke LHI di kanan judul: sekali tekan kembali ke form biasa, tanggal dan jam tetap.
  await pilihTanggalJam();
  await page.locator('[data-cek-list="CEK_LIST"]').click();
  await expect(page.locator('#cekListKembali')).toBeVisible();
  const jamSebelum = await page.evaluate(() => document.getElementById('Pukul').value);
  await page.locator('#cekListKembali').click();
  expect(await biru()).toBe(false);
  await expect(page.locator('#cekListKembali')).toBeHidden();
  await expect(page.locator('#inputPageTitle')).toHaveText('Input Laporan');
  expect((await nilai()).slice(0, 2)).toEqual(['', '']);
  expect(await page.evaluate(() => document.getElementById('Pukul').value)).toBe(jamSebelum);
  // Form dikosongkan (misalnya sesudah simpan): mode Cek List berakhir.
  await pilihTanggalJam();
  await page.locator('[data-cek-list="CEK_LIST"]').click();
  expect(await biru()).toBe(true);
  await page.evaluate(() => IPSRS.hooks.emit('forminput:direset', { mode: 'CREATE' }));
  expect(await biru()).toBe(false);
  // Akun yang belum diizinkan saklar melihat tombol OK biasa.
  await masuk([]);
  await expect(page.locator('#datetimeFooterTime')).not.toHaveClass(/cek-list-dua-tombol/, { timeout: 5000 });
  await page.evaluate(() => window.openDateTimePicker());
  await page.locator('#datetimeDays button.datetime-day:not([disabled])').first().click();
  await page.locator('#datetimeGoTimeBtn').click();
  await expect(page.locator('#datetimeFooterTime > [onclick="applyDateTimePicker()"]')).toBeVisible();
  await expect(page.locator('#cekListTombolPilihan')).toBeHidden();
});

// Penjaga ronde Cek List (keputusan KA IPSRS 12-12-2026): lapis 1 area ronde hanya lewat form Cek List,
// lapis 2 saran pindah sebelum menyimpan ronde lewat form LHI, lapis 3 peringatan cek list per shift.
test('Cek List Utilitas: ronde guards lock the ronde area to Cek List, suggest switching before saving as LHI, and warn per shift at login and in Form Input', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && document.getElementById('Pukul') && typeof window.setInputSelectValue === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.__ujiSimpan = 0;
    window.saveData = () => { window.__ujiSimpan++; };
    window.authRun = async (fn) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, area: 'Cek List Utilitas', hari_riwayat: 7,
        shift: { tanggal: '2026-12-12', kode: 'PAGI', nama: 'Pagi', dinas: '07:00-14:00', sisa_menit: 125, peringatan: true, sudah: false },
        terlewat: [{ tanggal: '2026-12-11', shift: 'Malam', dinas: '20:00-07:30' }] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list-utilitas'), null, { timeout: 5000 });
  await page.evaluate(() => { MASTER_ITEMS_BY_AREA['Cek List Utilitas'] = ['Cek List LVMDP + Gardu PLN + Chiller']; window.appendAreaKerjaOption('Cek List Utilitas'); });
  // Lapis 3: jendela peringatan saat login (sekali per shift), peringatan di Form Input, dan riwayat untuk KA.
  await expect(page.locator('#cekListLoginBg')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#cekListLoginBg')).toContainText('Shift Pagi (07:00-14:00) belum ada cek list utilitas. Sisa waktu shift 2 jam 5 menit.');
  await page.locator('#cekListLoginBg [data-login-ceklis="NANTI"]').click();
  await expect(page.locator('#cekListLoginBg')).toBeHidden();
  await page.evaluate(() => IPSRS.hooks.emit('login:success', {}));
  await page.waitForTimeout(400);
  await expect(page.locator('#cekListLoginBg')).toBeHidden();
  await expect(page.locator('#cekListShift')).toContainText('Shift Pagi (07:00-14:00) belum ada cek list utilitas.', { timeout: 5000 });
  await expect(page.locator('#cekListShift')).toContainText('Shift tanpa cek list 7 hari terakhir: 1 shift');
  // Lapis 1: di form LHI area ronde tidak bisa dipilih.
  const areaNonaktif = () => page.evaluate(() => Array.from(document.getElementById('AreaKerja').options).find(o => o.value === 'Cek List Utilitas').disabled);
  expect(await areaNonaktif()).toBe(true);
  // Lapis 2: item ronde dengan kata ceklis memunculkan saran sebelum disimpan.
  await page.evaluate(() => {
    window.setInputSelectValue('Kategori', 'PEMERIKSAAN / INSPEKSI');
    window.setInputSelectValue('AreaKerja', 'M.E. ( Kelistrikan )');
    window.setInputSelectValue('Item', 'LVMDP');
    document.getElementById('MasalahKegiatan').value = 'ceklis harian';
  });
  await page.locator('#btnSaveInput').click();
  await expect(page.locator('#cekListSaranBg')).toBeVisible();
  expect(await page.evaluate(() => window.__ujiSimpan)).toBe(0);
  await page.locator('#cekListSaranBg [data-saran="LHI"]').click();
  await expect(page.locator('#cekListSaranBg')).toBeHidden();
  expect(await page.evaluate(() => window.__ujiSimpan)).toBe(1);
  await page.locator('#btnSaveInput').click();
  await page.locator('#cekListSaranBg [data-saran="PINDAH"]').click();
  expect(await page.evaluate(() => window.__ujiSimpan)).toBe(1);
  expect(await page.evaluate(() => document.querySelector('#page-input .card').classList.contains('cek-list-aktif'))).toBe(true);
  expect(await page.evaluate(() => ['AreaKerja', 'Item'].map(id => document.getElementById(id).value))).toEqual(['Cek List Utilitas', 'Cek List LVMDP + Gardu PLN + Chiller']);
  expect(await areaNonaktif()).toBe(false);
  expect(await page.evaluate(() => document.getElementById('MasalahKegiatan').value)).toBe('ceklis harian');
  // Perbaikan biasa pada item yang sama tidak memunculkan saran.
  await page.locator('#cekListKembali').click();
  await page.evaluate(() => { window.setInputSelectValue('AreaKerja', 'M.E. ( Kelistrikan )'); window.setInputSelectValue('Item', 'LVMDP'); document.getElementById('MasalahKegiatan').value = 'MCB trip, diganti'; });
  await page.locator('#btnSaveInput').click();
  await expect(page.locator('#cekListSaranBg')).toBeHidden();
  expect(await page.evaluate(() => window.__ujiSimpan)).toBe(2);
  // Temuan audit 12-12-2026: petugas lain di perangkat yang sama tetap melihat peringatan login shift itu.
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'PETUGAS_SHIFT', staff_id: 'PS01', nama: 'Petugas', token: 't2' });
    IPSRS.hooks.emit('login:success', {});
  });
  await expect(page.locator('#cekListLoginBg')).toBeVisible({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#cekListLoginBg')).toBeHidden();
  // Sesudah keluar (tanpa sesi) modul uji tidak lagi dianggap aktif, sehingga tidak ada panggilan server tanpa sesi.
  expect(await page.evaluate(() => { window.getSession = () => null; return window.modulUjiAktif('cek-list-utilitas'); })).toBe(false);
});

// Isian cek list (permintaan KA IPSRS 12-12-2026): di mode Cek List kolom Pelapor / No LK diganti kolom
// Cek List Utilitas; jendela daftar cek list (LVMDP dan Chiller aktif, tiga lainnya belum aktif) dengan angka pokok wajib.
test('Cek List Utilitas: checklist window replaces Pelapor, requires the main readings and fills Ruang, Masalah and Tindakan', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && document.getElementById('Pukul') && typeof window.setInputSelectValue === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.__ujiSimpan = 0;
    window.saveData = () => { window.__ujiSimpan++; };
    window.authRun = async (fn) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list-utilitas'), null, { timeout: 5000 });
  await page.evaluate(() => window.openDateTimePicker());
  await page.locator('#datetimeDays button.datetime-day:not([disabled])').first().click();
  await page.locator('#datetimeGoTimeBtn').click();
  await page.locator('#datetimeHour [role="option"]').nth(8).click();
  await page.locator('#datetimeMinute [role="option"]').nth(1).click();
  await page.locator('[data-cek-list="CEK_LIST"]').click();
  await expect(page.locator('#pelaporLkSection')).toBeHidden();
  await expect(page.locator('#cekListIsian')).toBeVisible();
  await expect(page.locator('#cekListIsianStatus')).toHaveText('Belum diisi');
  // Simpan sebelum cek list diisi: jendela cek list terbuka dengan pesan, laporan tidak disimpan.
  await page.locator('#btnSaveInput').click();
  await expect(page.locator('#cekListJendelaBg')).toBeVisible();
  await expect(page.locator('#cekListJendelaPesan')).toContainText('Isi cek list utilitas terlebih dahulu');
  expect(await page.evaluate(() => window.__ujiSimpan)).toBe(0);
  const jendela = page.locator('#cekListJendelaBg');
  expect((await jendela.locator('.cek-list-centang span').allTextContents())).toEqual(['Cek List LVMDP', 'Cek List Gardu PLN', 'Cek List Meteran Air', 'Cek List Oksigen Central', 'Cek List Chiller']);
  expect(await jendela.locator('input[data-cek]:disabled').evaluateAll(xs => xs.map(x => x.dataset.cek))).toEqual(['GARDU', 'AIR', 'OKSIGEN']);
  await jendela.locator('input[data-cek="LVMDP"]').check();
  await jendela.locator('[data-nilai="LVMDP.suhuTrafo"]').fill('45');
  await jendela.locator('[data-nilai="LVMDP.suhuRuangan"]').fill('26,5');
  await jendela.locator('[data-jendela-cek="SIMPAN"]').click();
  await expect(page.locator('#cekListJendelaPesan')).toContainText('LVMDP Ampere Tertinggi');
  await jendela.locator('[data-nilai="LVMDP.ampereTertinggi"]').fill('820');
  await jendela.locator('input[data-cek="CHILLER"]').check();
  for (const [k, v] of [['suhuIn', '12'], ['suhuOut', '7'], ['tekananPompa', '40'], ['discharge', '150'], ['suction', '60']]) await jendela.locator('[data-nilai="CHILLER.' + k + '"]').fill(v);
  await jendela.locator('[data-jendela-cek="SIMPAN"]').click();
  await expect(jendela).toBeHidden();
  const form = () => page.evaluate(() => ({ ruang: document.getElementById('Ruang').value, masalah: document.getElementById('MasalahKegiatan').value, tindakan: document.getElementById('Tindakan').value, kunci: ['Ruang', 'MasalahKegiatan', 'Tindakan'].map(id => document.getElementById(id).readOnly) }));
  expect(await form()).toEqual({
    ruang: 'Ruang Panel LVMDP, Area Chiller',
    masalah: 'Cek list utilitas: LVMDP, Chiller',
    tindakan: 'LVMDP: Suhu Trafo 45 °C; Suhu Ruangan 26,5 °C; Ampere Tertinggi 820 A. Chiller: Suhu In 12 °C; Suhu Out 7 °C; Tekanan Pompa 40 bar; Discharge 150 psi; Suction 60 psi.',
    kunci: [true, true, true] });
  await expect(page.locator('#cekListIsianStatus')).toHaveText('LVMDP, Chiller (sudah diisi)');
  await page.locator('#btnSaveInput').click();
  expect(await page.evaluate(() => window.__ujiSimpan)).toBe(1);
  // Kembali ke LHI: isian otomatis dihapus dan Tindakan bisa diketik lagi; Pelapor tampil kembali.
  await page.locator('#cekListKembali').click();
  expect(await form()).toEqual({ ruang: '', masalah: '', tindakan: '', kunci: [false, false, false] });
  await expect(page.locator('#pelaporLkSection')).toBeVisible();
  await expect(page.locator('#cekListIsian')).toBeHidden();
});

// Grafik Cek List untuk semua petugas (keputusan KA IPSRS 19-12-2026): akun di luar saklar modul uji tetap melihat
// sub-tab dan grafiknya, tetapi Form Input Cek List tetap tertutup; sesudah keluar sub-tab disembunyikan.
test('Grafik Cek List is visible to every logged-in staff while the Cek List form stays behind the trial switch', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.laporan, null, { timeout: 20000 });
  await page.evaluate(() => window.__ipsrsPageReady.laporan);
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.__sesiUji = { role: 'PETUGAS', staff_id: 'ELM-01', nama: 'Petugas Elektromedis', token: 't' };
    window.getSession = () => window.__sesiUji;
    window.__panggil = [];
    window.authRun = async (fn, d) => {
      window.__panggil.push(fn);
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [] };
      if (fn === 'apiCekListData') return { ok: true, dari: d.dari, sampai: d.sampai, tanpa_angka: 0,
        parameter: [{ cek: 'CHILLER', label: 'Chiller', kode: 'suhuIn', nama: 'Suhu In', satuan: '°C', batas: 20 }],
        data: [{ report_id: null, tanggal: '2026-12-18', pukul: '08:00', shift: 'Pagi', petugas: 'Petugas lain', status: '', keterangan: '', nilai: { 'CHILLER.suhuIn': 12 } }] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.evaluate(() => window.goPage && window.goPage('laporan'));
  const tombol = page.locator('#page-laporan .sub-tab[data-subtab="ceklis"]');
  await expect(tombol).toBeVisible({ timeout: 5000 });
  await tombol.click();
  await expect(page.locator('#subtab-ceklis')).toBeVisible();
  await expect(page.locator('#subtab-ceklis .cek-grafik-kartu').first()).toBeVisible();
  expect(await page.evaluate(() => window.__panggil.includes('apiCekListData'))).toBe(true);
  // Form Input Cek List tidak ikut terbuka untuk akun ini.
  expect(await page.evaluate(() => window.modulUjiAktif('cek-list-utilitas'))).toBe(false);
  expect(await page.evaluate(() => window.__panggil.includes('apiCekListShift'))).toBe(false);
  // Sesudah keluar, sub-tab tidak tampil lagi.
  await page.evaluate(() => { window.__sesiUji = null; IPSRS.hooks.emit('modulUji:berubah', { modul: [] }); });
  await expect(tombol).toBeHidden();
});

// Grafik Cek List (keputusan KA IPSRS 12-12-2026): sub-tab di Laporan, grafik per angka dengan batas maksimal,
// titik di atas batas merah, saringan shift, dan unduhan Excel satu kolom per angka.
test('Cek List Utilitas: Grafik Cek List sub-tab shows a chart per reading with limits and downloads Excel', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.laporan, null, { timeout: 20000 });
  await page.evaluate(() => window.__ipsrsPageReady.laporan);
  await exposeAppShellForIsolatedUiTest(page);
  const P = [
    ['LVMDP', 'LVMDP', 'suhuTrafo', 'Suhu Trafo', '°C', 80], ['LVMDP', 'LVMDP', 'suhuRuangan', 'Suhu Ruangan', '°C', 45], ['LVMDP', 'LVMDP', 'ampereTertinggi', 'Ampere Tertinggi', 'A', 1200],
    ['CHILLER', 'Chiller', 'suhuIn', 'Suhu In', '°C', 20], ['CHILLER', 'Chiller', 'suhuOut', 'Suhu Out', '°C', 20], ['CHILLER', 'Chiller', 'tekananPompa', 'Tekanan Pompa', 'bar', null],
    ['CHILLER', 'Chiller', 'discharge', 'Discharge', 'psi', 400], ['CHILLER', 'Chiller', 'suction', 'Suction', 'psi', 120]
  ].map(([cek, label, kode, nama, satuan, batas]) => ({ cek, label, kode, nama, satuan, batas }));
  await page.evaluate((parameter) => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.__ujiAoa = null;
    window.XLSX = { utils: { book_new: () => ({ s: [] }), aoa_to_sheet: (aoa) => { if (!window.__ujiAoa) window.__ujiAoa = aoa; return {}; }, book_append_sheet: () => {} }, writeFile: (b, nama) => { window.__ujiNamaFile = nama; } };
    const baris = (tanggal, pukul, shift, nilai) => ({ report_id: tanggal + pukul, tanggal, pukul, shift, petugas: 'Petugas Uji', status: 'Selesai', keterangan: '', nilai });
    window.authRun = async (fn, d) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      if (fn === 'apiCekListData') return { ok: true, dari: d.dari, sampai: d.sampai, parameter, tanpa_angka: 2, data: [
        baris('2026-12-10', '08:00', 'Pagi', { 'LVMDP.suhuTrafo': 70, 'LVMDP.suhuRuangan': 30, 'LVMDP.ampereTertinggi': 900, 'CHILLER.suhuIn': 12, 'CHILLER.suhuOut': 7, 'CHILLER.tekananPompa': 3, 'CHILLER.discharge': 150, 'CHILLER.suction': 60 }),
        baris('2026-12-10', '21:00', 'Malam', { 'LVMDP.suhuTrafo': 85, 'LVMDP.suhuRuangan': 31, 'LVMDP.ampereTertinggi': 950 }),
        baris('2026-12-11', '14:00', 'Siang', { 'CHILLER.suhuIn': 13, 'CHILLER.suhuOut': 8, 'CHILLER.tekananPompa': 3, 'CHILLER.discharge': 160, 'CHILLER.suction': 62 })] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  }, P);
  await page.evaluate(() => window.goPage && window.goPage('laporan'));
  const tombol = page.locator('#page-laporan .sub-tab[data-subtab="ceklis"]');
  await expect(tombol).toHaveText('Grafik Cek List', { timeout: 5000 });
  await tombol.click();
  await expect(page.locator('#subtab-ceklis')).toBeVisible();
  // Hanya panel Grafik Cek List yang tampil; panel Daftar Laporan tidak ikut tampil (temuan KA IPSRS 12-12-2026).
  await expect(page.locator('#subtab-daftar')).toBeHidden();
  await expect(page.locator('#subtab-monitoring')).toBeHidden();
  // Sub-tab Grafik Cek List paling kanan.
  expect(await page.evaluate(() => { const t = Array.from(document.querySelectorAll('#page-laporan .sub-tab')).filter(b => b.offsetParent); return t.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(b => b.dataset.subtab).pop(); })).toBe('ceklis');
  await expect(page.locator('#cekGrafikInfo')).toContainText('3 laporan cek list');
  await expect(page.locator('#cekGrafikInfo')).toContainText('2 laporan Cek List Utilitas lama');
  await expect(page.locator('#subtab-ceklis .cek-grafik-kartu')).toHaveCount(7);
  await expect(page.locator('#subtab-ceklis .cek-grafik-titik-lewat')).toHaveCount(1);
  await expect(page.locator('#subtab-ceklis .cek-lvmdp-card')).toContainText('Tren Suhu Ruang LVMDP dan Suhu Trafo');
  await expect(page.locator('#subtab-ceklis .cek-lvmdp-card')).toContainText('Ampere Tertinggi');
  await expect(page.locator('#subtab-ceklis .cek-lvmdp-card')).toContainText('Suhu Ruang LVMDP');
  await expect(page.locator('#subtab-ceklis .cek-lvmdp-card')).toContainText('Suhu Trafo');
  await expect(page.locator('[data-parameter="CHILLER.tekananPompa"]')).toContainText('belum ada batas');
  await page.evaluate(() => window.goLaporanSubTab('monitoring'));
  await expect(page.locator('#subtab-daftar')).toBeHidden();
  await expect(page.locator('#subtab-ceklis')).toBeHidden();
  await tombol.click();
  await page.locator('#cekGrafikShift').selectOption('Malam');
  await expect(page.locator('#cekGrafikInfo')).toContainText('1 laporan cek list');
  await page.locator('#cekGrafikShift').selectOption('');
  await page.locator('#cekGrafikUnduh').click();
  await expect.poll(() => page.evaluate(() => window.__ujiNamaFile)).toMatch(/^Cek_List_Utilitas_/);
  const aoa = await page.evaluate(() => window.__ujiAoa);
  expect(aoa[0]).toEqual(['No', 'Tanggal', 'Pukul', 'Shift', 'Petugas', 'LVMDP Suhu Trafo (°C)', 'LVMDP Suhu Ruangan (°C)', 'LVMDP Ampere Tertinggi (A)', 'Chiller Suhu In (°C)', 'Chiller Suhu Out (°C)', 'Chiller Tekanan Pompa (bar)', 'Chiller Discharge (psi)', 'Chiller Suction (psi)', 'Melewati batas', 'Status', 'Keterangan']);
  expect(aoa.length).toBe(4);
  expect(aoa[2][13]).toBe('LVMDP Suhu Trafo 85 °C (batas 80)');
  // Temuan audit 12-12-2026: tanggal diubah tanpa menekan Tampilkan, unduhan memuat ulang sesuai saringan.
  await page.evaluate(() => { window.__ujiAoa = null; window.__ujiNamaFile = null; });
  await page.locator('#cekGrafikDari').fill('2026-12-01');
  await page.locator('#cekGrafikUnduh').click();
  await expect.poll(() => page.evaluate(() => window.__ujiNamaFile)).toMatch(/^Cek_List_Utilitas_2026-12-01_sd_/);
});

// Audit 16-12-2026 atas Monitoring LVMDP (rancangan KA IPSRS 14-12-2026): catatan lama dari tabel lvmdp_pengukuran
// ikut grafik dan saringan shift, ringkasan arus memakai angka pengukuran asli, garis batas 1.200 A tampil, label puncak
// tidak keluar dari gambar walau puncak di minggu terakhir, lebar gambar sama dengan lebar layar HP (tulisan tidak
// mengecil), dan kartu angka tanpa pengukuran hari ini berkata demikian.
test('Cek List Utilitas: Monitoring LVMDP uses actual readings, shows the 1200 A limit and stays readable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.clock.setFixedTime(new Date('2026-12-15T16:00:00+07:00'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.laporan, null, { timeout: 20000 });
  await page.evaluate(() => window.__ipsrsPageReady.laporan);
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    const parameter = [['LVMDP', 'suhuTrafo', 'Suhu Trafo', '°C', 80], ['LVMDP', 'suhuRuangan', 'Suhu Ruangan', '°C', 45], ['LVMDP', 'ampereTertinggi', 'Ampere Tertinggi', 'A', 1200],
      ['CHILLER', 'suhuIn', 'Suhu In', '°C', 20]].map(([cek, kode, nama, satuan, batas]) => ({ cek, label: cek === 'LVMDP' ? 'LVMDP' : 'Chiller', kode, nama, satuan, batas }));
    const lap = (tanggal, pukul, shift, trafo, ruang, ampere) => ({ report_id: tanggal + pukul, tanggal, pukul, shift, petugas: 'P', status: 'Selesai', keterangan: '',
      nilai: { 'LVMDP.suhuTrafo': trafo, 'LVMDP.suhuRuangan': ruang, 'LVMDP.ampereTertinggi': ampere } });
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji', token: 't' });
    window.authRun = async (fn, d) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      if (fn === 'apiCekListData') return { ok: true, dari: d.dari, sampai: d.sampai, parameter, tanpa_angka: 0,
        lvmdp_pengukuran: [
          { tanggal: '2026-10-10', pukul: '15:00', shift: 'Siang', suhu_trafo_c: null, ampere_tertinggi_a: 900, klasifikasi_arus: 'beban_tercatat' },
          { tanggal: '2026-10-10', pukul: '23:00', shift: 'Malam', suhu_trafo_c: 58, ampere_tertinggi_a: 690, klasifikasi_arus: 'arus_tertinggi' },
          { tanggal: '2026-11-12', pukul: '21:00', shift: 'Malam', suhu_trafo_c: 58, ampere_tertinggi_a: 630, klasifikasi_arus: 'arus_tertinggi' }],
        data: [lap('2026-12-14', '08:00', 'Pagi', 58, 34, 580), lap('2026-12-14', '10:00', 'Pagi', 55, 35, 800), lap('2026-12-15', '10:00', 'Pagi', 55, 35, 1250)] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.evaluate(() => window.goPage && window.goPage('laporan'));
  await page.locator('#page-laporan .sub-tab[data-subtab="ceklis"]').click();
  const arus = page.locator('[data-grafik="lvmdp-arus"]');
  await expect(arus).toBeVisible({ timeout: 8000 });
  await expect(page.locator('#cekGrafikInfo')).toContainText('3 laporan cek list dan 3 catatan LVMDP dari laporan lama.');
  // Angka asli: terendah 580 A (bukan nilai mingguan), tertinggi 1.250 A; "beban tercatat" 900 A tidak dihitung sebagai arus tertinggi.
  await expect(arus.locator('.cek-grafik-ringkas')).toContainText('Data tercatat 10/10/2026 - 15/12/2026');
  await expect(arus.locator('.cek-grafik-ringkas')).toContainText('Arus terendah 580 A (14/12/2026) - Arus tertinggi 1250 A (15/12/2026), 1 kali melewati batas');
  await expect(arus.locator('.cek-grafik-batas')).toHaveText('Batas 1200 A');
  await expect(arus.locator('.cek-grafik-garis-batas')).toHaveCount(1);
  const ukur = await page.evaluate(() => Array.from(document.querySelectorAll('#subtab-ceklis .cek-lvmdp-card svg')).map((svg) => {
    const lebar = svg.viewBox.baseVal.width;
    return { samaLayar: Math.abs(lebar - svg.clientWidth) <= 4, terpotong: Array.from(svg.querySelectorAll('text')).filter((t) => { const b = t.getBBox(); return b.x < 0 || b.x + b.width > lebar; }).length };
  }));
  expect(ukur).toEqual([{ samaLayar: true, terpotong: 0 }, { samaLayar: true, terpotong: 0 }]);
  await expect(arus.locator('.cek-grafik-label-puncak')).toHaveText('15/12/2026 | (1250 A)');
  // Grafik suhu: tanggal bawah memakai tanggal pengukuran asli, bukan awal minggu.
  await expect(page.locator('[data-grafik="lvmdp-suhu"] .cek-grafik-tanggal')).toHaveText(['10/10/2026', '15/12/2026']);
  await expect(page.locator('#subtab-ceklis .cek-lvmdp-stat-grid')).toContainText('1250 A');
  // Saringan shift berlaku juga untuk catatan lama.
  await page.locator('#cekGrafikShift').selectOption('Malam');
  await expect(page.locator('#cekGrafikInfo')).toContainText('0 laporan cek list dan 2 catatan LVMDP dari laporan lama.');
  await expect(arus.locator('.cek-grafik-ringkas')).toContainText('Arus terendah 630 A (12/11/2026) - Arus tertinggi 690 A (10/10/2026)');
  await expect(page.locator('#subtab-ceklis .cek-lvmdp-stat-grid')).toContainText('Belum ada pengukuran hari ini');
});

// Keputusan KA IPSRS 16-12-2026: tampilan Card Daftar Laporan (dipakai di HP) punya tombol Edit seperti tampilan
// Tabel, hanya untuk laporan yang boleh diedit, dan tombol itu membuka form edit laporan tersebut.
test('Daftar Laporan cards show an Edit button only for editable reports and it opens the edit form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.renderReportTable === 'function' && typeof window.openEditModalForReport === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.laporan, null, { timeout: 20000 });
  await page.evaluate(() => window.__ipsrsPageReady.laporan);
  await exposeAppShellForIsolatedUiTest(page);
  const hasil = await page.evaluate(() => {
    window.getSession = () => ({ role: 'PETUGAS_SHIFT', staff_id: 'PS01', token: 't' });
    window.__ujiEdit = [];
    window.openEditModalForReport = (row) => { window.__ujiEdit.push(row.ID); };
    window.renderReportTable([
      { ID: 'R-MILIK', Tanggal: '2026-12-15', Pukul: '08:00', Ruang: 'LVMDP', MasalahKegiatan: 'Cek list', Tindakan: 'ok', Status: 'Selesai', Petugas: 'Saya', CanEdit: true },
      { ID: 'R-LAIN', Tanggal: '2026-12-15', Pukul: '09:00', Ruang: 'Chiller', MasalahKegiatan: 'x', Tindakan: 'y', Status: 'Belum', Petugas: 'Rekan', CanEdit: false }]);
    const kartu = Array.from(document.querySelectorAll('#reportCardList .rcard'));
    return kartu.map((k) => k.querySelectorAll('.rc-edit').length);
  });
  expect(hasil).toEqual([1, 0]);
  await page.locator('#reportCardList .rcard .rc-edit').evaluate((b) => b.click());
  expect(await page.evaluate(() => window.__ujiEdit)).toEqual(['R-MILIK']);
});

// Alur nyata Cek List memakai saveData asli (server ditiru): data yang dikirim ke server sesuai standar,
// angka pokok terbaca kembali oleh format baku, dan form kembali ke Input Laporan sesudah simpan.
// Audit ulang 12-12-2026: draf Cek List yang dipulihkan kembali menjadi form Cek List (biru, angka terbaca, terkunci),
// bukan form LHI putih yang Ruang, Masalah, dan Tindakannya bisa diubah.
test('Cek List Utilitas: a restored Cek List draft reopens the blue Cek List form with its readings', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && document.getElementById('Pukul') && typeof window.setInputSelectValue === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'PETUGAS_SHIFT', staff_id: 'SHIFT-02', nama: 'Uji', token: 't' });
    window.authRun = async (fn) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'BERTAHAP' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list-utilitas'), null, { timeout: 5000 });
  await page.evaluate(() => {
    MASTER_ITEMS_BY_AREA['Cek List Utilitas'] = ['Cek List LVMDP + Gardu PLN + Chiller']; window.appendAreaKerjaOption('Cek List Utilitas');
    // Tiru pemulihan draf (lhi-draft-autosave.js): nilai dipasang lalu change bertanda pemulihan dikirim.
    document.getElementById('Tindakan').value = 'LVMDP: Suhu Trafo 45 °C; Suhu Ruangan 26,5 °C; Ampere Tertinggi 820 A.';
    document.getElementById('Ruang').value = 'Ruang Panel LVMDP';
    window.setInputSelectValue('AreaKerja', 'Cek List Utilitas');
    const ev = new Event('change', { bubbles: true }); ev.__ipsrsDraftRestore = true;
    document.getElementById('AreaKerja').dispatchEvent(ev);
  });
  await expect.poll(() => page.evaluate(() => document.querySelector('#page-input .card').classList.contains('cek-list-aktif'))).toBe(true);
  expect(await page.evaluate(() => ({ ruang: document.getElementById('Ruang').readOnly, tindakan: document.getElementById('Tindakan').readOnly, status: document.getElementById('cekListIsianStatus').textContent, item: document.getElementById('Item').value }))).toEqual({ ruang: true, tindakan: true, status: 'LVMDP (sudah diisi)', item: 'Cek List LVMDP + Gardu PLN + Chiller' });
});

// Audit ulang 12-12-2026: jendela Kategori yang dibuka berkali-kali tidak menggandakan pilihan (dulu satu klik
// menjalankan pemilihan sebanyak jendela pernah dibuka).
test('Kategori: opening the Kategori window several times still applies one choice per click', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenKategoriModal === 'function' && document.getElementById('Kategori'), null, { timeout: 20000 });
  const jumlah = await page.evaluate(() => {
    MASTER_KATEGORI = ['PEMELIHARAAN', 'PERBAIKAN', 'PEMERIKSAAN / INSPEKSI'];
    let ubah = 0;
    document.getElementById('Kategori').addEventListener('change', () => ubah++);
    for (let i = 0; i < 3; i++) {
      window.__ipsrsOpenKategoriModal();
      document.querySelector('[data-kat-root="PEMELIHARAAN"]').click();
      document.querySelector('[data-kat-direct="tanpa"]').click();
    }
    return ubah;
  });
  expect(jumlah).toBe(3);
});

// Audit ulang 12-12-2026: Simpan ditekan dua kali saat sinyal lambat hanya mengirim satu laporan.
test('Form Input: pressing Simpan twice while saving sends only one report', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('Pukul') && typeof window.saveData === 'function' && typeof window.setInputSelectValue === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  const hasil = await page.evaluate(async () => {
    window.getSession = () => ({ role: 'STAF', staff_id: 'S1', nama: 'Uji', token: 't' });
    CURRENT_SESSION = window.getSession();
    let kirim = 0;
    window.authRun = async (fn) => {
      if (fn === 'apiCreateReport') { kirim++; await new Promise(r => setTimeout(r, 400)); return { ok: true, id: 'LHI-1' }; }
      return { ok: true, data: [] };
    };
    const isi = { Tanggal: '2026-12-12', Pukul: '08:30', Ruang: 'R1', MasalahKegiatan: 'AC bocor', Tindakan: 'Diperbaiki' };
    Object.keys(isi).forEach(id => { document.getElementById(id).value = isi[id]; });
    window.setInputSelectValue('Kategori', 'PERBAIKAN');
    window.setInputSelectValue('AreaKerja', 'M.E. ( Kelistrikan )');
    window.setInputSelectValue('Item', 'LVMDP');
    window.setStatusValue('Selesai');
    const tombol = document.getElementById('btnSaveInput');
    const a = window.saveData();
    const sedang = tombol.disabled;
    const b = window.saveData();
    await Promise.all([a, b]);
    return { kirim, sedang, sesudah: tombol.disabled };
  });
  expect(hasil).toEqual({ kirim: 1, sedang: true, sesudah: false });
});

// Audit ulang 12-12-2026: Ganti Password ditekan dua kali hanya mengirim satu permintaan, dan judul Tanggal & Jam
// mendapat tanda wajib isi seperti kolom wajib lain.
test('Ganti Password sends one request on double click, and the Tanggal & Jam label shows the required mark', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.doChangePassword === 'function' && document.getElementById('TanggalWaktuLabel') && typeof window.updateRequiredFieldVisuals === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  const hasil = await page.evaluate(async () => {
    let kirim = 0;
    window.authRun = async (fn) => {
      if (fn === 'apiChangePassword') { kirim++; await new Promise(r => setTimeout(r, 300)); return { ok: true }; }
      return { ok: true, data: [] };
    };
    document.getElementById('pwOld').value = 'lama-123x';
    document.getElementById('pwNew').value = 'baru-456y';
    const tombol = document.getElementById('pwSimpanBtn');
    const a = window.doChangePassword();
    const sedang = tombol.disabled;
    const b = window.doChangePassword();
    await Promise.all([a, b]);
    window.updateRequiredFieldVisuals();
    return { kirim, sedang, sesudah: tombol.disabled, tandaTanggal: document.getElementById('TanggalWaktuLabel').classList.contains('ipsrs-required-label') };
  });
  expect(hasil).toEqual({ kirim: 1, sedang: true, sesudah: false, tandaTanggal: true });
});

test('Cek List Utilitas: end-to-end save sends the standard Cek List report and the form returns to LHI', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && document.getElementById('Pukul') && typeof window.saveData === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  page.on('dialog', d => d.accept());
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Herry Hidayat', token: 't' });
    window.__ujiKirim = null;
    window.authRun = async (fn, payload) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      if (fn === 'apiCreateReport') { window.__ujiKirim = payload; return { ok: true, id: 'LHI-UJI-1', data: { ID: 'LHI-UJI-1' } }; }
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list-utilitas'), null, { timeout: 5000 });
  await page.evaluate(() => { MASTER_ITEMS_BY_AREA['Cek List Utilitas'] = ['Cek List LVMDP + Gardu PLN + Chiller']; window.appendAreaKerjaOption('Cek List Utilitas'); });
  await page.evaluate(() => window.openDateTimePicker());
  await page.locator('#datetimeDays button.datetime-day:not([disabled])').last().click();
  await page.locator('#datetimeGoTimeBtn').click();
  await page.locator('#datetimeHour [role="option"]').nth(8).click();
  await page.locator('#datetimeMinute [role="option"]').nth(1).click();
  await page.locator('[data-cek-list="CEK_LIST"]').click();
  await page.locator('#cekListIsianTombol').click();
  const j = page.locator('#cekListJendelaBg');
  await j.locator('input[data-cek="LVMDP"]').check();
  await j.locator('[data-nilai="LVMDP.suhuTrafo"]').fill('82');
  await j.locator('[data-nilai="LVMDP.suhuRuangan"]').fill('30');
  // Titik desimal ditolak (bisa salah baca); titik pemisah ribuan diterima: 1.100 berarti 1100.
  await j.locator('[data-nilai="LVMDP.ampereTertinggi"]').fill('1.5');
  await j.locator('[data-jendela-cek="SIMPAN"]').click();
  await expect(page.locator('#cekListJendelaPesan')).toContainText('LVMDP Ampere Tertinggi');
  await j.locator('[data-nilai="LVMDP.ampereTertinggi"]').fill('1.100');
  await j.locator('[data-jendela-cek="SIMPAN"]').click();
  await expect(j).toBeHidden();
  await page.evaluate(() => window.setStatusValue('Selesai'));
  await page.locator('#btnSaveInput').click();
  await expect.poll(() => page.evaluate(() => window.__ujiKirim && window.__ujiKirim.Kategori)).toBe('PEMERIKSAAN / INSPEKSI');
  const kirim = await page.evaluate(() => window.__ujiKirim);
  expect({ Kategori: kirim.Kategori, AreaKerja: kirim.AreaKerja, Item: kirim.Item, Ruang: kirim.Ruang, MasalahKegiatan: kirim.MasalahKegiatan, Tindakan: kirim.Tindakan, Status: kirim.Status }).toEqual({
    Kategori: 'PEMERIKSAAN / INSPEKSI', AreaKerja: 'Cek List Utilitas', Item: 'Cek List LVMDP + Gardu PLN + Chiller',
    Ruang: 'Ruang Panel LVMDP', MasalahKegiatan: 'Cek list utilitas: LVMDP',
    Tindakan: 'LVMDP: Suhu Trafo 82 °C; Suhu Ruangan 30 °C; Ampere Tertinggi 1100 A.', Status: 'Selesai' });
  expect(kirim.Tanggal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(kirim.Pukul).toMatch(/^08:\d{2}$/);
  // Sesudah simpan: form kembali menjadi Input Laporan biasa.
  await expect(page.locator('#inputPageTitle')).toHaveText('Input Laporan', { timeout: 5000 });
  expect(await page.evaluate(() => document.querySelector('#page-input .card').classList.contains('cek-list-aktif'))).toBe(false);
  expect(await page.evaluate(() => ['Ruang', 'MasalahKegiatan', 'Tindakan'].map(id => document.getElementById(id).readOnly))).toEqual([false, false, false]);
});

// Keputusan KA IPSRS 16-12-2026: form edit punya tombol Batal. Batal keluar dari edit tanpa mengirim apa pun ke
// server, mengosongkan form (form Cek List biru ikut lepas), dan kembali ke Daftar Laporan. Laporan yang hanya
// boleh dilihat memakai tulisan Kembali.
test('Area Kerja stays empty and white after master data loads and options are appended (no silent first area)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadMasterDataFromSupabase === 'function' && typeof window.appendAddNewOption === 'function' && document.getElementById('AreaKerja'), null, { timeout: 20000 });
  await page.locator('#appShell').evaluate(el => el.classList.remove('hidden'));
  const hasil = await page.evaluate(async () => {
    window.CURRENT_SESSION = { role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Herry Hidayat', bidang: 'me' };
    window.authRun = async (fn) => fn === 'apiGetMasterData'
      ? { ok: true, data: { kategori: [{ name: 'PERBAIKAN', sort_order: 1 }], areas: [{ name: 'M.E. ( Kelistrikan )', sort_order: 1 }, { name: 'Rapat/Pertemuan', sort_order: 2 }], items: { 'M.E. ( Kelistrikan )': ['LVMDP'] } } }
      : { ok: true, data: [] };
    // Urutan nyata sesudah login KA: pilihan statis, Tambah Area Kerja Baru, data master, lalu pilihan tambahan.
    populateStaticSelects();
    window.appendAddNewOption('AreaKerja', '+ Tambah Area Kerja Baru');
    await window.loadMasterDataFromSupabase();
    window.appendAddNewOption('AreaKerja', '+ Tambah Area Kerja Baru');
    window.appendAreaKerjaOption('Cek List Utilitas');
    window.refreshItemOptions();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const sel = document.getElementById('AreaKerja');
    const trig = document.querySelector('#areaKerjaPicker .area-picker-trigger');
    return { area: sel.value, pertama: sel.options[0].value, label: trig.querySelector('.area-picker-value').textContent,
      hijau: trig.classList.contains('ipsrs-field-filled') || document.getElementById('areaKerjaPicker').classList.contains('ipsrs-field-filled') };
  });
  expect(hasil).toEqual({ area: '', pertama: '', label: 'Pilih area kerja\u2026', hijau: false });
});

test('edit form has a Batal button that leaves edit mode without saving and returns to Daftar Laporan', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && typeof window.openEditModalForReport === 'function' && typeof window.cancelEditReport === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Herry Hidayat', token: 't' });
    const laporan = {
      'LHI-CL-1': { ID: 'LHI-CL-1', report_id: 'LHI-CL-1', CanEdit: true, StaffID: 'KAIPSRS', Petugas: 'Herry Hidayat', Tanggal: '2026-12-12', Pukul: '08:00', Status: 'Selesai',
        Kategori: 'PEMERIKSAAN / INSPEKSI', AreaKerja: 'Cek List Utilitas', Item: 'Cek List LVMDP + Gardu PLN + Chiller', Ruang: 'Ruang Panel LVMDP',
        MasalahKegiatan: 'Cek list utilitas: LVMDP', Tindakan: 'LVMDP: Suhu Trafo 58 °C; Suhu Ruangan 30 °C; Ampere Tertinggi 700 A.', Keterangan: '', version: 1 },
      'LHI-LAIN': { ID: 'LHI-LAIN', report_id: 'LHI-LAIN', CanEdit: false, StaffID: 'PS09', Petugas: 'Rekan', Tanggal: '2026-12-12', Pukul: '09:00', Status: 'Selesai',
        Kategori: 'PERBAIKAN', AreaKerja: 'M.E. ( Kelistrikan )', Item: 'LVMDP', Ruang: 'Gedung A', MasalahKegiatan: 'MCB trip', Tindakan: 'Diganti', Keterangan: '', version: 1 }
    };
    window.__ujiPanggilan = [];
    window.__ujiBuka = [];
    window.bukaLaporan = (o) => window.__ujiBuka.push(o && o.tab);
    window.authRun = async (fn, id) => {
      window.__ujiPanggilan.push(fn);
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      if (fn === 'apiGetReportById') return { ok: true, data: laporan[id] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list-utilitas'), null, { timeout: 5000 });
  await page.evaluate(() => { MASTER_ITEMS_BY_AREA['Cek List Utilitas'] = ['Cek List LVMDP + Gardu PLN + Chiller']; window.appendAreaKerjaOption('Cek List Utilitas'); });
  await page.evaluate(() => window.openEditModalForReport({ ID: 'LHI-CL-1', report_id: 'LHI-CL-1', CanEdit: true }));
  await expect(page.locator('#inputPageTitle')).toHaveText('Edit Cek List', { timeout: 5000 });
  const batal = page.locator('#btnCancelEdit');
  await expect(batal).toBeVisible();
  await expect(batal).toHaveText('Batal');
  await page.locator('#Keterangan').fill('perubahan yang tidak jadi');
  await batal.evaluate((b) => b.click());
  const sesudah = await page.evaluate(() => ({
    edit: document.getElementById('page-input').classList.contains('edit-mode'),
    biru: document.querySelector('#page-input .card').classList.contains('cek-list-aktif'),
    judul: document.getElementById('inputPageTitle').textContent,
    keterangan: document.getElementById('Keterangan').value,
    batalTersembunyi: document.getElementById('btnCancelEdit').classList.contains('hidden'),
    kirim: window.__ujiPanggilan.filter((f) => /Update|Create|Delete/.test(f)),
    buka: window.__ujiBuka }));
  expect(sesudah).toEqual({ edit: false, biru: false, judul: 'Input Laporan', keterangan: '', batalTersembunyi: true, kirim: [], buka: ['daftar'] });
  // Laporan yang hanya boleh dilihat: tombolnya bertulisan Kembali.
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'PETUGAS_SHIFT', staff_id: 'PS01', nama: 'Petugas', token: 't' });
    CURRENT_SESSION = window.getSession();
    return window.openEditModalForReport({ ID: 'LHI-LAIN', report_id: 'LHI-LAIN', CanEdit: false });
  });
  await expect(page.locator('#btnCancelEdit')).toHaveText('Kembali', { timeout: 5000 });
});

// Edit laporan cek list (12-12-2026): laporan berformat baku dibuka sebagai form Cek List dengan angka lama;
// Kembali ke LHI menjadikannya LHI biasa; laporan biasa tetap dibuka sebagai edit biasa.
test('Cek List Utilitas: editing a Cek List report reopens the blue Cek List form with the old readings', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.modulUjiAktif === 'function' && typeof window.openEditModalForReport === 'function', null, { timeout: 20000 });
  await exposeAppShellForIsolatedUiTest(page);
  await page.evaluate(() => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Herry Hidayat', token: 't' });
    const laporan = {
      'LHI-CL-1': { ID: 'LHI-CL-1', report_id: 'LHI-CL-1', CanEdit: true, StaffID: 'KAIPSRS', Petugas: 'Herry Hidayat', Tanggal: '2026-12-12', Pukul: '08:00', Status: 'Selesai',
        Kategori: 'PEMERIKSAAN / INSPEKSI', AreaKerja: 'Cek List Utilitas', Item: 'Cek List LVMDP + Gardu PLN + Chiller', Ruang: 'Ruang Panel LVMDP',
        MasalahKegiatan: 'Cek list utilitas: LVMDP', Tindakan: 'LVMDP: Suhu Trafo 82 °C; Suhu Ruangan 30 °C; Ampere Tertinggi 1100 A.', Keterangan: 'Catatan lama', version: 1 },
      'LHI-BIASA': { ID: 'LHI-BIASA', report_id: 'LHI-BIASA', CanEdit: true, StaffID: 'KAIPSRS', Petugas: 'Herry Hidayat', Tanggal: '2026-12-12', Pukul: '09:00', Status: 'Selesai',
        Kategori: 'PERBAIKAN', AreaKerja: 'M.E. ( Kelistrikan )', Item: 'LVMDP', Ruang: 'Gedung A', MasalahKegiatan: 'MCB trip', Tindakan: 'Diganti', Keterangan: '', version: 1 }
    };
    window.authRun = async (fn, id) => {
      if (fn === 'apiModulUjiSaya') return { ok: true, modul: [{ kode: 'cek-list-utilitas', tahap: 'UJI_KA' }] };
      if (fn === 'apiCekListShift') return { ok: true, shift: { peringatan: false, sudah: true }, terlewat: [] };
      if (fn === 'apiGetReportById') return { ok: true, data: laporan[id] };
      return { ok: true, data: [] };
    };
    IPSRS.hooks.emit('login:success', {});
  });
  await page.waitForFunction(() => window.modulUjiAktif('cek-list-utilitas'), null, { timeout: 5000 });
  await page.evaluate(() => { MASTER_ITEMS_BY_AREA['Cek List Utilitas'] = ['Cek List LVMDP + Gardu PLN + Chiller']; window.appendAreaKerjaOption('Cek List Utilitas'); });
  await page.evaluate(() => window.openEditModalForReport({ ID: 'LHI-CL-1', report_id: 'LHI-CL-1', CanEdit: true }));
  await expect(page.locator('#inputPageTitle')).toHaveText('Edit Cek List', { timeout: 5000 });
  const biru = () => page.evaluate(() => document.querySelector('#page-input .card').classList.contains('cek-list-aktif'));
  expect(await biru()).toBe(true);
  await expect(page.locator('#cekListIsianStatus')).toHaveText('LVMDP (sudah diisi)');
  await expect(page.locator('#cekListKembali')).toBeVisible();
  expect(await page.evaluate(() => ['Ruang', 'MasalahKegiatan', 'Tindakan'].map(id => document.getElementById(id).readOnly))).toEqual([true, true, true]);
  expect(await page.evaluate(() => document.getElementById('Keterangan').value)).toBe('Catatan lama');
  // Ubah angka lewat jendela: Tindakan ikut diperbarui dengan format baku.
  await page.locator('#cekListIsianTombol').click();
  const j = page.locator('#cekListJendelaBg');
  await expect(j.locator('[data-nilai="LVMDP.ampereTertinggi"]')).toHaveValue('1100');
  await j.locator('[data-nilai="LVMDP.suhuTrafo"]').fill('78');
  await j.locator('[data-jendela-cek="SIMPAN"]').click();
  expect(await page.evaluate(() => document.getElementById('Tindakan').value)).toBe('LVMDP: Suhu Trafo 78 °C; Suhu Ruangan 30 °C; Ampere Tertinggi 1100 A.');
  // Kembali ke LHI di mode edit: laporan menjadi LHI biasa; judul edit kembali.
  await page.locator('#cekListKembali').click();
  expect(await biru()).toBe(false);
  await expect(page.locator('#inputPageTitle')).toHaveText('Edit Laporan');
  expect(await page.evaluate(() => ['Kategori', 'AreaKerja', 'Ruang', 'Tindakan'].map(id => document.getElementById(id).value))).toEqual(['', '', '', '']);
  // Laporan biasa dibuka sebagai edit biasa.
  await page.evaluate(() => window.openEditModalForReport({ ID: 'LHI-BIASA', report_id: 'LHI-BIASA', CanEdit: true }));
  await expect(page.locator('#inputPageTitle')).toHaveText('Edit Laporan', { timeout: 5000 });
  await page.waitForTimeout(300);
  expect(await biru()).toBe(false);
  expect(await page.evaluate(() => document.getElementById('Tindakan').value)).toBe('Diganti');
});

function fakeJwt_(sub){
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
  return enc({ alg: 'HS256', typ: 'JWT' }) + '.' + enc({ sub, aud: 'authenticated', role: 'authenticated', email: 'uji@auth.ipsrs.local', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.c2lnbmF0dXJl';
}

// Tes login tidak boleh menyentuh Supabase sungguhan (token palsu akan ditolak "invalid JWT").
// Semua permintaan ke Supabase ditangani di sini: fungsi login, data pengguna Auth, ipsrs-api, lainnya 404.
async function mockSupabaseForLogin_(page, access, whoami){
  await page.route(/supabase\.co\//, route => {
    const url = route.request().url();
    if (/\/functions\/v1\/lhi-block-status/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"blocked":false}' });
    if (/\/functions\/v1\/ipsrs-login/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, access_token: access, refresh_token: 'refresh-uji', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer' }) });
    if (/\/auth\/v1\/user/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: whoami.uid, aud: 'authenticated', role: 'authenticated', email: 'uji@auth.ipsrs.local' }) });
    if (/\/functions\/v1\/ipsrs-api/.test(url)) {
      const body = route.request().postDataJSON() || {};
      const reply = body.action === 'apiWhoAmI' ? { ok: true, status: 'Aktif', ...whoami.staff } : { ok: true, data: [] };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('Login goes through ipsrs-login and shows its uniform failure message', async ({ page }) => {
  const sent = [];
  let oldTokenCalls = 0;
  await page.route('**/auth/v1/token**', route => { oldTokenCalls += 1; return route.fulfill({ status: 400, contentType: 'application/json', body: '{}' }); });
  await page.route('**/functions/v1/ipsrs-login', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false, msg: 'Username atau password salah.' }) });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.performLogin === 'function', null, { timeout: 20000 });
  const msg = await page.evaluate(async () => {
    const el = document.createElement('div');
    await window.performLogin('  Rusdi ', 'salah', false, el, false);
    return el.innerText;
  });
  expect(msg).toBe('Username atau password salah.');
  expect(sent).toEqual([{ username: '  Rusdi ', password: 'salah' }]);
  expect(oldTokenCalls).toBe(0);
  const leftovers = await page.evaluate(() => ({ aliases: typeof window.IPSRS_AUTH_LOGIN_ALIASES, url: window.IPSRS_LOGIN_URL }));
  expect(leftovers.aliases).toBe('undefined');
  expect(leftovers.url).toMatch(/\/functions\/v1\/ipsrs-login$/);
});

test('Successful server login stores the session from ipsrs-login', async ({ page }) => {
  await mockSupabaseForLogin_(page, fakeJwt_('00000000-0000-4000-8000-000000000001'), { uid: '00000000-0000-4000-8000-000000000001', staff: { username: 'KASIE-KESLING', staff_id: 'KASIE-KESLING', nama: 'Uji Kesling', role: 'KASIE', bidang: 'Kesling', role_label: 'Kasie' } });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.performLogin === 'function' && window.supabase, null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const el = document.createElement('div');
    const ok = await window.performLogin('rusdi', 'benar', false, el, false);
    const s = window.getSession ? window.getSession() : null;
    return { ok, msg: el.innerText, staff: s && s.staff_id, hasToken: !!(s && s.token) };
  });
  expect(result).toEqual({ ok: true, msg: '', staff: 'KASIE-KESLING', hasToken: true });
});

test('Login still works when Laporan, Dashboard and Online pages load slowly (S11)', async ({ page }) => {
  await page.route(/pages\/Page_(Laporan|Dashboard|Online)\.html/, async route => { await new Promise(r => setTimeout(r, 3000)); return route.continue(); });
  await mockSupabaseForLogin_(page, fakeJwt_('00000000-0000-4000-8000-000000000002'), { uid: '00000000-0000-4000-8000-000000000002', staff: { username: 'SHIFT-01', staff_id: 'SHIFT-01', nama: 'Uji Shift', role: 'PETUGAS_SHIFT' } });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.performLogin === 'function' && window.supabase, null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const el = document.createElement('div');
    const ok = await window.performLogin('kartolo', 'benar', false, el, false);
    return { ok, msg: el.innerText };
  });
  expect(result).toEqual({ ok: true, msg: '' });
  // Panel petugas ada di halaman Laporan yang sengaja diperlambat; aplikasi menampilkannya setelah halaman tiba.
  await expect(page.locator('#adminStaffPanel')).not.toHaveClass(/hidden/, { timeout: 10000 });
});

test('Dashboard Belum Selesai card opens Laporan exactly once per click (S12)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadDashboard === 'function' && document.getElementById('dashBelumSelesaiCard'), null, { timeout: 20000 });
  const calls = await page.evaluate(async () => {
    window.getSession = () => ({ role: 'KA_IPSRS', staff_id: 'KAIPSRS', nama: 'Uji' });
    window.authRun = async (fn) => fn === 'apiDashboardStats'
      ? { ok: true, data: { total: 2, selesai: 1, belum: 1, kategori: [], area: [], staff: [], recent: [], monitoring_today: { data: [] } } }
      : { ok: true, data: [] };
    await window.loadDashboard();
    let n = 0;
    const original = window.goPage;
    window.goPage = function(name){ if(name === 'laporan') n += 1; };
    document.getElementById('dashBelumSelesaiCard').click();
    window.goPage = original;
    return n;
  });
  expect(calls).toBe(1);
});

// 12 kategori baku, urut sesuai master di server.
const KATEGORI_BAKU_ = ['PEMELIHARAAN','PERBAIKAN','PEMERIKSAAN / INSPEKSI','PERMINTAAN LAYANAN','PERTEMUAN / KOORDINASI','ADMINISTRASI / MANAJEMEN','MONITORING','KUNJUNGAN','PENGUJIAN / ANALISA','PELATIHAN','PROYEK / RENOVASI','LAINNYA'];

test('Kategori window follows the master category list and no style is injected by code', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenKategoriModal === 'function' && typeof window.loadMasterDataFromSupabase === 'function', null, { timeout: 20000 });
  const before = await page.evaluate(() => {
    window.__ipsrsOpenKategoriModal();
    const text = document.querySelector('#ipsrsKategoriModalRoot [data-kat-root-list]').textContent.trim();
    document.getElementById('ipsrsKategoriModalRoot').classList.remove('show');
    return text;
  });
  expect(before).toContain('Daftar kategori sedang dimuat');
  const result = await page.evaluate(async (kategori) => {
    window.authRun = async (fn) => fn === 'apiGetMasterData'
      ? { ok: true, data: { kategori: kategori.map((name, i) => ({ id: i + 1, name, sort_order: i + 1 })), areas: [{ id: 1, name: 'M.E. Umum', sort_order: 1 }], items: { 'M.E. Umum': ['AC Split'] } } }
      : { ok: true, data: [] };
    await window.loadMasterDataFromSupabase();
    window.__ipsrsOpenKategoriModal();
    const buttons = Array.from(document.querySelectorAll('#ipsrsKategoriModalRoot [data-kat-root]')).map(b => b.dataset.katRoot);
    const options = Array.from(document.getElementById('Kategori').options).map(o => o.value).filter(Boolean);
    return {
      buttons, options,
      modal2: !!document.getElementById('ipsrsKategoriModal2'),
      injected: !!document.getElementById('ipsrs-kategori-modal-style') || !!document.getElementById('ipsrsAreaItemPickerStyles'),
      styled: getComputedStyle(document.getElementById('ipsrsKategoriModalRoot')).position
    };
  }, KATEGORI_BAKU_);
  expect(result.buttons).toEqual(KATEGORI_BAKU_);
  expect(result.options).toEqual(KATEGORI_BAKU_);
  expect(result.modal2).toBe(false);
  expect(result.injected).toBe(false);
  expect(result.styled).toBe('fixed');
});

test('Login again in the same tab does not duplicate filter and area options (S13)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.populateStaticSelects === 'function' && document.getElementById('FilterBidang') && document.getElementById('MonFilterBidang'), null, { timeout: 20000 });
  const counts = await page.evaluate(() => {
    const ids = ['FilterBidang', 'MonFilterBidang', 'AreaKerja', 'FilterArea', 'Kategori', 'FilterKategori'];
    const snap = () => ids.map(id => document.getElementById(id).options.length);
    window.populateStaticSelects();
    const first = snap();
    // Sesi KA memasang pilihan tambah area; login berikutnya (petugas) tidak boleh mewarisinya.
    window.appendAddNewOption('AreaKerja', '+ Tambah Area Kerja Baru');
    window.populateStaticSelects();
    window.populateStaticSelects();
    const area = document.getElementById('AreaKerja');
    return { first, third: snap(), bidangPertama: document.getElementById('FilterBidang').options[0].value,
      sisaTambah: Array.from(area.options).filter(o => o.value === ADD_NEW_VALUE || o.classList.contains('opt-separator')).length };
  });
  expect(counts.third).toEqual(counts.first);
  expect(counts.sisaTambah).toBe(0);
  expect(counts.first[0]).toBe(7);
  expect(counts.bidangPertama).toBe('');
});

test('Keyboard scrolling lives in one module without global state', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.getKeyboardContent === 'function' && document.getElementById('Ruang') && document.documentElement.dataset.keyboardSmartScrollBound === '1', null, { timeout: 20000 });
  const result = await page.evaluate(() => ({
    globals: ['keyboardFocusedField', 'keyboardScrollTarget', 'keyboardMoveTimers', 'moveActiveFieldAboveKeyboard', 'extendKeyboardBottomSpace'].filter(n => n in window),
    scripts: Array.from(document.scripts).map(s => s.src).filter(s => /form-input-layout|keyboard-scroll/.test(s)).map(s => s.split('/').pop().split('?')[0]),
    ruangInline: document.getElementById('Ruang').getAttribute('style') || ''
  }));
  expect(result.globals).toEqual([]);
  expect(result.scripts).toEqual(['keyboard-scroll.js']);
  expect(result.ruangInline).toBe('');
});

// Daftar resmi 12 kategori (keputusan KA IPSRS 10-12-2026): "dengan penggantian" adalah pertanyaan lanjutan untuk
// PEMELIHARAAN dan PERBAIKAN yang disimpan di #KategoriPenggantian, bukan nama kategori lama.
test('Replacement is a follow-up choice for PEMELIHARAAN and PERBAIKAN shared by save validation and required-field marks', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.isPenggantianCategory_ === 'function' && typeof window.updateSparePartToggleStatus === 'function'
    && document.getElementById('Kategori') && document.querySelector('[data-kat-repair="dengan"]'), null, { timeout: 20000 });
  const result = await page.evaluate(() => {
    const kat = document.getElementById('Kategori');
    const tanda = document.getElementById('KategoriPenggantian');
    const set = (value, dengan) => {
      if (value && ![...kat.options].some(o => o.value === value)) kat.add(new Option(value, value));
      kat.value = value; tanda.value = dengan ? '1' : '';
      window.updateSparePartToggleStatus();
      const g = document.querySelector('#page-input .spmu-choice-group');
      return { cek: window.isPenggantianCategory_(value), wajib: g.classList.contains('spmu-category-spare') && g.getAttribute('aria-required') === 'true' };
    };
    const klik = sel => { document.querySelector(sel).click(); return { kategori: kat.value, tanda: tanda.value, teks: document.getElementById('KategoriModalTriggerText').textContent }; };
    return {
      perbaikanDengan: set('PERBAIKAN', true),
      perbaikanSaja: set('PERBAIKAN', false),
      pemeliharaanDengan: set('PEMELIHARAAN', true),
      lainnyaTandaSisa: set('LAINNYA', true),
      namaLama: set('PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT', true),
      jendelaPerbaikanDengan: klik('[data-kat-repair="dengan"]'),
      jendelaPemeliharaanSaja: klik('[data-kat-direct="tanpa"]'),
      fungsiLama: ['isSparePartReportCategory_', 'isUnitBaruReportCategory_'].filter(n => typeof window[n] === 'function'),
      panah: document.querySelectorAll('#page-input .spmu-choice-chevron').length
    };
  });
  expect(result.perbaikanDengan).toEqual({ cek: true, wajib: true });
  expect(result.perbaikanSaja).toEqual({ cek: false, wajib: false });
  expect(result.pemeliharaanDengan).toEqual({ cek: true, wajib: true });
  expect(result.lainnyaTandaSisa).toEqual({ cek: false, wajib: false });
  expect(result.namaLama).toEqual({ cek: false, wajib: false });
  expect(result.jendelaPerbaikanDengan).toEqual({ kategori: 'PERBAIKAN', tanda: '1', teks: 'PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT' });
  expect(result.jendelaPemeliharaanSaja).toEqual({ kategori: 'PEMELIHARAAN', tanda: '', teks: 'PEMELIHARAAN' });
  expect(result.fungsiLama).toEqual([]);
  expect(result.panah).toBe(0);
});

test('Restoring a draft renders SPMU with the same rules as the form (S14)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__IPSRS_LHI_DRAFT_V1 && typeof window.updateSparePartToggleStatus === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(() => {
    const api = window.__IPSRS_LHI_DRAFT_V1;
    sessionStorage.setItem('ipsrs_session_v1', JSON.stringify({ staff_id: 'TEST-DRAFT-SPMU', nama: 'Petugas Uji' }));
    const kat = document.getElementById('Kategori');
    const tanda = document.getElementById('KategoriPenggantian');
    const group = document.querySelector('#page-input .spmu-choice-group');
    const S = window.__IPSRS_SPMU_STATE;
    const run = (kategori, dengan) => {
      if (![...kat.options].some(o => o.value === kategori)) kat.add(new Option(kategori, kategori));
      kat.value = kategori; tanda.value = dengan ? '1' : '';
      document.getElementById('Ruang').value = 'Ruang Uji';
      window.resetSpmuState_();
      S.UNIT = { status: 'BARU', name: 'Pompa', type: 'CR 5', qty: '1' };
      api.saveNow();
      window.resetSpmuState_();
      kat.value = ''; tanda.value = '';
      api.restoreNow();
      return {
        wajib: group.classList.contains('spmu-category-spare'),
        tanda: tanda.value,
        terisi: group.classList.contains('has-unit-value'),
        ringkasan: document.getElementById('spmuUnitSummary').textContent
      };
    };
    const tanpa = run('PERBAIKAN', false);
    const dengan = run('PERBAIKAN', true);
    api.clear();
    return { tanpa, dengan };
  });
  expect(result.tanpa.wajib).toBe(false);
  expect(result.dengan.wajib).toBe(true);
  expect(result.dengan.tanda).toBe('1');
  expect(result.dengan.terisi).toBe(true);
  expect(result.dengan.ringkasan).toContain('Pompa');
});

test('Status wrapper follows the card colour in Edit, and reset clears Kategori and Area labels', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.resetInputFieldsAfterCreate === 'function' && typeof window.__ipsrsSyncKategoriModalTrigger === 'function' && document.querySelector('#page-input .status-choice-group'), null, { timeout: 20000 });
  const result = await page.evaluate(() => {
    const input = document.getElementById('page-input');
    input.classList.add('edit-mode');
    window.setStatusValue('Selesai');
    const group = document.querySelector('#page-input .status-choice-group');
    group.classList.add('ipsrs-field-filled', 'ipsrs-required-field');
    const bg = getComputedStyle(group).backgroundColor;
    const border = getComputedStyle(group).borderTopWidth;
    input.classList.remove('edit-mode');
    const kat = document.getElementById('Kategori');
    const area = document.getElementById('AreaKerja');
    kat.add(new Option('PERBAIKAN', 'PERBAIKAN')); kat.value = 'PERBAIKAN';
    area.add(new Option('Gedung A', 'Gedung A')); area.value = 'Gedung A';
    window.buildAreaKerjaPicker_();
    window.__ipsrsSyncKategoriModalTrigger(); window.syncAreaKerjaPicker_();
    const before = [document.getElementById('KategoriModalTriggerText').textContent, document.querySelector('#areaKerjaPicker .area-picker-value').textContent];
    window.resetInputFieldsAfterCreate();
    return { bg, border, before,
      after: [document.getElementById('KategoriModalTriggerText').textContent, document.querySelector('#areaKerjaPicker .area-picker-value').textContent, kat.value, area.value, document.getElementById('Status').value] };
  });
  expect(result.bg).toBe('rgba(0, 0, 0, 0)');
  expect(result.border).toBe('0px');
  expect(result.before).toEqual(['PERBAIKAN', 'Gedung A']);
  expect(result.after).toEqual(['Pilih kategori…', 'Pilih area kerja…', '', '', '']);
});

test('Saving an Edit does not delete the new-report draft (S15)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__IPSRS_LHI_DRAFT_V1 && typeof window.openSaveSuccessModal === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const api = window.__IPSRS_LHI_DRAFT_V1;
    sessionStorage.setItem('ipsrs_session_v1', JSON.stringify({ staff_id: 'TEST-DRAFT-S15', nama: 'Petugas Uji' }));
    document.getElementById('Ruang').value = 'Draf laporan baru';
    api.saveNow();
    const key = api.getStorageKey();
    window.openSaveSuccessModal('Laporan berhasil disimpan.');
    await new Promise(r => setTimeout(r, 50));
    const afterEditModal = !!localStorage.getItem(key);
    document.getElementById('saveSuccessModalBg').classList.remove('show');
    api.clear();
    return { afterEditModal, afterClear: !!localStorage.getItem(key) };
  });
  expect(result.afterEditModal).toBe(true);
  expect(result.afterClear).toBe(false);
});

test('Excel export keeps Unit and Spare Part columns separate (S16)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const src = await readFile(new URL('../../frontend/modules/laporan/export-laporan-excel.js', import.meta.url), 'utf8');
  const result = await page.evaluate(source => {
    const hooked = source.replace('if (window.__IPSRS_EXCEL_EXPORT_V1) return;', '').replace(/start\(\);\s*\}\)\(\);\s*$/, 'window.__excelUji = () => ({ COLUMNS, COLUMNS_FORM, cellValue });\n})();');
    new Function(hooked)();
    const { COLUMNS, COLUMNS_FORM, cellValue } = window.__excelUji();
    const pick = (cols, row) => Object.fromEntries(cols.filter(c => /Unit|Spare|Tipe|Jumlah/.test(c[0])).map(c => [c[0], String(cellValue(row, c))]));
    const unit = { SparePartUnitKind: 'UNIT', SparePartUnit: 'Pompa', Type: 'CR5', Jumlah: 1, UnitName: 'Pompa', UnitType: 'CR5', UnitJumlah: 1, UnitStatus: 'BARU', SparePartMaterial: null, SparePartMaterialType: null, SparePartMaterialJumlah: null, SparePartMaterialStatus: null };
    const dua = { SparePartUnit: '', Type: '', Jumlah: '', UnitName: 'Pompa', UnitType: 'CR5', UnitJumlah: 1, SparePartMaterial: 'Kapasitor', SparePartMaterialType: '40uF', SparePartMaterialJumlah: 2 };
    return { db: pick(COLUMNS, unit), form: pick(COLUMNS_FORM, dua) };
  }, src);
  expect(result.db['Nama Unit']).toBe('Pompa');
  expect(result.db['Nama Spare Part/Material']).toBe('');
  expect(result.db['Jumlah Spare Part/Material']).toBe('');
  expect(result.form['Nama Unit/Spare Part']).toBe('Pompa\nKapasitor');
  expect(result.form['Jumlah']).toBe('1\n2');
});

test('Draft restore uses the form display helpers and no injected styles remain', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__IPSRS_LHI_DRAFT_V1 && typeof window.syncDateTimeDisplay_ === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(() => {
    const api = window.__IPSRS_LHI_DRAFT_V1;
    sessionStorage.setItem('ipsrs_session_v1', JSON.stringify({ staff_id: 'TEST-DRAFT-T13', nama: 'Petugas Uji' }));
    document.getElementById('Tanggal').value = '2026-12-09';
    document.getElementById('Pukul').value = '08:15';
    document.getElementById('Pelapor').value = 'Perawat A';
    api.saveNow();
    ['Tanggal', 'Pukul', 'Pelapor'].forEach(id => { document.getElementById(id).value = ''; });
    window.syncDateTimeDisplay_();
    api.restoreNow();
    const notice = document.getElementById('lhiDraftAutosaveNotice');
    const out = {
      tanggal: document.getElementById('TanggalWaktuDate').textContent,
      kotakTerisi: document.getElementById('TanggalWaktuDisplay').classList.contains('has-value'),
      pelaporTerbuka: !document.getElementById('pelaporLkFields').hidden,
      ikon: document.getElementById('pelaporLkToggleIcon')?.textContent,
      gayaSuntik: !!document.getElementById('lhiDraftAutosaveNoticeStyle'),
      gayaLangsung: notice ? notice.getAttribute('style') : 'tidak ada',
      tampilan: notice ? getComputedStyle(notice).display : ''
    };
    api.clear();
    return out;
  });
  expect(result).toEqual({ tanggal: '09/12/2026', kotakTerisi: true, pelaporTerbuka: true, ikon: '−', gayaSuntik: false, gayaLangsung: null, tampilan: 'grid' });
});

test('Laporan loader: one request per tab with a short cache, and admin staff filter ignored in Laporan Saya', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadReportsBySelectedMonth === 'function' && typeof window.__ipsrsClearLaporanApiCache === 'function' && document.getElementById('FilterBulan') && document.getElementById('reportTableBody'), null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const calls = [];
    const rows = [
      { ID: 'A1', StaffID: 'S1', Status: 'Selesai', Tanggal: '2026-12-01', Ruang: 'R1', CanEdit: true },
      { ID: 'A2', StaffID: 'S2', Status: 'Belum', Tanggal: '2026-12-02', Ruang: 'R2', CanEdit: false }
    ];
    window.authRun = async function(fn, ...args){ calls.push([fn, ...args]); return { ok: true, data: rows }; };
    CURRENT_SESSION = { staff_id: 'S1', role: 'PETUGAS', nama: 'Uji' };
    adminSelectedStaffId = 'S2';
    window.__ipsrsClearLaporanApiCache();
    await window.loadReportsBySelectedMonth();
    await window.loadReportsBySelectedMonth();
    const sayaCalls = calls.length;
    const sayaRows = document.querySelectorAll('#reportTableBody tr').length;
    await window.forceReloadLaporan();
    return { sayaCalls, sayaRows, afterForce: calls.length, lastArgs: calls[calls.length - 1], staffAfter: adminSelectedStaffId,
      editButtons: document.querySelectorAll('#reportTableBody .report-action button').length };
  });
  expect(result.sayaCalls).toBe(1);
  expect(result.sayaRows).toBe(2);
  expect(result.afterForce).toBe(2);
  expect(result.lastArgs[0]).toBe('apiGetReports');
  expect(result.lastArgs[2]).toBe('S1');
  expect(result.staffAfter).toBe('');
  expect(result.editButtons).toBe(1);
});

test('Old-report reminder adds no style tags when shown repeatedly, and its error toast is styled from CSS', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsCheckOldReportReminder === 'function' && typeof window.endLaporanDataCycle_ === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    window.getSession = () => ({ staff_id: 'S1', role: 'PETUGAS' });
    window.__ipsrsFetchOverdueReports = async () => ({ ok: true, data: [{ ID: 'Z1', Tanggal: '2026-10-01', Status: 'Belum', Item: 'Pompa', Ruang: 'R1', CanEdit: true }] });
    const before = document.querySelectorAll('style').length;
    await window.__ipsrsCheckOldReportReminder();
    await window.__ipsrsCheckOldReportReminder();
    await window.__ipsrsCheckOldReportReminder();
    // Jendela lewat antrean jendela pengingat (12-12-2026): tampil sesudah jeda singkat, dan hanya satu.
    for (let i = 0; i < 40 && !document.getElementById('ipsrsOldReportReminder'); i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 400));
    if (document.querySelectorAll('#ipsrsOldReportReminder').length !== 1) throw new Error('Jendela laporan lama tidak tunggal');
    const box = document.getElementById('ipsrsOldReportReminder');
    const shown = { position: getComputedStyle(box).position, rows: box.querySelectorAll('tbody tr').length };
    box.remove();
    window.__ipsrsFetchOverdueReports = async () => ({ ok: false, msg: 'uji' });
    await window.__ipsrsCheckOldReportReminder();
    const err = document.getElementById('ipsrsOldReportReminderError');
    return { addedStyles: document.querySelectorAll('style').length - before, shown, errPosition: getComputedStyle(err).position, errInline: err.getAttribute('style') };
  });
  expect(result.addedStyles).toBe(0);
  expect(result.shown).toEqual({ position: 'fixed', rows: 1 });
  expect(result.errPosition).toBe('fixed');
  expect(result.errInline).toBeNull();
});

// Audit ulang 12-12-2026: sesudah blokir dibuka, tombol Periksa Kembali memulihkan form login (dulu layar kosong).
test('Block screen: Periksa Kembali restores the login form once the server no longer blocks', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  // Tunggu pemeriksaan status saat aplikasi dibuka selesai (layar login tampil), baru layar blokir dipasang.
  await page.waitForFunction(() => typeof window.renderLhiGlobalBlockScreen_ === 'function' && document.getElementById('ipsrsLoginForm') && !document.getElementById('loginScreen').classList.contains('hidden') && document.getElementById('authLoading').classList.contains('hidden'), null, { timeout: 20000 });
  await page.evaluate(() => window.renderLhiGlobalBlockScreen_('x', { noncompliant_staff: [{ nama: 'Budi', kewajiban_belum_selesai: 8 }] }));
  await expect(page.locator('#ipsrsLoginForm')).toHaveCount(0);
  // Tombol memakai animasi terus-menerus, jadi ditekan lewat elemen langsung (sama dengan uji S17).
  await page.evaluate(() => document.getElementById('lhiGlobalBlockRetry').click());
  await expect(page.locator('#ipsrsLoginForm')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#lhiGlobalBlockRetry')).toHaveCount(0);
});

test('Block screen reset controls are styled on desktop too, and the screen styles end after restore (S17)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.renderLhiGlobalBlockScreen_ === 'function' && typeof window.restoreLhiLoginMarkup_ === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const screen = document.getElementById('loginScreen');
    window.renderLhiGlobalBlockScreen_('x', { noncompliant_staff: [{ nama: 'Budi', kewajiban_belum_selesai: 3 }] });
    const cs = id => getComputedStyle(document.getElementById(id));
    const before = { reset: cs('lhiGlobalBlockReset').display, retry: cs('lhiGlobalBlockRetry').display, backdrop: cs('lhiResetBackdrop').display, backdropPos: cs('lhiResetBackdrop').position, bodyOverflow: getComputedStyle(document.body).overflowY, styleTags: screen.querySelectorAll('style').length };
    document.getElementById('lhiGlobalBlockReset').click();
    const opened = cs('lhiResetBackdrop').display;
    window.restoreLhiLoginMarkup_(screen);
    return { before, opened, afterBodyOverflow: getComputedStyle(document.body).overflowY, screenPos: getComputedStyle(screen).position };
  });
  expect(result.before).toEqual({ reset: 'inline-flex', retry: 'none', backdrop: 'none', backdropPos: 'fixed', bodyOverflow: 'hidden', styleTags: 0 });
  expect(result.opened).toBe('flex');
  expect(result.screenPos).not.toBe('fixed');
});

test('Master data: kategori is view-only, review badge hides at zero, static-data.js is gone', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__ipsrsOpenMasterDataManager === 'function' && typeof window.__ipsrsRefreshMasterReviewCount === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    window.getSession = () => ({ staff_id: 'K1', role: 'KA_IPSRS' });
    window.authRun = async (fn) => fn === 'apiManageMasterData'
      ? { ok: true, data: [{ id: 3, data_type: 'KATEGORI', name: 'PEMELIHARAAN', sort_order: 1, is_active: true }, { id: 1, data_type: 'AREA', name: 'Gedung A', sort_order: 1, is_active: true }] }
      : { ok: true, data: [] };
    window.__ipsrsOpenMasterDataManager('kategori');
    await new Promise(r => setTimeout(r, 100));
    const kategori = { add: !!document.getElementById('masterCrudAdd'), edit: document.querySelectorAll('#masterCrudBody [data-edit],#masterCrudBody [data-delete]').length, rows: document.querySelectorAll('#masterCrudBody .ipsrs-master-crud-row').length };
    window.__ipsrsOpenMasterDataManager('area');
    await new Promise(r => setTimeout(r, 100));
    const area = { add: !!document.getElementById('masterCrudAdd'), edit: document.querySelectorAll('#masterCrudBody [data-edit]').length };
    await window.__ipsrsRefreshMasterReviewCount();
    const badge = document.getElementById('masterDataReviewCount');
    return { kategori, area, badgeHidden: badge.hidden, badgeDisplay: getComputedStyle(badge).display,
      staticLoaded: Array.from(document.scripts).some(s => /static-data\.js/.test(s.src)) };
  });
  expect(result.kategori).toEqual({ add: false, edit: 0, rows: 1 });
  expect(result.area).toEqual({ add: true, edit: 1 });
  expect(result.badgeHidden).toBe(true);
  expect(result.badgeDisplay).toBe('none');
  expect(result.staticLoaded).toBe(false);
});

test('Monitoring Petugas: two-letter initials, and a status-only change is re-rendered', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadOnlineUsers === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.online, null, { timeout: 20000 });
  await page.evaluate(() => window.__ipsrsPageReady.online);
  const result = await page.evaluate(async () => {
    CURRENT_SESSION = { staff_id: 'K1', role: 'KA_IPSRS', nama: 'KA' };
    let status = 'AKTIF';
    window.authRun = async (fn) => fn === 'apiGetOnlineUsers'
      ? { ok: true, data: [{ staff_id: 'A1', nama: 'Budi Santoso', role: 'Staf', online: true, status }] }
      : { ok: true, data: [{ staff_id: 'A1', status_hari_ini: 'SUDAH_ISI', hari_ke: 0 }] };
    await window.loadOnlineUsers();
    const card = () => document.querySelector('#onlineUsersList .online-user-card');
    const initials = card().querySelector('.online-avatar-inisial').textContent;
    const before = card().querySelector('.online-badges').textContent;
    status = 'DIBLOKIR_LHI_7_HARI';
    await window.loadOnlineUsers();
    return { initials, before, after: card().querySelector('.online-badges').textContent, inline: document.querySelectorAll('#onlineUsersList [style]').length };
  });
  expect(result.initials).toBe('BS');
  expect(result.before).toContain('AKUN AKTIF');
  expect(result.after).toContain('AKUN DIBLOKIR');
  expect(result.inline).toBe(0);
});

// Temuan KA IPSRS 12-12-2026: kartu Belum isi LHI hari ini harus sama dengan total dikurangi yang sudah isi
// (21 petugas, 4 sudah isi, tampil 3 karena yang masih dalam jatah libur tidak ikut dihitung).
test('Monitoring Petugas: Belum isi LHI hari ini counts every staff without LHI today', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadOnlineUsers === 'function' && window.__ipsrsPageReady && window.__ipsrsPageReady.online, null, { timeout: 20000 });
  await page.evaluate(() => window.__ipsrsPageReady.online);
  const teks = await page.evaluate(async () => {
    CURRENT_SESSION = { staff_id: 'K1', role: 'KA_IPSRS', nama: 'KA' };
    const status = i => i < 4 ? 'SUDAH_ISI' : (i < 7 ? 'BELUM_ISI' : 'BELUM_ISI_JATAH_LIBUR');
    const ids = Array.from({ length: 21 }, (_, i) => 'S' + i);
    window.authRun = async (fn) => fn === 'apiGetOnlineUsers'
      ? { ok: true, data: ids.map(id => ({ staff_id: id, nama: 'Petugas ' + id, role: 'Staf', online: false, status: 'AKTIF' })) }
      : { ok: true, data: ids.map((id, i) => ({ staff_id: id, status_hari_ini: status(i), hari_ke: 0 })) };
    await window.loadOnlineUsers();
    return [document.getElementById('lhiTodaySummary').textContent, document.getElementById('lhiMissingSummary').textContent];
  });
  expect(teks).toEqual(['4 / 21 petugas', '17 petugas']);
});

test('Logout and session expiry still reach the login screen before the Laporan module loads (C3)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.doLogout === 'function' && typeof window.showLoginScreen === 'function', null, { timeout: 15000 });
  const result = await page.evaluate(() => {
    const asli = window.resetLaporanUnfinishedState;
    delete window.resetLaporanUnfinishedState;
    let galat = '';
    try { window.showLoginScreen('Sesi berakhir, silakan login kembali.'); window.doLogout(); } catch (e) { galat = String(e && e.message || e); }
    if (asli) window.resetLaporanUnfinishedState = asli;
    return { galat, loginTampil: !document.getElementById('loginScreen').classList.contains('hidden') };
  });
  expect(result.galat).toBe('');
  expect(result.loginTampil).toBe(true);
});

test('Edit sends the version opened and shows the conflict message from the server (S2)', async ({ page }) => {
  let body = null;
  await page.route('**/functions/v1/ipsrs-api', async route => {
    body = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'VERSI_BENTROK', msg: 'Laporan ini sudah diubah orang lain sejak Anda membukanya.' }) });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.gsRun === 'function' && typeof _editingReportVersion !== 'undefined', null, { timeout: 20000 });
  const json = await page.evaluate(async () => {
    window.getFreshSupabaseAccessToken_ = async () => 'token-uji';
    return await window.gsRun('apiUpdateReport', 'LAP-UJI-1', { Ruang: 'Uji' }, 7);
  });
  expect(body.action).toBe('apiUpdateReport');
  expect(body.data.reportId).toBe('LAP-UJI-1');
  expect(body.data.expectedVersion).toBe(7);
  expect(json.code).toBe('VERSI_BENTROK');
});

test('Master data load failure is retried and then shown on the input form (R19)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.loadMasterDataWithRetry_ === 'function' && typeof window.loadMasterDataFromSupabase === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    let panggil = 0;
    const asli = window.loadMasterDataFromSupabase;
    window.loadMasterDataFromSupabase = async () => { panggil++; return false; };
    const gagal = await window.loadMasterDataWithRetry_([0, 10, 10]);
    const pesanGagal = document.getElementById('msgInput').innerText;
    window.loadMasterDataFromSupabase = async () => true;
    const pulih = await window.loadMasterDataWithRetry_([0]);
    const pesanPulih = document.getElementById('msgInput').innerText;
    window.loadMasterDataFromSupabase = asli;
    return { gagal, panggil, pesanGagal, pulih, pesanPulih };
  });
  expect(result.gagal).toBe(false);
  expect(result.panggil).toBe(3);
  expect(result.pesanGagal).toContain('gagal dimuat');
  expect(result.pulih).toBe(true);
  expect(result.pesanPulih).toBe('');
});

test('KA can strengthen the stored Reset code without changing it (R13)', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.perkuatKodeReset === 'function', null, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const box = document.createElement('div');
    box.innerHTML = '<input id="accessKodeReset"><div id="accessKodeResetMsg"></div>';
    document.body.appendChild(box);
    const calls = [];
    window.authRun = async (fn, ...args) => { calls.push([fn, ...args]); return { ok: true, msg: 'Penyimpanan kode Reset sudah diperkuat. Kode Reset Anda tetap sama.' }; };
    const input = document.getElementById('accessKodeReset'), msg = document.getElementById('accessKodeResetMsg');
    input.value = '12ab';
    await window.perkuatKodeReset();
    const pesanSalah = msg.textContent, panggilSalah = calls.length;
    input.value = '123456';
    await window.perkuatKodeReset();
    return { pesanSalah, panggilSalah, calls, pesan: msg.textContent, kosong: input.value };
  });
  expect(result.pesanSalah).toContain('6 digit');
  expect(result.panggilSalah).toBe(0);
  expect(result.calls).toEqual([['apiPerkuatKodeReset', '123456']]);
  expect(result.pesan).toContain('tetap sama');
  expect(result.kosong).toBe('');
});
