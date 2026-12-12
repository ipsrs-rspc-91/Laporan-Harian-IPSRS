// Mengekspor struktur database produksi Supabase ke repo, agar GitHub tetap menjadi kode utama.
// Dijalankan oleh workflow "Sync Production Schema" (manual). Hasil diunggah sebagai artifact
// dan di-commit ke repo setelah diperiksa.
//
// Output (folder export/):
//   migrations/<version>_<name>.sql  : SQL setiap migrasi yang tercatat di produksi (persis)
//   schema/functions.sql             : definisi seluruh fungsi schema public
//   schema/functions-private.sql     : definisi seluruh fungsi schema private
//   schema/triggers.sql              : seluruh trigger non-internal schema public
//   schema/policies.sql              : seluruh RLS policy schema public
//   schema/tables.sql                : kolom setiap tabel schema public (referensi)
//   schema/cron.sql                  : jadwal pg_cron
//   schema/privileges.sql            : hak anon/authenticated atas fungsi dan tabel
//
// Env: SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF;
if (!token || !ref) { console.error('❌ SUPABASE_ACCESS_TOKEN dan SUPABASE_PROJECT_REF wajib ada.'); process.exit(1); }

async function query(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query?read_only=true`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 1000)}`);
  return JSON.parse(text);
}

const out = path.join(process.cwd(), 'export');
await mkdir(path.join(out, 'migrations'), { recursive: true });
await mkdir(path.join(out, 'schema'), { recursive: true });

const migrations = await query(`select version, name, statements from supabase_migrations.schema_migrations order by version`);
for (const m of migrations) {
  const safe = String(m.name || 'migration').replace(/[^A-Za-z0-9_-]+/g, '_');
  const body = (m.statements || []).join('\n');
  await writeFile(path.join(out, 'migrations', `${m.version}_${safe}.sql`), body.endsWith('\n') ? body : body + '\n');
}
console.log(`✅ ${migrations.length} migrasi produksi diekspor.`);

const header = (t) => `-- ${t}\n-- Diekspor otomatis dari produksi Supabase (${ref}) oleh scripts/export-production-schema.mjs.\n-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.\n\n`;

const fns = await query(`select p.proname, pg_get_function_identity_arguments(p.oid) args, pg_get_functiondef(p.oid) def
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  left join pg_depend d on d.objid=p.oid and d.deptype='e'
  where n.nspname='public' and p.prokind in ('f','p') and d.objid is null
  order by p.proname, args`);
await writeFile(path.join(out, 'schema', 'functions.sql'),
  header('Fungsi schema public') + fns.map((f) => `-- ${f.proname}(${f.args})\n${f.def.trim()};\n`).join('\n'));

// Temuan B4 (cek ulang 10-12-2026): fungsi schema private (pengecek peran dan izin yang dipakai aturan akses)
// dulu tidak ikut diekspor, sehingga potret GitHub tidak lengkap.
const fnsPrivate = await query(`select p.proname, pg_get_function_identity_arguments(p.oid) args, pg_get_functiondef(p.oid) def
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  left join pg_depend d on d.objid=p.oid and d.deptype='e'
  where n.nspname='private' and p.prokind in ('f','p') and d.objid is null
  order by p.proname, args`);
await writeFile(path.join(out, 'schema', 'functions-private.sql'),
  header('Fungsi schema private') + fnsPrivate.map((f) => `-- private.${f.proname}(${f.args})\n${f.def.trim()};\n`).join('\n'));

const trg = await query(`select c.relname tbl, t.tgname, pg_get_triggerdef(t.oid) def
  from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and not t.tgisinternal order by c.relname, t.tgname`);
await writeFile(path.join(out, 'schema', 'triggers.sql'),
  header('Trigger schema public') + trg.map((t) => `${t.def};`).join('\n') + '\n');

const pol = await query(`select tablename, policyname, permissive, roles::text roles, cmd, qual, with_check
  from pg_policies where schemaname='public' order by tablename, policyname`);
await writeFile(path.join(out, 'schema', 'policies.sql'),
  header('RLS policy schema public') + pol.map((p) =>
    `create policy "${p.policyname}" on public.${p.tablename} as ${p.permissive} for ${p.cmd} to ${String(p.roles).replace(/[{}]/g, '')}` +
    (p.qual ? `\n  using (${p.qual})` : '') + (p.with_check ? `\n  with check (${p.with_check})` : '') + ';\n').join('\n'));

