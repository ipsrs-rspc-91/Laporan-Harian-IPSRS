// Pantau produksi LHI (dijalankan oleh GitHub secara terjadwal). Hanya membaca, tidak mengubah data.
//
// Memeriksa:
// 1. Tampilan di Cloudflare dapat dibuka.
// 2. Fungsi lhi-block-status menjawab normal.
// 3. Fungsi ipsrs-api berjalan (permintaan tanpa login ditolak normal, bukan gagal dimuat).
// 4. Penjadwal LHI (pg_cron) masih berjalan dan berhasil dalam 20 menit terakhir.
// 5. Tidak ada fungsi database SECURITY DEFINER yang dapat dipanggil tanpa melalui server.
// 6. Tidak ada fungsi database (skema public dan private) yang dapat dipanggil tanpa login.
// 7. Fungsi login ipsrs-login berjalan dan menolak asal asing (tanpa mencoba login, agar tidak tercatat sebagai percobaan gagal).
//
// Env: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF. Hasil ditulis ke monitor-result.json.
// Keluar dengan kode 1 bila ada pemeriksaan yang gagal.

import { readFile, writeFile } from 'node:fs/promises';

const ref = process.env.SUPABASE_PROJECT_REF || 'tcrmlhfsroyhaxdfwyll';
const token = process.env.SUPABASE_ACCESS_TOKEN;
const FRONTEND_URL = process.env.IPSRS_FRONTEND_URL || 'https://laporan-harian-ipsrs.rspc.workers.dev/';
const SCHEDULER_JOB = 'lhi-discipline-scheduler-every-5-minutes';
const SCHEDULER_MAX_AGE_MIN = 20;

const config = await readFile(new URL('../frontend/core/config.js', import.meta.url), 'utf8');
const publishableKey = (config.match(/IPSRS_SUPABASE_PUBLISHABLE_KEY\s*=\s*'([^']+)'/) || [])[1] || '';
const base = `https://${ref}.supabase.co/functions/v1`;

async function timed(fn) {
  const t0 = Date.now();
  try { const v = await fn(); return { ms: Date.now() - t0, ...v }; }
  catch (e) { return { ms: Date.now() - t0, ok: false, detail: String(e && e.message || e) }; }
}

const checks = [];
async function check(name, fn) {
  const r = await timed(fn);
  checks.push({ name, ok: !!r.ok, ms: r.ms, detail: r.detail || '' });
}

await check('Tampilan Cloudflare dapat dibuka', async () => {
  const res = await fetch(FRONTEND_URL, { cache: 'no-store' });
  const html = await res.text();
  return { ok: res.ok && html.includes('core/manifest.js'), detail: `HTTP ${res.status}` };
});

await check('Fungsi lhi-block-status menjawab', async () => {
  // Fungsi LHI hanya melayani asal (origin) aplikasi yang terdaftar, sama seperti dari browser pengguna.
  const res = await fetch(`${base}/lhi-block-status`, { headers: { apikey: publishableKey, Origin: new URL(FRONTEND_URL).origin } });
  const json = await res.json().catch(() => null);
  return { ok: res.ok && json && json.ok === true, detail: `HTTP ${res.status}${json && json.blocked ? ', Mode Blok global aktif' : ''}` };
});

await check('Fungsi ipsrs-api berjalan', async () => {
  const res = await fetch(`${base}/ipsrs-api`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'apiWhoAmI', data: {} }),
  });
  return { ok: res.status < 500, detail: `HTTP ${res.status}` };
});

