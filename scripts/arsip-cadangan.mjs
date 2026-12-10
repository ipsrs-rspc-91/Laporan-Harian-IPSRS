// Arsip tabel cadangan LHI ke penyimpanan privat Supabase Storage (penutup audit langkah 2, B8, 10-12-2026).
//
// Tujuan: sebelum tabel cadangan lama ditinjau dan (atas persetujuan KA IPSRS) dihapus pada 13-12-2026,
// seluruh isinya disimpan dulu di luar database. Arsip TIDAK boleh ke GitHub karena repo publik dan
// sebagian tabel berisi sandi acak kode Reset; karena itu disimpan di bucket privat Supabase Storage.
//
// Yang dilakukan:
//   1. Mendata tabel cadangan (skema rollback_20260926_1816 dan lhi_stage1_checkpoint_20261102, serta tabel
//      bernama *_backup_YYYYMMDD atau *_snapshot_YYYYMMDD di skema mana pun). Hanya MEMBACA database.
//   2. Mengekspor setiap tabel (isi dan daftar kolom) sebagai JSON terkompresi ke bucket privat.
//   3. Mengunduh ulang setiap berkas dan mencocokkan jumlah baris serta sidik jari SHA-256.
//   4. Menulis manifest.json (tabel, jumlah baris, ukuran, sidik jari) di folder yang sama.
// Isi tabel tidak pernah dicetak ke log. Database tidak diubah.
//
// Env: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF. Argumen: --folder=<nama> (bawaan tanggal hari ini WIB).
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF;
if (!token || !ref) { console.error('❌ SUPABASE_ACCESS_TOKEN dan SUPABASE_PROJECT_REF wajib ada.'); process.exit(1); }
const BUCKET = 'arsip-cadangan-lhi';
const tanggal = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const folder = (process.argv.find((a) => a.startsWith('--folder=')) || '').slice(9) || `arsip-${tanggal}`;
if (!/^[a-z0-9-]{4,40}$/.test(folder)) { console.error('❌ Nama folder tidak valid.'); process.exit(1); }

async function query(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query?read_only=true`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Query gagal (HTTP ${res.status}).`);
  return JSON.parse(text);
}

// Kunci layanan hanya disimpan di memori proses ini, tidak pernah dicetak.
const keys = await (await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, {
  headers: { Authorization: `Bearer ${token}` },
})).json();
const daftarKunci = Array.isArray(keys) ? keys : [];
// Utamakan kunci service_role (JWT); kunci rahasia baru (sb_secret_) cukup dikirim lewat header apikey.
const service = (daftarKunci.find((k) => k.name === 'service_role') || daftarKunci.find((k) => k.type === 'secret'))?.api_key;
if (!service) { console.error('❌ Kunci layanan tidak dapat dibaca.'); process.exit(1); }
const storage = `https://${ref}.supabase.co/storage/v1`;
const auth = service.startsWith('eyJ') ? { Authorization: `Bearer ${service}`, apikey: service } : { apikey: service };

// Bucket privat: dibuat bila belum ada; bila sudah ada dipastikan tetap privat.
const cek = await fetch(`${storage}/bucket/${BUCKET}`, { headers: auth });
if (cek.status === 200) {
  const b = await cek.json();
  if (b.public) { console.error('❌ Bucket arsip ternyata publik. Dihentikan.'); process.exit(1); }
} else {
  const buat = await fetch(`${storage}/bucket`, {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  });
  if (!buat.ok) { console.error(`❌ Bucket arsip gagal dibuat (HTTP ${buat.status}).`); process.exit(1); }
  console.log(`✅ Bucket privat ${BUCKET} dibuat.`);
}

const daftar = await query(`select n.nspname as skema, c.relname as tabel
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where c.relkind='r' and (n.nspname in ('rollback_20260926_1816','lhi_stage1_checkpoint_20261102')
    or c.relname ~ '(backup|snapshot)_[0-9]{8}$')
  order by 1,2`);
console.log(`Tabel cadangan ditemukan: ${daftar.length}`);

const manifest = { dibuat: new Date().toISOString(), proyek: ref, bucket: BUCKET, folder, tabel: [] };
let gagal = 0;
for (const { skema, tabel } of daftar) {
  const ident = `"${skema.replace(/"/g, '""')}"."${tabel.replace(/"/g, '""')}"`;
  const kolom = await query(`select column_name, data_type, is_nullable from information_schema.columns
    where table_schema='${skema.replace(/'/g, "''")}' and table_name='${tabel.replace(/'/g, "''")}' order by ordinal_position`);
  const [{ isi }] = await query(`select coalesce(json_agg(t), '[]'::json) as isi from ${ident} t`);
  const baris = Array.isArray(isi) ? isi.length : 0;
  const gz = gzipSync(Buffer.from(JSON.stringify({ skema, tabel, kolom, baris, isi })));
  const sidik = createHash('sha256').update(gz).digest('hex');
  const jalur = `${folder}/${skema}.${tabel}.json.gz`;
  const up = await fetch(`${storage}/object/${BUCKET}/${jalur}`, {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/gzip', 'x-upsert': 'true' }, body: gz,
  });
  // Pemeriksaan ulang: unduh, cocokkan sidik jari dan jumlah baris.
  let cocok = false;
  if (up.ok) {
    const down = await fetch(`${storage}/object/authenticated/${BUCKET}/${jalur}`, { headers: auth });
    if (down.ok) {
      const buf = Buffer.from(await down.arrayBuffer());
      const isiUlang = JSON.parse(gunzipSync(buf).toString());
      cocok = createHash('sha256').update(buf).digest('hex') === sidik && isiUlang.isi.length === baris;
    }
  }
  if (!cocok) gagal++;
  manifest.tabel.push({ skema, tabel, baris, kolom: kolom.length, byte_gz: gz.length, sha256: sidik, berkas: jalur, terverifikasi: cocok });
  console.log(`${cocok ? '✅' : '❌'} ${skema}.${tabel}: ${baris} baris, ${gz.length} byte`);
}

const upM = await fetch(`${storage}/object/${BUCKET}/${folder}/manifest.json`, {
  method: 'POST', headers: { ...auth, 'Content-Type': 'application/json', 'x-upsert': 'true' },
  body: JSON.stringify(manifest, null, 2),
});
if (!upM.ok) { console.error('❌ manifest.json gagal disimpan.'); process.exit(1); }
const totalBaris = manifest.tabel.reduce((n, t) => n + t.baris, 0);
console.log(`Ringkasan: ${manifest.tabel.length} tabel, ${totalBaris} baris, ${gagal} gagal. Folder: ${BUCKET}/${folder}`);
if (gagal) process.exit(1);
