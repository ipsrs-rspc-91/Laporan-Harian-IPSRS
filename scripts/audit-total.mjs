#!/usr/bin/env node
/* Pemeriksa audit otomatis LHI (dijalankan GitHub sebelum setiap pemasangan; juga bisa dijalankan lokal).
 * Gagal (FAIL) menghentikan pemasangan; Peringatan (WARN) dilaporkan tanpa menghentikan.
 * Hasil: audit-output/audit-report.md dan .json. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const reportDir = path.join(root, 'audit-output');
fs.mkdirSync(reportDir, { recursive: true });

const failures = [], warnings = [], checks = [];
const add = (name, status, detail = '') => checks.push({name, status, detail});
const fail = (name, detail) => { add(name, 'FAIL', detail); failures.push({name, detail}); };
const warn = (name, detail) => { add(name, 'WARN', detail); warnings.push({name, detail}); };
const pass = (name, detail = '') => add(name, 'PASS', detail);

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
    if (['.git','node_modules','audit-output'].includes(e.name)) continue;
    const p = path.join(dir,e.name);
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}
const files = walk(root);
const rel = p => path.relative(root,p).replaceAll(path.sep,'/');
const jsFiles = files.filter(f => f.endsWith('.js') && !f.includes('/supabase/functions/'));
const htmlFiles = files.filter(f => f.endsWith('.html'));
const indexPath=path.join(root,'frontend','index.html');
// Sejak 06-12-2026 daftar halaman/script ada di core/manifest.js dan pemuatnya di core/loader.js.
const manifestPath=path.join(root,'frontend','core','manifest.js');
const loaderPath=path.join(root,'frontend','core','loader.js');
const readIf=(p)=>fs.existsSync(p)?fs.readFileSync(p,'utf8'):'';
const startupText=()=>readIf(indexPath)+'\n'+readIf(manifestPath)+'\n'+readIf(loaderPath);
const manifestSrcs=(text)=>[...String(text||'').matchAll(/src:\s*'([^']+)'/g)].map(m=>m[1]);
// Halaman (pages/Page_*.html) yang didaftarkan di manifest, awal maupun tertunda.
const manifestPages=(text)=>[...String(text||'').matchAll(/'(pages\/[^']+\.html[^']*)'/g)].map(m=>m[1]);
// Sumber aplikasi (dulu satu file app.js; sejak 06-12-2026 dipecah per modul).
// Gabungan seluruh script lokal di manifest sesuai urutan muat.
const appSource=()=>manifestSrcs(readIf(manifestPath)).filter(x=>!/^https?:/i.test(x))
  .map(x=>readIf(path.join(root,'frontend',x.split('?')[0]))).join('\n');

for (const f of jsFiles) {
  try { execFileSync('node', ['--check', f], {stdio:'pipe'}); }
  catch (e) { fail('JavaScript syntax: '+rel(f), String(e.stderr||e.stdout||e.message).trim()); }
}
if (!failures.some(x=>x.name.startsWith('JavaScript syntax:'))) pass('JavaScript syntax', jsFiles.length+' frontend JS files checked');

for (const f of htmlFiles) {
  const s=fs.readFileSync(f,'utf8');
  const refs=[...s.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/gi)].map(m=>m[1]);
  for (const ref of refs) {
    if (/^(https?:|data:|#)/i.test(ref)) continue;
    const clean=ref.split('?')[0].split('#')[0];
    const target=path.resolve(path.dirname(f),clean);
    if (!fs.existsSync(target)) fail('Referenced asset exists: '+rel(f), 'Missing '+ref);
  }
}
for (const ref of manifestSrcs(readIf(manifestPath))) {
  if (/^https?:/i.test(ref)) continue;
  const target=path.resolve(root,'frontend',ref.split('?')[0]);
  if (!fs.existsSync(target)) fail('Referenced asset exists: frontend/core/manifest.js', 'Missing '+ref);
}
if (!failures.some(x=>x.name.startsWith('Referenced asset exists:'))) pass('HTML asset references','All local script/style references resolve (index.html and core/manifest.js)');

// Audit ulang 12-12-2026: dulu file .ts (fungsi server), .mjs (skrip dan uji), .toml, dan .sh tidak ikut diperiksa.
const allText = files.filter(f=>/\.(js|mjs|cjs|ts|html|css|sql|json|yml|yaml|md|toml|sh)$/i.test(f));
const secretPatterns = [/SUPABASE_SERVICE_ROLE_KEY\s*[:=]/gi,/sb_secret_[A-Za-z0-9_-]+/g,/-----BEGIN (?:RSA|OPENSSH|EC|PRIVATE) KEY-----/g];
for (const f of allText) {
  const s=fs.readFileSync(f,'utf8');
  for (const re of secretPatterns) {
    if (re.test(s)) fail('Secret exposure scan', rel(f)+' matches '+re);
    re.lastIndex=0;
  }
}
if (!failures.some(x=>x.name==='Secret exposure scan')) pass('Secret exposure scan','No exposed service-role key/private-key patterns found in tracked text');

if (fs.existsSync(indexPath)) {
  const indexTextForCache = startupText();
  // Setiap file lokal di manifest wajib memakai penanda versi ?v=.
  const unversioned=manifestSrcs(readIf(manifestPath)).concat(manifestPages(readIf(manifestPath))).filter(x=>!/^https?:/i.test(x)&&!/\?v=/.test(x));
  if (unversioned.length) fail('Manifest cache-version','File tanpa penanda versi: '+unversioned.join(', '));
  else pass('Manifest cache-version','Semua script dan halaman lokal di core/manifest.js memakai penanda versi ?v=');
  const cssUnversioned=[...readIf(indexPath).matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi)].map(m=>m[1]).filter(x=>!/^https?:/i.test(x)&&!/\?v=/.test(x));
  if (cssUnversioned.length) fail('Stylesheet cache-version','CSS tanpa penanda versi di index.html: '+cssUnversioned.join(', '));
  else pass('Stylesheet cache-version','Semua CSS lokal di index.html memakai penanda versi ?v=');
}


const migrationDir=path.join(root,'supabase','migrations');
if (fs.existsSync(migrationDir)) {
  const names=fs.readdirSync(migrationDir).filter(x=>x.endsWith('.sql'));
  const stamps=names.map(x=>(x.match(/^(\d{14})_/)||[])[1]).filter(Boolean);
  const dup=stamps.filter((x,i)=>stamps.indexOf(x)!==i);
  if (dup.length) fail('Migration timestamp uniqueness',[...new Set(dup)].join(', '));
  else pass('Migration timestamp uniqueness',names.length+' migration files checked');
} else warn('Migration directory','supabase/migrations not present');

// Titik pembanding perubahan. Satu kali kirim ke GitHub bisa berisi beberapa commit: AUDIT_BASE_SHA
// (commit terakhir sebelum kiriman, dari GitHub) dipakai agar SEMUA commit dalam kiriman ikut diperiksa,
// bukan hanya commit terakhir. Tanpa itu (dijalankan lokal), dibandingkan dengan commit sebelumnya.
function resolveAuditBase(){
  if (process.env.GITHUB_EVENT_NAME==='pull_request')
    return execFileSync('git',['rev-parse','origin/'+process.env.GITHUB_BASE_REF],{encoding:'utf8'}).trim();
  const given=String(process.env.AUDIT_BASE_SHA||'').trim();
  if (/^[0-9a-f]{7,40}$/i.test(given) && !/^0+$/.test(given)){
    try { execFileSync('git',['merge-base','--is-ancestor',given,'HEAD']); return given; } catch {}
  }
  return execFileSync('git',['rev-parse','HEAD^'],{encoding:'utf8'}).trim();
}
let changed=[], auditBase='';
try {
  auditBase=resolveAuditBase();
  changed=execFileSync('git',['diff','--name-only',auditBase,'HEAD'],{encoding:'utf8'}).trim().split('\n').filter(Boolean);
} catch {}
const showAtBase=(file)=>{ try { return auditBase ? execFileSync('git',['show',auditBase+':'+file],{encoding:'utf8'}) : ''; } catch { return ''; } };
add('Changed-file impact scan','INFO',changed.length ? 'Dibanding '+auditBase.slice(0,12)+': '+changed.join(', ') : 'No previous commit available');

// Deferred-page navigation safety: every lazily mounted page must be guarded
// before goPage() touches its DOM node. This prevents blank-screen races while
// preserving lazy loading and parallel startup downloads.
const appPath=manifestPath;
if(fs.existsSync(indexPath) && fs.existsSync(appPath)){
  const indexText=startupText();
  const appText=appSource();
  const hasDeferredPages=indexText.includes("deferredMounts") &&
    indexText.includes("window.__ipsrsPageReady.laporan") &&
    indexText.includes("window.__ipsrsPageReady.dashboard");
  const hasNavigationGuard=appText.includes("ensureDeferredPageReady_") &&
    appText.includes("deferredNames=new Set(['dashboard','laporan','online'])") &&
    appText.includes("!document.getElementById('page-'+name)");
  if(hasDeferredPages && hasNavigationGuard) pass('Deferred navigation race gate','Lazy page mounting is guarded before DOM activation');
  else fail('Deferred navigation race gate','Deferred pages exist without a verified navigation readiness guard');

  // Regression guard: browsing a group in the Area Kerja modal must not commit
  // a form value. Only an actual item choice (or explicit Item Baru action)
  // may set AreaKerja; otherwise the empty placeholder can become falsely green.
  const areaPickerStart=appText.indexOf('function buildAreaKerjaPicker_(){');
  const areaPickerEnd=appText.indexOf('function closeAreaItemPicker_(){',areaPickerStart);
  const areaPickerSource=areaPickerStart>=0 && areaPickerEnd>areaPickerStart
    ? appText.slice(areaPickerStart,areaPickerEnd) : '';
  const noBrowseCommit=!/sel\.value\s*=\s*directArea/.test(areaPickerSource);
  const hasTemporaryBrowseState=areaPickerSource.includes('browsingArea = directArea') &&
    areaPickerSource.includes('browsingArea = area');
  const itemChoiceCommits=areaPickerSource.includes('sel.value=area;') &&
    areaPickerSource.includes('sel.dispatchEvent(new Event(\'change\',{bubbles:true}));');
  if(noBrowseCommit && hasTemporaryBrowseState && itemChoiceCommits){
    pass('Area picker browse-vs-select regression','Browsing group headings keeps AreaKerja empty; choosing an item commits the selection');
  }else{
    fail('Area picker browse-vs-select regression','Area picker can commit AreaKerja while browsing, or no longer commits on actual item selection');
  }

  const fieldUiPath=path.join(root,'frontend','modules','laporan-input','required-fields-ui.js');
  if(fs.existsSync(fieldUiPath) && fs.readFileSync(fieldUiPath,'utf8').includes('window.__ipsrsSyncFieldColors = refresh;')){
    pass('Modal close field-color refresh','Custom modal close paths can explicitly refresh field color state');
  }else{
    fail('Modal close field-color refresh','Required field color refresh hook is missing');
  }
}else{
  fail('Deferred navigation race gate','frontend/index.html or frontend/core/manifest.js is missing');
}

// LHI global-reset login restoration: the lock screen replaces loginScreen.innerHTML.
// A valid reset must restore the original login form before exposing KA-only login.
if (fs.existsSync(appPath)) {
  // Layar Form Blok dipindah ke modul lhi-disiplin (06-12-2026); periksa gabungan sumbernya.
  const source = appSource();
  const renderStart = source.indexOf('function renderLhiGlobalBlockScreen_(');
  const captureAt = source.indexOf('captureLhiLoginMarkup_(screen);', renderStart);
  const blockMarkupAt = source.indexOf('screen.innerHTML=`', renderStart);
  const resetVerifyAt = source.indexOf("functions/v1/lhi-reset-verify", renderStart);
  const restoreAt = source.indexOf('restoreLhiLoginMarkup_(screen)', resetVerifyAt);
  const loginAt = source.indexOf("showLoginScreen('Kode reset diterima.", resetVerifyAt);
  const hasCaptureHelper = source.includes('function captureLhiLoginMarkup_(screen)');
  const hasRestoreHelper = source.includes('function restoreLhiLoginMarkup_(screen)');
  const ordered = renderStart >= 0 && captureAt > renderStart && blockMarkupAt > captureAt &&
    resetVerifyAt > blockMarkupAt && restoreAt > resetVerifyAt && loginAt > restoreAt;
  if (hasCaptureHelper && hasRestoreHelper && ordered &&
      source.includes("IPSRS_LHI_RESET_AUTH_MODE','KA_ONLY'")) {
    pass('LHI reset restores KA login form','Original login markup is captured before block overlay and restored after valid reset; KA-only guard remains enabled');
  } else {
    fail('LHI reset restores KA login form','Reset must restore the captured login form before showing the KA IPSRS login screen');
  }
}

function parseLockedProtectedFiles(lockText){
  const lines=lockText.split(/\r?\n/);
  let currentId='', currentStatus='', protectedMode=false;
  const lockedFiles=[];
  for(const line of lines){
    const id=line.match(/^  - id:\s*([^#]+)$/);
    if(id){ currentId=id[1].trim().replaceAll('"',''); currentStatus=''; protectedMode=false; continue; }
    const st=line.match(/^    status:\s*([^#]+)$/);
    if(st){ currentStatus=st[1].trim().replaceAll('"',''); protectedMode=false; continue; }
    if(/^    protected_files:\s*$/.test(line)){ protectedMode=true; continue; }
    if(protectedMode){
      const fm=line.match(/^      -\s*"([^"]+)"$/);
      if(fm && currentStatus==='LOCKED') lockedFiles.push({file:fm[1],module:currentId});
      if(!/^      -/.test(line) && line.trim() && !/^\s/.test(line)) protectedMode=false;
    }
  }
  return lockedFiles;
}

function lockGateSelfTest(){
  const fixture=[
    'modules:',
    '  - id: DASH',
    '    status: LOCKED',
    '    protected_files:',
    '      - "frontend/pages/Page_Dashboard.html"',
    '  - id: KAT',
    '    status: STABLE_CANDIDATE',
    '    protected_files:',
    '      - "frontend/app.js"'
  ].join('\n');
  const parsed=parseLockedProtectedFiles(fixture);
  const dash=parsed.some(x=>x.module==='DASH' && x.file==='frontend/pages/Page_Dashboard.html');
  const kat=parsed.some(x=>x.module==='KAT');
  if(!dash || kat) throw new Error('LOCK gate self-test failed: protected LOCKED file parsing is incorrect');
  const touched=parsed.filter(x=>x.file==='frontend/pages/Page_Dashboard.html');
  if(touched.length!==1) throw new Error('LOCK gate self-test failed: unauthorized dummy change was not detected');
  const unauthorizedWithoutUnlock=touched.filter(x=>![''].includes(x.module));
  if(unauthorizedWithoutUnlock.length!==1) throw new Error('LOCK gate self-test failed: missing unlock did not block DASH');
  const overrides=['DASH'];
  const unauthorizedWithUnlock=touched.filter(x=>!overrides.includes(x.module));
  if(unauthorizedWithUnlock.length!==0) throw new Error('LOCK gate self-test failed: explicit [UNLOCK DASH] did not authorize DASH');
  return true;
}
try{ lockGateSelfTest(); pass('LOCK gate self-test','Synthetic DASH LOCKED file change is detected; STABLE_CANDIDATE files are excluded'); }
catch(e){ fail('LOCK gate self-test',e.message); }

// LOCK REGISTER GATE — protected source files cannot change without explicit unlock token.
const lockRegisterPath=path.join(root,'LOCK_REGISTER.yaml');
if(fs.existsSync(lockRegisterPath) && changed.length){
  const lockText=fs.readFileSync(lockRegisterPath,'utf8');
  const lockedFiles=parseLockedProtectedFiles(lockText);
  const touched=lockedFiles.filter(x=>changed.includes(x.file));
  let commitMessage='';
  // Audit ulang 12-12-2026: satu kiriman bisa berisi beberapa commit; izin [UNLOCK ...] dibaca dari semua commit
  // dalam kiriman yang diperiksa (auditBase..HEAD), sama dengan daftar file berubah di atas.
  try{ commitMessage=execFileSync('git',['log','--pretty=%B',(auditBase?auditBase+'..':'')+'HEAD'].concat(auditBase?[]:['-1']),{encoding:'utf8'}).trim(); }catch{}
  const overrides=(commitMessage.match(/\[UNLOCK\s+([A-Z0-9_-]+)\]/gi)||[]).map(x=>x.replace(/^\[UNLOCK\s+/i,'').replace(/\]$/,'').toUpperCase());
  const unauthorized=touched.filter(x=>!overrides.includes(x.module.toUpperCase()));
  if(unauthorized.length){
    fail('LOCK register gate',unauthorized.map(x=>x.file+' protected by '+x.module).join('\n')+'\nExplicit commit authorization required: [UNLOCK MODULE_ID]');
  }else if(touched.length){
    warn('LOCK register gate','Protected file change explicitly authorized: '+touched.map(x=>x.file).join(', '));
  }else{
    pass('LOCK register gate','No LOCKED protected files changed');
  }
}else if(fs.existsSync(lockRegisterPath)){
  pass('LOCK register gate','No changed files detected');
}else{
  fail('LOCK register gate','LOCK_REGISTER.yaml is missing');
}

// Dua salinan penyimpanan kode Reset wajib sama persis (temuan R13, cek ulang 10-12-2026): fungsi server
// tidak boleh memakai file dari folder fungsi lain, jadi file ini disalin ke lhi-reset-verify dan ipsrs-api.
{
  const a1=path.join(root,'supabase','functions','lhi-reset-verify','kode-reset.ts'), a2=path.join(root,'supabase','functions','ipsrs-api','lib','kode-reset.ts');
  if(!fs.existsSync(a1)||!fs.existsSync(a2))fail('Reset code storage copies','Salinan kode-reset.ts tidak lengkap');
  else if(fs.readFileSync(a1,'utf8')!==fs.readFileSync(a2,'utf8'))fail('Reset code storage copies','lhi-reset-verify/kode-reset.ts dan ipsrs-api/lib/kode-reset.ts berbeda');
  else pass('Reset code storage copies','Dua salinan kode-reset.ts sama persis');
}

// Pustaka dari CDN wajib berisi sidik jari SRI (temuan R20, cek ulang 10-12-2026): file yang diubah di CDN ditolak browser.
{
  const files=['frontend/core/manifest.js','frontend/modules/laporan/export-laporan-excel.js','frontend/index.html'];
  const bad=[];
  for(const f of files){
    const full=path.join(root,f); if(!fs.existsSync(full))continue;
    const text=fs.readFileSync(full,'utf8');
    for(const m of text.matchAll(/https:\/\/[^'"`\s]+\.js/g)){
      const around=text.slice(m.index, m.index+400);
      if(!/integrity\s*[:=]\s*['"]sha384-|_SRI\s*=|integrity="sha384-/.test(around)&&!/const\s+\w+_URL\s*=/.test(text.slice(Math.max(0,m.index-40),m.index)))bad.push(f+': '+m[0]);
      if(/const\s+(\w+)_URL\s*=/.test(text.slice(Math.max(0,m.index-40),m.index))){const name=text.slice(Math.max(0,m.index-40),m.index).match(/const\s+(\w+)_URL\s*=/)[1];if(!new RegExp('const\\s+'+name+"_SRI\\s*=\\s*'sha384-").test(text))bad.push(f+': '+m[0]);}
    }
  }
  if(bad.length)fail('CDN script integrity gate','Pustaka CDN tanpa sidik jari SRI:\n'+bad.join('\n'));
  else pass('CDN script integrity gate','Semua pustaka CDN memakai sidik jari SRI');
}

// Pembatas asal halaman fungsi LHI (Tahap 26, R137): setiap fungsi yang membaca LHI_ALLOWED_ORIGINS wajib
// punya bawaan alamat aplikasi resmi, supaya secret yang kosong tidak membuka fungsi untuk semua asal.
{
  const fnRoot=path.join(root,'supabase','functions');
  const bad=[];
  for(const dir of fs.existsSync(fnRoot)?fs.readdirSync(fnRoot):[]){
    const file=path.join(fnRoot,dir,'index.ts');
    if(!fs.existsSync(file))continue;
    const text=fs.readFileSync(file,'utf8');
    if(text.includes('LHI_ALLOWED_ORIGINS')&&!/Deno\.env\.get\("LHI_ALLOWED_ORIGINS"\)\s*\|\|\s*ASAL_APLIKASI_RESMI/.test(text))bad.push(dir);
  }
  if(bad.length)fail('LHI origin allow-list gate','Fungsi tanpa bawaan asal aplikasi resmi: '+bad.join(', '));
  else pass('LHI origin allow-list gate','Semua fungsi LHI menolak asal asing walau secret kosong');
}

// Register uji dan kunci (Tahap 21, 09-12-2026): REGRESSION_MATRIX.yaml dan LOCK_REGISTER.yaml dulu tertinggal
// (35 dari 54 uji tidak terdaftar, 3 file kunci sudah dihapus, 45 nama uji di kunci tidak ada). Sekarang wajib cocok.
{
  const matrixPath=path.join(root,'REGRESSION_MATRIX.yaml'), specPath=path.join(root,'tests','e2e','app-smoke.spec.mjs');
  if(!fs.existsSync(matrixPath)||!fs.existsSync(specPath)||!fs.existsSync(lockRegisterPath)){
    fail('Test and lock register gate','REGRESSION_MATRIX.yaml, LOCK_REGISTER.yaml, atau tests/e2e/app-smoke.spec.mjs tidak ada');
  }else{
    const unq=v=>v.trim().replace(/^"(.*)"$/,'$1').replace(/\\"/g,'"').replace(/\\\\/g,'\\');
    const matrixText=fs.readFileSync(matrixPath,'utf8');
    const ids=[...matrixText.matchAll(/^\s*- id:\s*(.+)$/gm)].map(m=>unq(m[1]));
    const specs=[...matrixText.matchAll(/^\s*spec:\s*(.+)$/gm)].map(m=>unq(m[1]));
    const titles=[...fs.readFileSync(specPath,'utf8').matchAll(/^\s*test\((['`])(.+?)\1/gm)].map(m=>m[2]);
    const lockText=fs.readFileSync(lockRegisterPath,'utf8');
    const lockTests=[...lockText.matchAll(/regression_tests:\n((?:      - .+\n)+)/g)].flatMap(m=>[...m[1].matchAll(/- (.+)/g)].map(x=>unq(x[1])));
    const lockFiles=[...lockText.matchAll(/protected_files:\n((?:      - .+\n)+)/g)].flatMap(m=>[...m[1].matchAll(/- (.+)/g)].map(x=>unq(x[1])));
    const problems=[
      ...titles.filter(t=>!specs.includes(t)).map(t=>'uji tidak terdaftar di REGRESSION_MATRIX.yaml: '+t),
      ...specs.filter(t=>!titles.includes(t)).map(t=>'spec di REGRESSION_MATRIX.yaml tidak ada di file uji: '+t),
      ...ids.filter((v,i,a)=>a.indexOf(v)!==i).map(v=>'id ganda di REGRESSION_MATRIX.yaml: '+v),
      ...[...new Set(lockTests)].filter(t=>!ids.includes(t)).map(t=>'regression_tests di LOCK_REGISTER.yaml tidak ada di REGRESSION_MATRIX.yaml: '+t),
      ...[...new Set(lockFiles)].filter(f=>!fs.existsSync(path.join(root,f))).map(f=>'protected_files di LOCK_REGISTER.yaml tidak ada: '+f)
    ];
    // Audit ulang 12-12-2026: setiap uji di REGRESSION_MATRIX.yaml wajib dirujuk regression_tests modul LOCK_REGISTER
    // yang namanya sama dengan kelompoknya (dulu 17 uji tidak dirujuk modul mana pun dan 6 salah kelompok).
    {
      const ujiModul=new Map();
      for(const m of lockText.matchAll(/^  - id: ([A-Z_]+)\s*\n([\s\S]*?)(?=^  - id: |(?![\s\S]))/gm)){
        const t=m[2].match(/    regression_tests:\n((?:      - .+\n)+)/);
        ujiModul.set(m[1],new Set(t?[...t[1].matchAll(/- (.+)/g)].map(x=>unq(x[1])):[]));
      }
      let kelompok='';
      for(const baris of matrixText.split('\n')){
        const g=baris.match(/^  ([A-Z_]+):\s*$/); if(g){ kelompok=g[1]; continue; }
        const i=baris.match(/^\s*- id:\s*(.+)$/); if(!i||!kelompok) continue;
        const id=unq(i[1]);
        if(!(ujiModul.get(kelompok)||new Set()).has(id)) problems.push('uji '+id+' (kelompok '+kelompok+') tidak dirujuk regression_tests modul '+kelompok+' di LOCK_REGISTER.yaml');
      }
    }
    if(problems.length) fail('Test and lock register gate',problems.join('\n'));
    else pass('Test and lock register gate',titles.length+' uji terdaftar; '+new Set(lockTests).size+' rujukan uji dan '+new Set(lockFiles).size+' file kunci valid');
  }
}

// Pemotongan data: server Supabase membatasi 1.000 baris per pengambilan. Pengambilan dari tabel besar
// wajib memakai fetchAllPages, atau dipersempit (satu baris, satu petugas, id tertentu), atau diberi tanda
// "halaman-tunggal-aman" beserta alasannya pada baris yang sama atau tepat di atasnya.
{
  const base=path.join(root,'supabase','functions');
  const BIG=['reports','audit_log','report_history','master_data','lhi_discipline_notifications','lhi_discipline_obligations','lhi_block_history','lhi_obligation_events'];
  const SAFE=/\.maybeSingle\(\)|\.single\(\)|\.eq\("(report_id|id|history_id|notification_id|incident_id)"|\.in\("report_id"|\.eq\("staff_id",\s*d\.staffId\)|\.eq\("parent_id"|\.ilike\("name"|\.limit\((?:[1-9]\d{0,2})\)|head:\s*true|\.insert\(|\.update\(|\.upsert\(|\.delete\(/;
  const offenders=[];
  const walk=d=>{ if(!fs.existsSync(d)) return; for(const n of fs.readdirSync(d)){ const p2=path.join(d,n); if(fs.statSync(p2).isDirectory()) walk(p2); else if(n.endsWith('.ts')){
    const src=fs.readFileSync(p2,'utf8'); const lines=src.split('\n');
    const re=new RegExp('\\.from\\(["\'](' + BIG.join('|') + ')["\']\\)','g'); let m;
    while((m=re.exec(src))){
      const start=m.index, before=src.slice(Math.max(0,start-60),start), end=src.indexOf(';',start), stmt=src.slice(start,end>0?end:start+400);
      const ln=src.slice(0,start).split('\n').length;
      const marked=/halaman-tunggal-aman/.test(lines[ln-1]||'')||/halaman-tunggal-aman/.test(lines[ln-2]||'');
      if(/fetchAllPages\(/.test(before)||SAFE.test(stmt)||marked) continue;
      offenders.push(rel(p2)+':'+ln+' ('+m[1]+')');
    }}}};
  walk(base);
  if(offenders.length) fail('Data truncation gate','Pengambilan tabel besar tanpa fetchAllPages (batas 1.000 baris): '+offenders.join(', '));
  else pass('Data truncation gate','Semua pengambilan tabel besar dibaca bertahap atau dipersempit');
}

// Kode ipsrs-api dipecah per modul (index.ts, lib/, actions/); kontrak dibaca dari gabungan semua filenya.
function apiSource(){
  const base=path.join(root,'supabase','functions','ipsrs-api');
  const out=[];
  const walk=d=>{ for(const n of fs.readdirSync(d).sort()){ const p2=path.join(d,n); if(fs.statSync(p2).isDirectory()) walk(p2); else if(n.endsWith('.ts')) out.push(fs.readFileSync(p2,'utf8')); } };
  if(fs.existsSync(base)) walk(base);
  return out.join('\n');
}

// Shared Input regression contract — protects existing Pelapor/No LK while SPMU changes.
const inputContractPath=path.join(root,'frontend','pages','Page_Input.html');
const inputAppPath=manifestPath;
const inputRequiredPath=path.join(root,'frontend','modules','laporan-input','required-fields-ui.js');
const inputApiPath=path.join(root,'supabase','functions','ipsrs-api','index.ts');
if(fs.existsSync(inputContractPath) && fs.existsSync(inputAppPath) && fs.existsSync(inputRequiredPath) && fs.existsSync(inputApiPath)){
  // Gaya Form Input dipindah dari Page_Input.html ke modules/laporan-input/laporan-input.css (08-12-2026);
  // kontrak tampilan memeriksa keduanya.
  const inputCssPath=path.join(root,'frontend','modules','laporan-input','laporan-input.css');
  const page=fs.readFileSync(inputContractPath,'utf8')+'\n'+(fs.existsSync(inputCssPath)?fs.readFileSync(inputCssPath,'utf8'):'');
  const app=appSource();
  const req=fs.readFileSync(inputRequiredPath,'utf8');
  const api=apiSource();

  const protectedPelapor = [
    'id="Pelapor"','id="NoLK"','id="pelaporLkFields"',
    'id="pelaporLkToggle"','id="pelaporLkToggleIcon"',
    'function setPelaporLkSection(','function togglePelaporLkSection(',
    'function updatePelaporLkStatus_('
  ];
  const missingPelapor=protectedPelapor.filter(x=>!(page.includes(x)||app.includes(x)));
  if(missingPelapor.length) fail('Protected Pelapor/No LK contract', 'Missing: '+missingPelapor.join(', '));
  else pass('Protected Pelapor/No LK contract','Pelapor/No LK markup and control functions are present');

  const spmuFields=['SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah'];
  const missingSpmu=spmuFields.filter(x=>!page.includes('id="'+x+'"') || !req.includes(x) || !api.includes(x));
  if(missingSpmu.length) fail('SPMU field contract','Missing or unmapped: '+missingSpmu.join(', '));
  else pass('SPMU field contract','All 5 SPMU data fields are present and mapped frontend -> required-fields -> API');

  const unitPairs=[
    ['BARU','UNIT BARU'],['KANIBAL','UNIT KANIBAL'],
    ['DARI UNIT / RUANGAN LAIN','UNIT DARI UNIT / RUANGAN LAIN'],['LAINNYA','UNIT LAINNYA']
  ];
  const sparePairs=[
    ['BARU','SPARE PART / MATERIAL BARU'],['KANIBAL','SPARE PART / MATERIAL KANIBAL'],
    ['DARI UNIT / RUANGAN LAIN','SPARE PART / MATERIAL DARI UNIT / RUANGAN LAIN'],
    ['LAINNYA','SPARE PART / MATERIAL LAINNYA']
  ];
  // Sejak 08-12-2026 pilihan SUMBER dibuat dari satu daftar (SUMBER_SPMU_) di form-input-ui.js.
  // Pasangan nilai dan label dihitung ulang dari daftar itu persis seperti kode membuatnya.
  const generatedPairs=new Set();
  const listMatch=app.match(/const SUMBER_SPMU_ = \[([^\]]*)\];/);
  const labelRule=/new Option\(\(isUnit \? 'UNIT ' : 'SPARE PART \/ MATERIAL '\) \+ value, value\)/.test(app);
  if(listMatch && labelRule){
    const values=[...listMatch[1].matchAll(/'([^']*)'/g)].map(m=>m[1]);
    for(const value of values){
      generatedPairs.add(value+'|UNIT '+value);
      generatedPairs.add(value+'|SPARE PART / MATERIAL '+value);
    }
  }
  const checkPairs=(pairs)=>{
    const missing=[];
    for(const [value,label] of pairs){
      const exact='<option value="'+value+'">'+label+'</option>';
      if(!page.includes(exact) && !app.includes(exact) && !generatedPairs.has(value+'|'+label)) missing.push(value+' -> '+label);
    }
    return missing;
  };
  const missingChoices=[...checkPairs(unitPairs),...checkPairs(sparePairs)];
  if(missingChoices.length) fail('SPMU choice contract','Missing/incorrect label-value pairs: '+missingChoices.join(', '));

  // SPMU empty-state regression: no helper placeholders are allowed inside the two selectors.
  if(page.includes('Pilih UNIT</span>') || page.includes('Pilih SPARE PART / MATERIAL</span>')){
    fail('SPMU empty selector contract','Obsolete "Pilih UNIT"/"Pilih SPARE PART / MATERIAL" helper text is present in the choice buttons');
  }else if(!/id="spmuUnitSummary"[^>]*aria-hidden="true"[^>]*><\/span>/.test(page) || !/id="spmuSpareSummary"[^>]*aria-hidden="true"[^>]*><\/span>/.test(page)){
    fail('SPMU empty selector contract','SPMU summary placeholders are not empty/hidden in the base markup');
  }else{
    pass('SPMU empty selector contract','Empty UNIT/SPARE selectors contain no placeholder helper text');
  }

  // SPMU filled-state contract: selected content must not repeat UNIT/SPARE labels.
  if(/title\.textContent=hasValue \? '' : titleText/.test(appSource()) &&
     !/UNIT: '\+unit\.name|SPARE PART \/ MATERIAL: '\+spare\.name/.test(appSource())){
    pass('SPMU selected data-only contract','Filled SPMU content omits UNIT/SPARE labels');
  }else{
    fail('SPMU selected data-only contract','Filled SPMU content still contains UNIT/SPARE labels');
  }

  // SPMU compact-size regression: enforce the final cascade rule explicitly.
  // Diperiksa pada aturan kotak SPMU itu sendiri, bukan pada teks komentar.
  const spmuSizeRule=(page.match(/#page-input \.spmu-choice-group \.spmu-choice\{([^}]*)\}/)||[])[1]||'';
  if(!/min-height:38px !important;/.test(spmuSizeRule) ||
     !/(^|[^-])height:38px !important;/.test(spmuSizeRule)){
    fail('SPMU compact-size contract','Final SPMU CSS does not enforce the required 38px compact control height');
  }else{
    pass('SPMU compact-size contract','Final SPMU CSS enforces 38px controls across categories');
  }

  const dualSideUiContract = [
    'SPMU_STATE = {',
    'function captureSpmuModalState_(',
    'function getSpmuPayload_(',
    'function resetSpmuState_(',
    "renderSide('spmuUnitChoice','UNIT',unit,unitHas)",
    "renderSide('spmuSpareChoice','SPARE PART / MATERIAL',spare,spareHas)",
    'UnitStatus','UnitName','UnitType','UnitJumlah',
    'SparePartMaterialStatus','SparePartMaterial','SparePartMaterialType','SparePartMaterialJumlah'
  ];
  const dualMissing = dualSideUiContract.filter(x => !app.includes(x) && !api.includes(x));
  if(dualMissing.length) fail('SPMU dual-side independent state', 'Missing: '+dualMissing.join(', '));
  else pass('SPMU dual-side independent state','UNIT and SPARE PART / MATERIAL have independent state and payload fields; an empty side keeps its selectable button.');

  if(page.includes('previousKind !== normalized') && page.includes("['SparePartUnitStatus','SparePartUnit','Type','Jumlah'].forEach")){
    fail('SPMU no cross-side data deletion','Old behavior still clears the other side when switching UNIT/SPARE PART.');
  }else{
    pass('SPMU no cross-side data deletion','Switching between sides does not delete the previously saved side.');
  }

  const dualApiFields=[
    'unit_status','unit_name','unit_type','unit_jumlah',
    'spare_part_material_status','spare_part_material','spare_part_material_type','spare_part_material_jumlah'
  ];
  const dualApiMissing=dualApiFields.filter(x=>!api.includes(x));
  if(dualApiMissing.length) fail('SPMU dual-side API mapping','Missing: '+dualApiMissing.join(', '));
  else pass('SPMU dual-side API mapping','Eight independent database fields are mapped in API.');

  if(!missingChoices.length) pass('SPMU choice contract','UNIT and SPARE PART / MATERIAL each retain the exact four approved label-value pairs');

  const backendStatusValues=[
    'BARU','KANIBAL','DARI UNIT / RUANGAN LAIN','LAINNYA'
  ];
  const statusGate=backendStatusValues.every(x=>api.includes('"'+x+'"'))
    // Daftar nilai saja tidak cukup: pemeriksanya wajib benar-benar dipanggil saat laporan divalidasi (temuan cek ulang 10-12-2026).
    && /statusSpmuSah\(p\[k\]\)/.test(api);
  const legacyForbidden=api.includes('"STOK IPSRS"');
  if(!statusGate) fail('SPMU backend status contract','Backend does not preserve the four approved status/source values');
  else if(legacyForbidden) fail('SPMU backend status contract','Forbidden legacy status/source STOK IPSRS is still accepted by backend');
  else pass('SPMU backend status contract','Backend accepts exactly the four approved status/source values: BARU, KANIBAL, DARI UNIT / RUANGAN LAIN, LAINNYA');

  const sameBoxContract = [
    'id="spmuUnitChoice"','id="spmuSpareChoice"',
    'id="spmuUnitTitle"','id="spmuUnitSummary"',
    'id="spmuSpareTitle"','id="spmuSpareSummary"',
    'id="spmuChoiceWrap"','id="spmuActionMenuWrap"','id="spmuActionMenuTrigger"','id="spmuActionMenu"',
    'function updateSparePartToggleStatus(){',
    'function toggleSpmuActionMenu(',
    'function chooseSpmuAction(',
    'el.removeAttribute(\'role\')',
    'el.onclick=null',
    'el.onkeydown=null'
  ];
  const missingSameBox = sameBoxContract.filter(x=>!page.includes(x) && !app.includes(x));
  if(missingSameBox.length) fail('SPMU same-box UI contract','Missing: '+missingSameBox.join(', '));
  else if(page.includes('id="spmuSelectedDetail"') || app.includes('function openSelectedSparePartUnitModal_(')) fail('SPMU same-box UI contract','Separate SPMU detail card/helper is still present; selected data must remain inside the same left/right field box');
  else if(!/title\.textContent=hasValue \? '' : titleText/.test(app) || !/summary\.textContent=hasValue/.test(app) || !/side\.name\+' • '\+side\.status\+' • '\+side\.type\+' • Jumlah: '\+side\.qty/.test(app)) fail('SPMU same-box UI contract','Selected UNIT/SPARE data is not rendered as data-only content inside the choice boxes');
  else if(!/spmu-choice-group\.has-value/.test(page) || !/has-value.*is-empty-option/.test(page)) fail('SPMU full-field UI contract','Filled SPMU state does not collapse to one full-width field and hide the empty selector');
  else if(!/summary\.textContent=hasValue/.test(app) || !/title\.textContent=hasValue \? '' : titleText/.test(app)) fail('SPMU dual-filled UI contract','Filled UNIT/SPARE PART data is not rendered as data-only content');
  else if(!/if\(hasValue\)\{[\s\S]*?removeAttribute\('role'\)[\s\S]*?onclick=null[\s\S]*?onkeydown=null/.test(app)) fail('SPMU filled-field UI contract','Filled SPMU field still behaves as a button');
  else if(!/spmuActionMenuWrap.*hidden/.test(page) || !/spmuActionMenu.*role="menu"/.test(page)) fail('SPMU action dropdown contract','Filled SPMU state does not expose the required right-side dropdown menu');
  else if(!/data-spmu-action="SPARE PART \/ MATERIAL"/.test(page) || !/data-spmu-action="UNIT"/.test(page)) fail('SPMU action dropdown contract','Right-side dropdown does not contain exactly SPARE PART / MATERIAL and UNIT actions');
  else if(!/closest\('#spmuActionMenuTrigger'\)/.test(app) || !/closest\('#spmuActionMenu \[data-spmu-action\]'\)/.test(app)) fail('SPMU action dropdown contract','Dropdown click handling is not delegated robustly');
  else pass('SPMU same-box UI contract','EMPTY state shows two selectors; once any data is saved, one full-width data field remains with an elegant clickable right-side dropdown for SPARE PART / MATERIAL or UNIT');

  const inlineHandlers=[...page.matchAll(/onclick=["']([^"']+)["']/gi)]
    .map(m=>m[1].split(/\s*[;(]/)[0])
    .filter(x=>x && x!=='if' && /^[A-Za-z_$][\w$]*$/.test(x));
  const fnNames=new Set([...app.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]));
  const missingHandlers=[...new Set(inlineHandlers.filter(x=>!fnNames.has(x)))];
  if(missingHandlers.length) fail('Page_Input handler contract','Inline handlers without matching function in the loaded scripts: '+missingHandlers.join(', '));
  else pass('Page_Input handler contract','All simple inline handlers have matching functions in the loaded scripts');
}else{
  fail('Input regression contract','Required Page_Input/manifest/required-fields/API files are missing');
}

// Gerbang versi: setiap file tampilan yang berubah (script, CSS, halaman) wajib dirujuk dengan penanda versi
// ?v= yang ikut berubah, agar browser pengguna tidak memakai salinan lama. Script dan halaman dirujuk dari
// core/manifest.js; CSS dan manifest.js sendiri dari index.html.
const changedFront=changed.filter(x=>x.startsWith('frontend/') && /\.(js|css|html)$/.test(x) && x!=='frontend/index.html');
if (changedFront.length) {
  const stale=[], unreferenced=[];
  const refFiles=[indexPath,manifestPath].filter(p=>fs.existsSync(p));
  const refsOf=(text)=>[...text.matchAll(/(?:src|href)=["']([^"']+)["']/gi)].map(m=>m[1]).concat(manifestSrcs(text),manifestPages(text));
  for (const cf of changedFront) {
    const inner=cf.replace(/^frontend\//,'');
    let found=false;
    for (const hf of refFiles) {
      const hit=refsOf(fs.readFileSync(hf,'utf8')).find(x=>x.split('?')[0]===inner);
      if (!hit) continue;
      found=true;
      if (!/\?v(ersion)?=/.test(hit)) { stale.push(cf+' dirujuk '+rel(hf)+' tanpa penanda versi'); continue; }
      const baseHit=refsOf(showAtBase(rel(hf))).find(x=>x.split('?')[0]===inner);
      if (baseHit && baseHit===hit) stale.push(cf+' berubah tetapi '+rel(hf)+' tetap memakai versi yang sama: '+hit);
    }
    if (!found && fs.existsSync(path.join(root,cf)) && !/\/(sw|loader|manifest)\.js$|^frontend\/(tests|vendor)\//.test(cf)) unreferenced.push(cf);
  }
  if (stale.length) fail('Cache/version impact gate',stale.join('\n'));
  else pass('Cache/version impact gate','Script, CSS, dan halaman yang berubah dirujuk dengan penanda versi yang ikut berubah ('+changedFront.length+' file)');
  if (unreferenced.length) warn('Cache/version impact gate (tidak dirujuk)','File tampilan berubah tetapi tidak dirujuk index.html atau manifest: '+unreferenced.join(', '));
} else pass('Cache/version impact gate','No changed frontend script, CSS, or page detected');

// Modularitas: modul tidak boleh menimpa fungsi milik modul lain.
// Jalur resmi: IPSRS.hooks.extend / IPSRS.hooks.on (frontend/core/hooks.js).
{
  const declaredIn=new Map();
  for (const f of jsFiles.filter(x=>x.includes(path.sep+'frontend'+path.sep))) {
    for (const m of fs.readFileSync(f,'utf8').matchAll(/(?:^|\n)\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
      if(!declaredIn.has(m[1])) declaredIn.set(m[1],new Set()); declaredIn.get(m[1]).add(f);
    }
  }
  const captureRe=/const\s+original\w*\s*=\s*window\./;
  const dynamicRe=/window\[[^\]]+\]\s*=(?!=)/;
  const offenders=[], notPrivate=[];
  for (const f of jsFiles.filter(x=>x.includes(path.sep+'modules'+path.sep))) {
    const s2=fs.readFileSync(f,'utf8');
    const why=[];
    if (captureRe.test(s2)) why.push('menyimpan fungsi asli window');
    if (dynamicRe.test(s2)) why.push('menimpa window[...]');
    for (const m of s2.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) {
      const owners=declaredIn.get(m[1]);
      if (owners && !owners.has(f)) why.push('menimpa '+m[1]);
    }
    if (why.length) offenders.push(rel(f)+' ('+[...new Set(why)].join(', ')+')');
    if (!/\(\s*function\s*\(|\(\s*\(\s*\)\s*=>/.test(s2)) notPrivate.push(rel(f));
  }
  if (offenders.length) fail('Module isolation gate','Modul menimpa fungsi modul lain; gunakan IPSRS.hooks.extend/on: '+offenders.join(', '));
  else pass('Module isolation gate','Tidak ada modul yang menimpa fungsi modul lain');
  if (notPrivate.length) fail('Module privacy gate','Script modul wajib dibungkus agar fungsinya pribadi: '+notPrivate.join(', '));
  else pass('Module privacy gate','Semua script modul dibungkus; hanya fungsi yang dipakai bersama yang dibuka lewat window');
}

// Nama global ganda: hanya nama yang benar-benar global yang bisa bentrok, yaitu fungsi di file yang tidak
// dibungkus (inti) dan nama yang dibuka lewat window. Fungsi pribadi di dalam modul yang dibungkus boleh bernama sama.
const functionNames=new Map();
const note=(n,f)=>{ if(!functionNames.has(n)) functionNames.set(n,new Set()); functionNames.get(n).add(rel(f)); };
for (const f of jsFiles.filter(x=>x.includes(path.sep+'frontend'+path.sep))) {
  const s=fs.readFileSync(f,'utf8');
  const wrapped=/^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*|let [^\n]*\n|const [^\n]*\n|\s)*\(\s*(?:function\s*\(|\(\s*\)\s*=>)/.test(s);
  if (!wrapped) for (const m of s.matchAll(/(?:^|\n)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)) note(m[1],f);
  // Hanya fungsi yang dibuka lewat window (bukan penanda keadaan yang sengaja dipakai bersama).
  for (const m of s.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=\s*(async\s+function\b|function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>|([A-Za-z_$][\w$]*)\s*;)/g)) {
    if (m[3] && !new RegExp('function\\s+'+m[3].replace(/\$/g,'\\$')+'\\s*\\(').test(s)) continue;
    note(m[1],f);
  }
}
const dup=[...functionNames.entries()].filter(([,v])=>v.size>1);
if (dup.length) warn('Duplicate global function names',dup.map(([n,v])=>n+': '+[...v].join(', ')).join('\n'));
else pass('Duplicate global function names','Tidak ada nama global ganda (fungsi inti atau nama yang dibuka lewat window)');

const direct=[];
for (const f of files.filter(f=>/\.(js|html)$/i.test(f) && !f.includes('/supabase/functions/'))) {
  const s=fs.readFileSync(f,'utf8');
  // Akses tabel langsung berbentuk .from('nama_tabel'); Array.from(...) bukan akses database.
  if (/(?<!Array)\.from\s*\(\s*['"`]/.test(s) && /supabase/i.test(s)) direct.push(rel(f));
}
if (direct.length) warn('Frontend direct Supabase access',direct.join(', '));
else pass('Frontend direct Supabase access','No obvious direct .from() Supabase access detected in frontend');

// Delete Report safety contract: UI placement + API authorization + soft-delete/RLS.
const deleteApi=path.join(root,'supabase','functions','ipsrs-api','index.ts');
const deletePage=path.join(root,'frontend','pages','Page_Input.html');
const deleteApp=manifestPath;
const deleteMigrationFiles=fs.existsSync(migrationDir) ? fs.readdirSync(migrationDir).filter(x=>x.includes('soft_delete_reports') && x.endsWith('.sql')) : [];
if(fs.existsSync(deleteApi) && fs.existsSync(deletePage) && fs.existsSync(deleteApp)){
  const api=apiSource(), page=fs.readFileSync(deletePage,'utf8'), app=appSource();
  const ok = api.includes('if(a==="apiDeleteReport")') && api.includes('s.role!=="KA_IPSRS"') && api.includes('deleted_at') && api.includes('audit(db,s,"DELETE_REPORT"') &&
    app.includes("case 'apiDeleteReport'") && app.includes('async function deleteCurrentReport()') &&
    page.includes('id="btnDeleteReport"') && page.includes('onclick="deleteCurrentReport()"');
  if(ok) pass('Delete Report safety contract','KA-only API + soft delete + audit + edit-form button contract detected');
  else fail('Delete Report safety contract','Required KA-only/soft-delete/audit/UI contract is incomplete');
  if(deleteMigrationFiles.length) pass('Delete Report RLS contract','Soft-delete migration file present: '+deleteMigrationFiles.join(', '));
  else fail('Delete Report RLS contract','Soft-delete migration file not found');
}else fail('Delete Report safety contract','Required Delete Report files are missing');

// ===================== Batas antar modul (10-12-2026) =====================
// Visi KA IPSRS: aplikasi rapi, tidak tumpang tindih, dan modul baru tidak memengaruhi modul lain.
{
  // Gaya: setiap aturan gaya punya satu file pemilik, dan gaya modul tidak boleh mengubah class bersama.
  const cssShared=['frontend/css/style.css','frontend/css/shell.css'].map(f=>path.join(root,f)).filter(f=>fs.existsSync(f));
  const modDir=path.join(root,'frontend','modules');
  const cssModul=fs.existsSync(modDir)?fs.readdirSync(modDir).flatMap(m=>fs.statSync(path.join(modDir,m)).isDirectory()?fs.readdirSync(path.join(modDir,m)).filter(f=>f.endsWith('.css')).map(f=>path.join(modDir,m,f)):[]):[];
  const selectorsOf=(f)=>{
    let t=fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
    t=t.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'');
    const out=[]; for(const m of t.matchAll(/([^{}@]+)\{[^{}]*\}/g)) for(const x of m[1].split(',')){ const v=x.trim().replace(/\s+/g,' '); if(v) out.push(v); }
    return out;
  };
  const owner=new Map();
  for(const f of [...cssShared,...cssModul]) for(const x of new Set(selectorsOf(f))){ if(!owner.has(x)) owner.set(x,new Set()); owner.get(x).add(rel(f)); }
  const ganda=[...owner].filter(([,v])=>v.size>1).map(([k,v])=>k+' ('+[...v].join(', ')+')');
  if(ganda.length) fail('CSS single owner gate','Aturan gaya yang sama ditulis di lebih dari satu file: '+ganda.slice(0,10).join('; '));
  else pass('CSS single owner gate','Setiap aturan gaya hanya ditulis di satu file ('+owner.size+' aturan)');
  // Audit ulang 12-12-2026: aturan dengan daftar selektor yang persis sama, di blok @media yang sama, tidak boleh
  // ditulis dua kali dalam satu file (dulu lolos karena gerbang di atas hanya membandingkan antar file).
  {
    const kembar=[];
    for(const f of [...cssShared,...cssModul]){
      const t=fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' '));
      const konteks=[], dilihat=new Map(); let mulai=0;
      for(let i=0;i<t.length;i++){
        const c=t[i];
        if(c==='{'){ konteks.push(t.slice(mulai,i).trim()); mulai=i+1; }
        else if(c==='}'){
          const sel=konteks.pop(); mulai=i+1;
          if(sel===undefined||sel.startsWith('@')||/^(\d+%|from|to)\b/.test(sel)) continue;
          if(konteks.some(k=>k.startsWith('@keyframes'))) continue;
          const kunci=konteks.filter(k=>k.startsWith('@')).join('|')+' :: '+sel.split(',').map(x=>x.trim().replace(/\s+/g,' ')).join(',');
          const baris=t.slice(0,i).split('\n').length;
          if(dilihat.has(kunci)) kembar.push(rel(f)+': '+kunci.replace(/^ :: /,'')+' (baris '+dilihat.get(kunci)+' dan '+baris+')'); else dilihat.set(kunci,baris);
        }
        else if(c===';' && (!konteks.length||konteks[konteks.length-1].startsWith('@'))) mulai=i+1;
      }
    }
    if(kembar.length) fail('CSS duplicate rule gate','Aturan gaya yang sama ditulis dua kali dalam satu file; gabungkan: '+kembar.slice(0,10).join('; '));
    else pass('CSS duplicate rule gate','Tidak ada aturan gaya yang ditulis dua kali dalam satu file');
  }
  const kelasBersama=new Set(); for(const f of cssShared) for(const x of selectorsOf(f)) for(const m of x.matchAll(/\.([A-Za-z0-9_-]+)/g)) kelasBersama.add(m[1]);
  const lintas=[];
  for(const f of cssModul) for(const x of selectorsOf(f)){
    const depan=x.split(/[\s>+~]/)[0];
    if(depan.includes('#')) continue;
    const kelas=[...depan.matchAll(/\.([A-Za-z0-9_-]+)/g)].map(m=>m[1]);
    const tanpaPengenal=!kelas.length && !depan.includes('[');
    if(tanpaPengenal || (kelas.length && kelas.every(k=>kelasBersama.has(k)))) lintas.push(rel(f)+': '+x);
  }
  if(lintas.length) fail('Module CSS boundary gate','Gaya modul mengubah elemen atau class bersama di seluruh aplikasi; awali dengan id atau class milik modul: '+lintas.slice(0,10).join('; '));
  else pass('Module CSS boundary gate','Gaya di '+cssModul.length+' file CSS modul hanya mengenai elemen milik modulnya');

  // Data bersama: setiap nama global (window.X) dan setiap variabel bersama yang dideklarasikan di inti
  // hanya boleh diubah oleh satu modul pemilik. Modul lain cukup membaca, atau memanggil fungsi pemiliknya.
  {
    const jsFrontend=[]; const jelajah=d=>{ if(!fs.existsSync(d)) return; for(const n of fs.readdirSync(d)){ const p2=path.join(d,n); if(fs.statSync(p2).isDirectory()){ if(n!=='vendor') jelajah(p2); } else if(n.endsWith('.js')) jsFrontend.push(p2); } };
    jelajah(path.join(root,'frontend','core')); jelajah(modDir);
    const modulDari=f=>{ const r=rel(f); return r.startsWith('frontend/core/')?'core':r.split('/')[2]; };
    const tanpaKomentar=t=>t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');
    const isi=new Map(jsFrontend.map(f=>[f,tanpaKomentar(fs.readFileSync(f,'utf8'))]));
    const penulisWindow=new Map();
    for(const [f,t] of isi) for(const m of t.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)){ if(!penulisWindow.has(m[1])) penulisWindow.set(m[1],new Set()); penulisWindow.get(m[1]).add(modulDari(f)); }
    const salahWindow=[...penulisWindow].filter(([,v])=>v.size>1).map(([k,v])=>'window.'+k+' ('+[...v].join(', ')+')');
    const inti=['app-core.js','navigation.js','periode.js'].map(f=>readIf(path.join(root,'frontend','core',f))).join('\n');
    const varInti=[...inti.matchAll(/^\s{0,2}(?:let|var) ([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
    const salahVar=[];
    for(const v of varInti){
      const ev=v.replace(/\$/g,'\\$');
      // Mengubah termasuk mengisi ulang, menambah, atau menghapus isi daftar (push, splice, VAR[x] = ...).
      const re=new RegExp('(^|[^.\\w$])'+ev+'(\\s*(=(?!=)|\\+=|-=|\\+\\+|--)|\\s*(\\[[^\\]]*\\]\\s*)?\\.(push|splice|pop|shift|unshift|sort|reverse)\\(|\\s*\\[[^\\]]+\\]\\s*=(?!=))','m');
      const mods=new Set(); for(const [f,t] of isi){ if(modulDari(f)!=='core' && re.test(t)) mods.add(modulDari(f)); }
      if(mods.size>1) salahVar.push(v+' ('+[...mods].join(', ')+')');
    }
    if(salahWindow.length||salahVar.length) fail('Shared data single owner gate','Data bersama diubah lebih dari satu modul; ubah lewat fungsi milik modul pemiliknya: '+[...salahWindow,...salahVar].join('; '));
    else pass('Shared data single owner gate',penulisWindow.size+' nama global dan '+varInti.length+' variabel inti, masing-masing diubah satu modul pemilik');
  }

  // Kerangka modul baru (docs/contoh-modul) wajib tetap memenuhi aturan batas antar modul.
  {
    const dasar=path.join(root,'docs','contoh-modul');
    const js=readIf(path.join(dasar,'frontend','modules','contoh','contoh.js'));
    const css=path.join(dasar,'frontend','modules','contoh','contoh.css');
    const ts=readIf(path.join(dasar,'supabase','functions','ipsrs-api','actions','contoh.ts'));
    const hooksJs=readIf(path.join(root,'frontend','core','hooks.js'));
    const sah=new Set([...hooksJs.matchAll(/'([A-Za-z]+(?::[a-z]+)?)'/g)].map(m=>m[1]));
    const masalah=[];
    if(!js||!fs.existsSync(css)||!ts) masalah.push('file kerangka tidak lengkap');
    else{
      if(!/^\(function\(\)\{/m.test(js)||!/^\}\)\(\);\s*$/m.test(js)) masalah.push('script kerangka tidak dibungkus');
      if(/window\[[^\]]+\]\s*=|=\s*window\.[A-Za-z_$][\w$]*\s*;/.test(js)) masalah.push('script kerangka menimpa atau menyimpan fungsi global');
      for(const m of js.matchAll(/hooks\.(?:extend|on)\(\s*'([^']+)'/g)) if(!sah.has(m[1])) masalah.push('jalur resmi tidak dikenal: '+m[1]);
      for(const m of js.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*;/g)) if(!new RegExp('function\\s+'+m[2]+'\\s*\\(').test(js)) masalah.push('window.'+m[1]+' bukan fungsi milik kerangka');
      const t=fs.readFileSync(css,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
      for(const m of t.matchAll(/([^{}@]+)\{[^{}]*\}/g)) for(const x of m[1].split(',')){ const depan=x.trim().split(/[\s>+~]/)[0]; if(depan && !/^#contoh|^\.contoh-/.test(depan)) masalah.push('gaya kerangka tanpa awalan modul: '+x.trim()); }
      const badan=ts.slice(ts.indexOf('Promise<any> {')+14).trim();
      if(!/^\/\/[^\n]*\n\s*if \(!AKSI\.has\(a\)\) return NOT_HANDLED;/.test(badan)) masalah.push('aksi server kerangka tidak melewatkan aksi milik modul lain di baris pertama');
    }
    if(masalah.length) fail('New module template gate','Kerangka modul baru docs/contoh-modul tidak memenuhi aturan: '+masalah.join('; '));
    else pass('New module template gate','Kerangka modul baru memenuhi aturan batas antar modul (script, gaya, aksi server)');
  }

  // Pemilik file: setiap file aplikasi tercatat di protected_files minimal satu modul LOCK_REGISTER, setiap modul
  // di MASTER_PROJECT Bagian 6 punya entri di LOCK_REGISTER, dan kelompok REGRESSION_MATRIX sama dengan id modul.
  {
    const lockTxt=readIf(path.join(root,'LOCK_REGISTER.yaml')), matrixTxt=readIf(path.join(root,'REGRESSION_MATRIX.yaml'));
    const idModul=[...lockTxt.matchAll(/^  - id: ([A-Z_]+)\s*$/gm)].map(m=>m[1]);
    const dilindungi=[...lockTxt.matchAll(/^      - "([^"]+)"\s*$/gm)].map(m=>m[1]).filter(f=>/[\/.]/.test(f) && !/\s/.test(f));
    const dilacak=(()=>{ try{ return execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).split('\n').filter(Boolean); }catch(_e){ return files.map(rel); } })();
    const wajib=dilacak.filter(f=>/^(frontend|supabase\/functions|scripts|\.github\/workflows|tests)\//.test(f));
    const tanpaPemilik=wajib.filter(f=>!dilindungi.some(d=>f===d||f.startsWith(d.replace(/\/$/,'')+'/')));
    const tidakAda=dilindungi.filter(d=>!fs.existsSync(path.join(root,d)));
    const master=readIf(path.join(root,'MASTER_PROJECT.md'));
    const i6=master.indexOf('## 6. Modul aplikasi'), j6=master.indexOf('### 6.1');
    const idDok=i6<0||j6<0?[]:[...master.slice(i6,j6).matchAll(/^\| ([A-Z_]+(?:, [A-Z_]+)*) \|/gm)].flatMap(m=>m[1].split(', ')).filter(x=>x!=='ID');
    const belumDiLock=idDok.filter(x=>!idModul.includes(x));
    const grupUji=[...matrixTxt.matchAll(/^  ([A-Z_]+):\s*$/gm)].map(m=>m[1]).filter(g=>g!=='tests');
    const grupAsing=grupUji.filter(g=>!idModul.includes(g));
    const salah=[];
    if(tanpaPemilik.length) salah.push(tanpaPemilik.length+' file tanpa modul pemilik: '+tanpaPemilik.slice(0,12).join(', '));
    if(tidakAda.length) salah.push('protected_files menunjuk file yang tidak ada: '+tidakAda.join(', '));
    if(belumDiLock.length) salah.push('modul MASTER_PROJECT Bagian 6 belum ada di LOCK_REGISTER: '+belumDiLock.join(', '));
    if(grupAsing.length) salah.push('kelompok REGRESSION_MATRIX bukan id modul: '+grupAsing.join(', '));
    if(salah.length) fail('Module ownership gate',salah.join('; '));
    else pass('Module ownership gate',wajib.length+' file aplikasi masing-masing punya modul pemilik di '+idModul.length+' modul LOCK_REGISTER; '+idDok.length+' modul MASTER_PROJECT tercatat');
  }

  // Inti aplikasi memanggil fungsi milik modul hanya lewat panggilModul_ atau dengan pemeriksaan typeof, agar
  // modul yang gagal dimuat tidak membuat inti ikut error (pelengkap pagar kegagalan modul, 10-12-2026).
  {
    const milikModul=new Map();
    if(fs.existsSync(modDir)) for(const m of fs.readdirSync(modDir)){ const d=path.join(modDir,m); if(!fs.statSync(d).isDirectory()) continue;
      for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.js'))) for(const x of fs.readFileSync(path.join(d,f),'utf8').matchAll(/window\.([A-Za-z_$][\w$]*)\s*=\s*[A-Za-z_$][\w$]*\s*;/g)) milikModul.set(x[1],m); }
    const coreDir=path.join(root,'frontend','core'), langsung=[];
    for(const f of fs.readdirSync(coreDir).filter(x=>x.endsWith('.js'))){
      fs.readFileSync(path.join(coreDir,f),'utf8').split('\n').forEach((l,i)=>{
        if(/^\s*(\/\/|\*)/.test(l)) return;
        for(const [n,m] of milikModul){
          const esc=n.replace(/\$/g,'\\$');
          if(new RegExp('(^|[^.\\w$\'])'+esc+'\\s*\\(').test(l) && !new RegExp('typeof\\s+(window\\.)?'+esc).test(l) && !new RegExp('function\\s+'+esc).test(l)) langsung.push('core/'+f+':'+(i+1)+' '+n+' (milik '+m+')');
        }
      });
    }
    if(langsung.length) fail('Core-to-module call gate','Inti memanggil fungsi modul tanpa pengaman; pakai panggilModul_(\'nama\', ...): '+langsung.join('; '));
    else pass('Core-to-module call gate','Semua panggilan inti ke fungsi modul memakai pemanggil aman');
  }

  // Aksi server: satu aksi satu pemilik, dan daftar aksi di MASTER_PROJECT Bagian 7 sama dengan kode.
  const aksiDir=path.join(root,'supabase','functions','ipsrs-api','actions');
  const aksiServer=new Map();
  if(fs.existsSync(aksiDir)) for(const f of fs.readdirSync(aksiDir).filter(x=>x.endsWith('.ts'))){
    for(const m of fs.readFileSync(path.join(aksiDir,f),'utf8').matchAll(/\ba\s*[!=]==\s*"(api[A-Za-z]+)"/g)){ if(!aksiServer.has(m[1])) aksiServer.set(m[1],new Set()); aksiServer.get(m[1]).add(f); }
  }
  const aksiGanda=[...aksiServer].filter(([,v])=>v.size>1).map(([k,v])=>k+' ('+[...v].join(', ')+')');
  if(aksiGanda.length) fail('Server action single owner gate','Aksi server ditangani lebih dari satu modul: '+aksiGanda.join('; '));
  else pass('Server action single owner gate',aksiServer.size+' aksi server, masing-masing satu file pemilik');

  const master=readIf(path.join(root,'MASTER_PROJECT.md'));
  const i7=master.indexOf('Aksi utama `ipsrs-api`'), j7=master.indexOf('Saat Mode Blok global aktif');
  if(i7<0||j7<0) fail('Module contract gate','Daftar aksi ipsrs-api di MASTER_PROJECT Bagian 7 tidak ditemukan');
  else{
    const dok7=new Set([...master.slice(i7,j7).matchAll(/api[A-Z][A-Za-z]+/g)].map(m=>m[0]));
    const kurang7=[...aksiServer.keys()].filter(x=>!dok7.has(x)), lebih7=[...dok7].filter(x=>!aksiServer.has(x));
    const i6=master.indexOf('### 6.1 Kontrak modul'), j6=master.indexOf('Fungsi inti yang boleh dipakai semua modul');
    const baris=i6<0||j6<0?[]:[...master.slice(i6,j6).matchAll(/^\| `([a-z0-9-]+)` \|(.*)$/gm)].map(m=>{const c=m[2].split('|'); return {mod:m[1],hooks:c[0]||'',aksi:new Set([...(c[1]||'').matchAll(/api[A-Z][A-Za-z]+/g)].map(x=>x[0]))};});
    const titik=[...readIf(path.join(root,'frontend','core','hooks.js')).matchAll(/'([A-Za-z]+(?::[a-z]+)?)'/g)].map(m=>m[1]);
    const salah=[];
    if(kurang7.length) salah.push('Bagian 7 belum mencatat '+kurang7.join(', '));
    if(lebih7.length) salah.push('Bagian 7 mencatat aksi yang tidak ada di server: '+lebih7.join(', '));
    const modul=fs.existsSync(modDir)?fs.readdirSync(modDir).filter(m=>fs.statSync(path.join(modDir,m)).isDirectory()):[];
    for(const m of modul){
      const src=fs.readdirSync(path.join(modDir,m)).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(modDir,m,f),'utf8')).join('\n');
      const b=baris.find(x=>x.mod===m);
      if(!b){ salah.push('modul '+m+' belum punya baris di Bagian 6.1'); continue; }
      const dipakai=new Set([...src.matchAll(/['"`](api[A-Z][A-Za-z]+)['"`]/g)].map(x=>x[1]));
      const a1=[...dipakai].filter(x=>!b.aksi.has(x)), a2=[...b.aksi].filter(x=>!dipakai.has(x)), a3=[...b.aksi].filter(x=>!aksiServer.has(x));
      if(a1.length) salah.push(m+' memanggil aksi yang belum dicatat: '+a1.join(', '));
      if(a2.length) salah.push(m+' mencatat aksi yang tidak dipanggil: '+a2.join(', '));
      if(a3.length) salah.push(m+' mencatat aksi yang tidak ada di server: '+a3.join(', '));
      const hookDipakai=new Set([...src.matchAll(/hooks\.(?:extend|on)\(\s*['"]([A-Za-z:]+)['"]/g)].map(x=>x[1]));
      const hookDicatat=new Set([...b.hooks.matchAll(/`([A-Za-z:]+)`/g)].map(x=>x[1]).filter(x=>titik.includes(x)));
      const h1=[...hookDipakai].filter(x=>!hookDicatat.has(x)), h2=[...hookDicatat].filter(x=>!hookDipakai.has(x));
      if(h1.length) salah.push(m+' memakai jalur resmi yang belum dicatat: '+h1.join(', '));
      if(h2.length) salah.push(m+' mencatat jalur resmi yang tidak dipakai: '+h2.join(', '));
    }
    for(const b of baris) if(!modul.includes(b.mod)) salah.push('Bagian 6.1 mencatat modul yang tidak ada: '+b.mod);
    if(salah.length) fail('Module contract gate','Kontrak modul di MASTER_PROJECT tidak sama dengan kode: '+salah.join('; '));
    else pass('Module contract gate','Kontrak '+modul.length+' modul (aksi server dan jalur resmi) sama dengan kode; daftar '+aksiServer.size+' aksi Bagian 7 lengkap');
  }
}

const md = [
  '# IPSRS Automated Audit Report','',
  'Generated: '+new Date().toISOString(),
  'Commit: '+(process.env.GITHUB_SHA || 'local'),'',
  '## Result: '+(failures.length ? '❌ BLOCKED' : '✅ PASSED'),'',
  '## Checklist',
  ...checks.map(c=>'- ['+(c.status==='PASS'?'x':' ')+'] **'+c.status+'** — '+c.name+(c.detail ? '\n  - '+c.detail.replaceAll('\n','\n  - ') : '')),
  '','## Failures',
  ...(failures.length ? failures.map(x=>'- ❌ **'+x.name+'**: '+x.detail) : ['- None']),
  '','## Warnings',
  ...(warnings.length ? warnings.map(x=>'- ⚠️ **'+x.name+'**: '+x.detail) : ['- None']),
  '','## Meaning',
  '- PASS: completed without a blocking finding.',
  '- WARN: review required, but does not block deployment.',
  '- FAIL: deployment gate must stop until corrected.'
].join('\n');

fs.writeFileSync(path.join(reportDir,'audit-report.md'),md);
fs.writeFileSync(path.join(reportDir,'audit-report.json'),JSON.stringify({generatedAt:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,failures,warnings,checks},null,2));
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,md+'\n');
process.exitCode=failures.length ? 1 : 0;