await check('Penjadwal LHI berjalan', async () => {
  if (!token) return { ok: false, detail: 'SUPABASE_ACCESS_TOKEN tidak tersedia' };
  const sql = `select d.status, d.end_time, extract(epoch from (now()-d.end_time))/60 as menit_lalu
    from cron.job_run_details d join cron.job j on j.jobid=d.jobid
    where j.jobname='${SCHEDULER_JOB}' order by d.start_time desc limit 1`;
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query?read_only=true`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }),
  });
  const rows = await res.json().catch(() => null);
  const last = Array.isArray(rows) ? rows[0] : null;
  if (!res.ok || !last) return { ok: false, detail: `Tidak dapat membaca riwayat penjadwal (HTTP ${res.status})` };
  const age = Math.round(Number(last.menit_lalu));
  return {
    ok: last.status === 'succeeded' && age <= SCHEDULER_MAX_AGE_MIN,
    detail: `terakhir ${last.status}, ${age} menit lalu`,
  };
});

await check('Tidak ada fungsi database berhak penuh yang terbuka untuk publik', async () => {
  if (!token) return { ok: false, detail: 'SUPABASE_ACCESS_TOKEN tidak tersedia' };
  // Fungsi SECURITY DEFINER yang dapat dipanggil anon/authenticated melewati pemeriksaan hak akses server.
  const sql = `select string_agg(p.proname, ', ' order by p.proname) as nama
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
      and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))`;
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query?read_only=true`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }),
  });
  const rows = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(rows)) return { ok: false, detail: `Tidak dapat memeriksa (HTTP ${res.status})` };
  const nama = rows[0] && rows[0].nama;
  return { ok: !nama, detail: nama ? `terbuka: ${nama}` : 'semua tertutup' };
});

// Audit ulang 12-12-2026: peran anon (tanpa login) tidak boleh dapat memanggil fungsi apa pun di skema public dan
// private, termasuk fungsi pemicu dan fungsi biasa (dulu satu fungsi pemicu di skema private terlewat).
await check('Tidak ada fungsi database yang dapat dipanggil tanpa login', async () => {
  if (!token) return { ok: false, detail: 'SUPABASE_ACCESS_TOKEN tidak tersedia' };
  const sql = `select string_agg(n.nspname||'.'||p.proname, ', ' order by 1) as nama
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    left join pg_depend d on d.objid=p.oid and d.deptype='e'
    where n.nspname in ('public','private') and d.objid is null and has_function_privilege('anon', p.oid, 'EXECUTE')`;
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query?read_only=true`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }),
  });
  const rows = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(rows)) return { ok: false, detail: `Tidak dapat memeriksa (HTTP ${res.status})` };
  const nama = rows[0] && rows[0].nama;
  return { ok: !nama, detail: nama ? `dapat dipanggil tanpa login: ${nama}` : 'semua tertutup' };
});

await check('Fungsi login ipsrs-login berjalan dan hanya menerima asal aplikasi', async () => {
  // GET tidak menyentuh data dan tidak dicatat sebagai percobaan login.
  // Dari asal aplikasi: fungsi yang hidup menjawab 405. Dari asal asing: wajib 403, bukti LHI_ALLOWED_ORIGINS terpasang.
  // (Temuan R136: versi Tahap 18 memanggil tanpa asal sehingga selalu 403 dan memicu laporan gangguan palsu.)
  const appOrigin = new URL(FRONTEND_URL).origin;
  const sah = await fetch(`${base}/ipsrs-login`, { method: 'GET', headers: { apikey: publishableKey, Origin: appOrigin } });
  const asing = await fetch(`${base}/ipsrs-login`, { method: 'GET', headers: { apikey: publishableKey, Origin: 'https://asal-asing.invalid' } });
  return { ok: sah.status === 405 && asing.status === 403, detail: `asal aplikasi HTTP ${sah.status}, asal asing HTTP ${asing.status}` };
});

const failed = checks.filter(c => !c.ok);
const result = { waktu_utc: new Date().toISOString(), ok: failed.length === 0, checks };
await writeFile('monitor-result.json', JSON.stringify(result, null, 2));
for (const c of checks) console.log(`${c.ok ? '✅' : '❌'} ${c.name}: ${c.detail} (${c.ms} ms)`);
process.exit(failed.length ? 1 : 0);