const cols = await query(`select table_name, column_name, data_type, is_nullable, column_default
  from information_schema.columns where table_schema='public' order by table_name, ordinal_position`);
const byTable = {};
for (const c of cols) (byTable[c.table_name] ||= []).push(c);
await writeFile(path.join(out, 'schema', 'tables.sql'),
  header('Kolom tabel schema public') + Object.entries(byTable).map(([t, cs]) =>
    `-- table public.${t}\n` + cs.map((c) => `--   ${c.column_name} ${c.data_type}${c.is_nullable === 'NO' ? ' not null' : ''}${c.column_default ? ' default ' + c.column_default : ''}`).join('\n')).join('\n\n') + '\n');

const cron = await query(`select jobname, schedule, command, active from cron.job order by jobname`);
await writeFile(path.join(out, 'schema', 'cron.sql'),
  header('Jadwal pg_cron') + cron.map((j) => `-- ${j.jobname} (active=${j.active})\nselect cron.schedule('${j.jobname}', '${j.schedule}', $cron$${j.command}$cron$);\n`).join('\n'));

// Hak akses: siapa (anon, authenticated) yang dapat menjalankan fungsi dan membaca/mengubah tabel.
// Dicatat agar celah hak akses terlihat dari GitHub tanpa membuka Supabase.
const fnPriv = await query(`select p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef secdef,
    has_function_privilege('anon', p.oid, 'EXECUTE') anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') auth
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1, 2`);
const fnPrivPrivate = await query(`select p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef secdef,
    has_function_privilege('anon', p.oid, 'EXECUTE') anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') auth
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' order by 1, 2`);
const tblPriv = await query(`select c.relname, c.relrowsecurity rls,
    has_table_privilege('anon', c.oid, 'SELECT') anon_select, has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') anon_write,
    has_table_privilege('authenticated', c.oid, 'SELECT') auth_select, has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE') auth_write
  from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','v') order by 1`);
const yn = (v) => (v ? 'ya' : '-');
await writeFile(path.join(out, 'schema', 'privileges.sql'),
  header('Hak akses fungsi dan tabel schema public (anon dan authenticated)') +
  '-- Fungsi: nama(argumen) | security definer | anon boleh jalankan | authenticated boleh jalankan\n' +
  fnPriv.map((f) => `-- ${f.proname}(${f.args}) | definer ${yn(f.secdef)} | anon ${yn(f.anon)} | authenticated ${yn(f.auth)}`).join('\n') +
  '\n\n-- Tabel: nama | RLS | anon baca | anon ubah | authenticated baca | authenticated ubah\n' +
  tblPriv.map((t) => `-- ${t.relname} | RLS ${yn(t.rls)} | ${yn(t.anon_select)} | ${yn(t.anon_write)} | ${yn(t.auth_select)} | ${yn(t.auth_write)}`).join('\n') + '\n' +
  '\n-- Fungsi schema private: nama(argumen) | security definer | anon boleh jalankan | authenticated boleh jalankan\n' +
  fnPrivPrivate.map((f) => `-- private.${f.proname}(${f.args}) | definer ${yn(f.secdef)} | anon ${yn(f.anon)} | authenticated ${yn(f.auth)}`).join('\n') + '\n');

// Audit ulang 12-12-2026: hasil ekspor dikirim ke branch di repo publik. Isi jadwal pg_cron atau badan fungsi bisa
// memuat kunci (misalnya Authorization: Bearer ... untuk memanggil fungsi server). Ekspor dihentikan sebelum dikirim
// bila ada pola kunci; nilai kunci tidak pernah dicetak.
{
  const { readdir, readFile } = await import('node:fs/promises');
  const pola = [/sb_secret_[A-Za-z0-9_-]{8,}/, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
  const temuan = [];
  for (const sub of ['migrations', 'schema']) {
    for (const f of await readdir(path.join(out, sub))) {
      const isi = await readFile(path.join(out, sub, f), 'utf8');
      if (pola.some((re) => re.test(isi))) temuan.push(`${sub}/${f}`);
    }
  }
  if (temuan.length) {
    console.error(`❌ Ekspor dihentikan: pola kunci rahasia ditemukan di ${temuan.join(', ')}. Hasil tidak boleh dikirim ke GitHub.`);
    process.exit(1);
  }
}

console.log(`✅ Skema: ${fns.length} fungsi public, ${fnsPrivate.length} fungsi private, ${trg.length} trigger, ${pol.length} policy, ${Object.keys(byTable).length} tabel, ${cron.length} cron.`);
