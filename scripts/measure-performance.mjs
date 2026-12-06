// Ukur kecepatan aplikasi LHI di produksi (dijalankan oleh GitHub). Hanya membaca, tidak login.
//
// Target Master Projek (NF-06): halaman tampil maksimal 3 detik dan aksi maksimal 2 detik
// pada jaringan seluler normal.
//
// Yang diukur:
// - Waktu sampai layar login siap dipakai (semua script aplikasi selesai dimuat), kunjungan
//   pertama (tanpa cache) dan kunjungan ulang (dengan cache), pada tiga profil jaringan.
// - Waktu jawab fungsi server yang tidak memerlukan login (lhi-block-status, ipsrs-api).
// Aksi yang memerlukan login (simpan laporan, buka daftar) baru dapat diukur setelah akun uji tersedia.
//
// Hasil: performance-result.json dan ringkasan di halaman hasil GitHub.

import { chromium } from 'playwright';
import { readFile, writeFile, appendFile } from 'node:fs/promises';

const URL_APP = process.env.IPSRS_FRONTEND_URL || 'https://laporan-harian-ipsrs.rspc.workers.dev/';
const ref = process.env.SUPABASE_PROJECT_REF || 'tcrmlhfsroyhaxdfwyll';
const RUNS = Number(process.env.PERF_RUNS || 3);
const TARGET_PAGE_MS = 3000, TARGET_ACTION_MS = 2000;

// Profil jaringan (kecepatan dalam byte per detik). CPU diperlambat 4 kali untuk meniru ponsel Android kelas menengah.
const PROFILES = [
  { name: 'Tanpa batasan (komputer)', net: null, cpu: 1 },
  { name: '4G seluler normal (9 Mbps, jeda 150 ms, CPU ponsel)', net: { latency: 150, down: 9e6 / 8, up: 1.5e6 / 8 }, cpu: 4 },
  { name: '4G lemah (1,6 Mbps, jeda 150 ms, CPU ponsel)', net: { latency: 150, down: 1.6e6 / 8, up: 0.75e6 / 8 }, cpu: 4 },
];

const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };

async function loadOnce(browser, profile, warm) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  if (profile.net) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: profile.net.latency, downloadThroughput: profile.net.down, uploadThroughput: profile.net.up });
  if (profile.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
  const ready = () => page.waitForFunction(() => {
    if (typeof window.goPage !== 'function') return false;
    const login = document.getElementById('loginScreen');
    const visible = el => el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
    return visible(login) || !!document.getElementById('lhiGlobalBlockReset') || !!document.getElementById('lhiGlobalBlockRetry');
  }, null, { timeout: 60000, polling: 50 });
  if (warm) { await page.goto(URL_APP, { waitUntil: 'domcontentloaded' }); await ready(); }
  const t0 = Date.now();
  await page.goto(URL_APP, { waitUntil: 'domcontentloaded' });
  await ready();
  const ms = Date.now() - t0;
  await context.close();
  return ms;
}

async function apiTimes(n) {
  const config = await readFile(new URL('../frontend/core/config.js', import.meta.url), 'utf8');
  const key = (config.match(/IPSRS_SUPABASE_PUBLISHABLE_KEY\s*=\s*'([^']+)'/) || [])[1] || '';
  const base = `https://${ref}.supabase.co/functions/v1`;
  const out = { 'lhi-block-status': [], 'ipsrs-api (tanpa login)': [] };
  for (let i = 0; i < n; i++) {
    let t = Date.now(); await fetch(`${base}/lhi-block-status`, { headers: { apikey: key, Origin: new URL(URL_APP).origin } }).then(r => { if (!r.ok) throw new Error('lhi-block-status HTTP ' + r.status); return r.text(); }); out['lhi-block-status'].push(Date.now() - t);
    t = Date.now(); await fetch(`${base}/ipsrs-api`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"apiWhoAmI","data":{}}' }).then(r => r.text()); out['ipsrs-api (tanpa login)'].push(Date.now() - t);
  }
  return out;
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const pages = [];
for (const p of PROFILES) {
  for (const warm of [false, true]) {
    const times = [];
    for (let i = 0; i < RUNS; i++) { times.push(await loadOnce(browser, p, warm)); console.error('ukur', p.name, warm ? 'ulang' : 'pertama', times[times.length - 1], 'ms'); }
    pages.push({ profil: p.name, kunjungan: warm ? 'ulang (dengan cache)' : 'pertama (tanpa cache)', median_ms: median(times), semua_ms: times });
  }
}
await browser.close();
const api = await apiTimes(5);
const apiRows = Object.entries(api).map(([nama, t]) => ({ nama, median_ms: median(t), semua_ms: t }));

const result = { waktu_utc: new Date().toISOString(), url: URL_APP, target: { halaman_ms: TARGET_PAGE_MS, aksi_ms: TARGET_ACTION_MS }, halaman: pages, server: apiRows };
await writeFile('performance-result.json', JSON.stringify(result, null, 2));

const sec = ms => (ms / 1000).toFixed(2).replace('.', ',') + ' detik';
const lines = ['## Ukur Kecepatan LHI', '', `Diukur ${result.waktu_utc} terhadap ${URL_APP}. Median dari ${RUNS} kali ukur.`, '',
  '| Profil jaringan | Kunjungan | Sampai layar login siap | Target 3 detik |', '|---|---|---|---|',
  ...pages.map(r => `| ${r.profil} | ${r.kunjungan} | ${sec(r.median_ms)} | ${r.median_ms <= TARGET_PAGE_MS ? 'Tercapai' : 'Belum tercapai'} |`),
  '', '| Fungsi server | Waktu jawab | Target 2 detik |', '|---|---|---|',
  ...apiRows.map(r => `| ${r.nama} | ${sec(r.median_ms)} | ${r.median_ms <= TARGET_ACTION_MS ? 'Tercapai' : 'Belum tercapai'} |`),
  '', 'Aksi yang memerlukan login belum diukur karena belum ada akun uji.'];
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
