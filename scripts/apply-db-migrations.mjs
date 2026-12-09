// Menerapkan migrasi database dari GitHub ke Supabase (dijalankan oleh GitHub saat pemasangan).
//
// Aturan proyek: GitHub adalah kode utama, Supabase adalah tempat data dan runtime.
// Script ini menerapkan file di supabase/migrations yang BELUM tercatat di
// supabase_migrations.schema_migrations produksi, dengan versi >= MIGRATION_CUTOFF.
// Riwayat sebelum batas ini tidak diproses karena nama file lama di repo tidak sama
// dengan versi yang tercatat di produksi (diterapkan manual di masa lalu).
//
// Setiap migrasi dijalankan dalam satu transaksi bersama pencatatan versinya:
// jika gagal, tidak ada perubahan sebagian dan deploy berhenti.
//
// Env: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF. Opsi: --dry-run

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const MIGRATION_CUTOFF = '20261206000000';
const dryRun = process.argv.includes('--dry-run');
const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF;
if (!token || !ref) {
  console.error('❌ SUPABASE_ACCESS_TOKEN dan SUPABASE_PROJECT_REF wajib ada.');
  process.exit(1);
}

async function query(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 2000)}`);
  return text ? JSON.parse(text) : [];
}

function dollarTag(sql) {
  let tag = 'mig';
  let i = 0;
  while (sql.includes(`$${tag}$`)) tag = `mig${++i}`;
  return `$${tag}$`;
}

const dir = path.join(process.cwd(), 'supabase', 'migrations');
const files = (await readdir(dir)).filter((f) => /^\d{14}_[A-Za-z0-9_-]+\.sql$/.test(f)).sort();
const rows = await query('select version from supabase_migrations.schema_migrations');
const applied = new Set(rows.map((r) => String(r.version)));

const pending = files.filter((f) => {
  const version = f.slice(0, 14);
  return version >= MIGRATION_CUTOFF && !applied.has(version);
});

if (pending.length === 0) {
  console.log('✅ Tidak ada migrasi database baru. Produksi sudah sama dengan GitHub.');
  process.exit(0);
}

for (const file of pending) {
  const version = file.slice(0, 14);
  const name = file.slice(15, -4);
  const sql = await readFile(path.join(dir, file), 'utf8');
  if (/^\s*(begin|commit|rollback)\s*;/im.test(sql)) {
    throw new Error(`❌ ${file} memuat BEGIN/COMMIT sendiri; transaksi diatur oleh script ini.`);
  }
  const tag = dollarTag(sql);
  const wrapped = `begin;\n${sql}\n;\ninsert into supabase_migrations.schema_migrations(version, name, statements)\nvalues ('${version}', '${name.replace(/'/g, "''")}', array[${tag}${sql}${tag}]);\ncommit;`;
  if (dryRun) {
    console.log(`ℹ️ [dry-run] akan diterapkan: ${file}`);
    continue;
  }
  console.log(`▶️ Menerapkan ${file} ...`);
  await query(wrapped);
  console.log(`✅ ${file} diterapkan dan dicatat (versi ${version}).`);
}
