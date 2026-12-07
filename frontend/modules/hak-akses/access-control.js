/* Panel Hak Akses — hanya muncul untuk KA IPSRS. */
(function(){
  let mounted=false, staffCache=[];
  function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  async function callAccessApi(action,...args){
    if(typeof authRun!=='function') throw new Error('API Supabase belum siap.');
    return authRun(action,...args);
  }
  async function callAccessRead(action){
    if(typeof authRun!=='function') throw new Error('API Supabase belum siap.');
    return authRun(action);
  }
  function mount(){
    if(mounted||typeof getSession!=='function')return;
    const s=getSession();
    if(!s||s.role!=='KA_IPSRS')return;
    mounted=true;
    const style=document.createElement('style');style.textContent=`#accessBtn{display:block;width:100%;margin-top:8px;text-align:left}#accessBg{display:none;position:fixed;inset:0;background:rgba(15,23,42,.48);z-index:9000;align-items:center;justify-content:center;padding:18px}#accessBg.show{display:flex}.access-modal{background:#fff;border-radius:20px;width:min(920px,100%);max-height:90vh;overflow:auto;box-shadow:0 24px 70px rgba(0,0,0,.25);padding:24px}.access-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.access-head h2{margin:0 0 5px}.access-muted{color:#64748b;font-size:13px}.access-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:20px 0}.access-card{border:1px solid #e2e8f0;border-radius:14px;padding:16px}.access-card h3{margin:0 0 6px;font-size:15px}.access-row{display:flex;justify-content:space-between;align-items:center;gap:12px}.access-switch{width:48px;height:26px;border-radius:20px;border:0;background:#cbd5e1;position:relative;cursor:pointer}.access-switch.on{background:#16a34a}.access-switch:after{content:'';position:absolute;width:20px;height:20px;background:#fff;border-radius:50%;top:3px;left:4px;transition:.15s}.access-switch.on:after{left:24px}.access-form{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;margin-top:14px}.access-form label{font-size:12px;font-weight:700;color:#475569}.access-form select{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff}.access-table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}.access-table th,.access-table td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left}.access-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:20px}.access-btn-secondary{border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:10px 14px;cursor:pointer}.access-btn-primary{border:0;border-radius:10px;padding:10px 14px;font-weight:700;cursor:pointer}@media(max-width:700px){.access-grid,.access-form{grid-template-columns:1fr}.access-modal{padding:18px}.access-table{font-size:12px;display:block;overflow:auto;white-space:nowrap}}`;document.head.appendChild(style);
    const oldBtn=document.getElementById('accessBtn');if(oldBtn)oldBtn.remove();const btn=document.createElement('button');btn.id='accessBtn';btn.type='button';btn.className='btn block';btn.textContent='⚙ Hak Akses';btn.onclick=open;const userMenu=document.getElementById('userMenu');const pwBtn=userMenu&&userMenu.querySelector('button[onclick="openPwModal()"]');if(pwBtn&&pwBtn.parentNode===userMenu){pwBtn.insertAdjacentElement('afterend',btn);}else if(userMenu){userMenu.appendChild(btn);}else{document.body.appendChild(btn);}
    const bg=document.createElement('div');bg.id='accessBg';bg.innerHTML=`<div class="access-modal"><div class="access-head"><div><h2>Pengaturan Hak Akses</h2><div class="access-muted">Dikelola khusus oleh KA IPSRS</div></div><button class="access-btn-secondary" onclick="closeAccessPanel()">Tutup</button></div><div id="accessContent"><div class="access-muted">Memuat...</div></div></div>`;bg.onclick=e=>{if(e.target===bg)closeAccessPanel()};document.body.appendChild(bg);
  }
  async function open(){
    let bg=document.getElementById('accessBg');
    if(!bg){mount();bg=document.getElementById('accessBg');}
    if(!bg)return;
    bg.classList.add('show');
    await render();
  }
  window.__ipsrsOpenAccessPanel=function(){
    const s=typeof getSession==='function'?getSession():null;
    if(!s||s.role!=='KA_IPSRS')return;
    return open();
  };
  window.closeAccessPanel=function(){document.getElementById('accessBg').classList.remove('show');};
  async function render(){
    const el=document.getElementById('accessContent');if(!el)return;el.innerHTML='<div class="access-muted">Memuat pengaturan...</div>';
    try{
      const [ac,st,pm,grace]=await Promise.all([callAccessRead('apiGetAccessControl'),callAccessRead('apiListStaff'),callAccessRead('apiListEditPermissions'),callAccessRead('apiGetLhiGraceStatus')]);
      if(!ac.ok)throw new Error(ac.msg||'Gagal memuat pengaturan.');
      staffCache=(st&&st.ok?st.data:[]).filter(x=>x.status!=='Nonaktif');
      const perms=pm&&pm.ok?pm.data:[];
      const graceSummary=grace&&grace.ok&&grace.data ? ('Status: '+esc(grace.data.status)+' · Tenggat: '+esc(new Date(grace.data.deadline_at).toLocaleString('id-ID'))+' · Terpenuhi: '+Number(grace.data.completed||0)+'/'+Number(grace.data.total||0)+' · Belum: '+Number(grace.data.pending||0)) : 'Belum ada insiden kelonggaran yang tercatat.';
      el.innerHTML=`<div class="access-grid"><div class="access-card"><div class="access-row"><div><h3>Visibilitas Laporan Tim</h3><div class="access-muted">AKTIF = semua anggota IPSRS dapat melihat laporan tim. NONAKTIF = hanya pemilik dan KA IPSRS.</div></div><button class="access-switch ${ac.laporan_tim==='AKTIF'?'on':''}" onclick="toggleAccessSetting('LAPORAN_TIM','${ac.laporan_tim}')"></button></div></div><div class="access-card"><div class="access-row"><div><h3>Administrasi — Izin Edit</h3><div class="access-muted">Pengaturan ini disimpan untuk kompatibilitas konfigurasi. Hak edit aktual ditentukan backend melalui pemilik, KA IPSRS, dan EDIT_PERMISSIONS.</div></div><button class="access-switch ${ac.administrasi_edit==='AKTIF'?'on':''}" onclick="toggleAccessSetting('ADMINISTRASI_EDIT','${ac.administrasi_edit}')"></button></div></div></div><div class="access-card"><div class="access-row"><div><h3>Mode Form Blok Aplikasi</h3><div class="access-muted">${ac.lhi_global_block==='AKTIF' ? 'AKTIF — seluruh petugas selain KA IPSRS tidak dapat login. KA IPSRS dapat membuka kelonggaran 5 hari (120 jam).' : 'NONAKTIF — login berjalan normal sesuai status masing-masing petugas.'}</div></div>${ac.lhi_global_block==='AKTIF' && !(grace&&grace.ok&&grace.data&&grace.data.status==='GRACE') ? '<button class="access-btn-primary" onclick="deactivateLhiGlobalBlock()">Buka Blokir dan Mulai Kelonggaran 5 Hari (120 Jam)</button>' : (grace&&grace.ok&&grace.data&&grace.data.status==='GRACE' ? '<span class="access-muted">Kelonggaran 5 hari (120 jam) sedang berjalan</span>' : '<span class="access-muted">Mode blokir tidak aktif</span>')}</div></div><div class="access-card"><h3>Monitoring Kelonggaran 5 Hari (120 Jam)</h3><div class="access-muted">${graceSummary}</div></div><div class="access-card"><h3>Riwayat Petugas Terblokir</h3><div class="access-muted">Daftar permanen setiap kejadian blokir LHI, jumlah blokir per petugas, dan rekap per bulan. Hanya dapat dilihat KA IPSRS.</div><button class="access-btn-secondary" type="button" onclick="loadLhiBlockHistory()" style="margin-top:8px">Tampilkan riwayat</button><div id="lhiBlockHistory" style="margin-top:10px"></div></div><div class="access-card"><h3>Izin Edit Khusus</h3><div class="access-muted">Berikan izin kepada staf tertentu untuk mengedit laporan staf lain. Laporan KA IPSRS tidak dapat diberi izin edit.</div><div class="access-form"><div><label>Pemberi izin</label><select id="permGrantee">${staffCache.map(x=>`<option value="${esc(x.staff_id)}">${esc(x.nama)} — ${esc(x.role_label||x.role)}</option>`).join('')}</select></div><div><label>Target laporan</label><select id="permTarget">${staffCache.map(x=>`<option value="${esc(x.staff_id)}">${esc(x.nama)} — ${esc(x.role_label||x.role)}</option>`).join('')}</select></div><button class="access-btn-primary" onclick="saveAccessPermission()">Simpan Izin</button></div><table class="access-table"><thead><tr><th>Pemberi</th><th>Target</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${perms.length?perms.map(p=>`<tr><td>${esc(p.granted_to_staff_name)}</td><td>${esc(p.target_staff_name)}</td><td>${p.is_active==='AKTIF'?'AKTIF':'NONAKTIF'}</td><td><button class="access-btn-secondary" onclick="togglePermission('${esc(p.granted_to_staff_id)}','${esc(p.target_staff_id)}','${p.is_active}')">${p.is_active==='AKTIF'?'Cabut':'Aktifkan'}</button></td></tr>`).join(''):'<tr><td colspan="4">Belum ada izin khusus.</td></tr>'}</tbody></table></div><div class="access-actions"><button class="access-btn-secondary" onclick="closeAccessPanel()">Selesai</button></div>`;
    }catch(e){el.innerHTML='<div class="access-muted">Gagal memuat: '+esc(e.message||e)+'</div>';}
  }
  const LHI_BLOCK_TYPE_LABEL={INDIVIDUAL:'Individual (hari ke-8)',BLOKIR_ULANG:'Blokir ulang (batas 24 jam habis)',PEMICU_BLOKIR_GLOBAL:'Pemicu blokir global (hari ke-11)'};
  const LHI_UNBLOCK_LABEL={KA_IPSRS:'Dibuka KA IPSRS',PEMULIHAN_GLOBAL:'Pemulihan global',AKTIVASI_KEMBALI:'Aktivasi kembali'};
  function fmtWib(v){if(!v)return '-';const d=new Date(v);if(isNaN(d.getTime()))return '-';return d.toLocaleString('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}
  function fmtBulan(v){const p=String(v||'').split('-');const nama=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];return p.length===2?(nama[Number(p[1])-1]||p[1])+' '+p[0]:esc(v);}
  window.loadLhiBlockHistory=async function(){
    const el=document.getElementById('lhiBlockHistory');if(!el)return;
    el.innerHTML='<div class="access-muted">Memuat riwayat...</div>';
    try{
      const r=await callAccessRead('apiGetLhiBlockHistory');
      if(!r||!r.ok)throw new Error((r&&r.msg)||'Gagal memuat riwayat.');
      const rows=r.data||[],per=r.per_petugas||[],bln=r.per_bulan||[];
      if(!rows.length){el.innerHTML='<div class="access-muted">Belum ada petugas yang pernah terblokir.</div>';return;}
      const tbl='width:100%;border-collapse:collapse;font-size:12px;margin:6px 0 12px';const th='text-align:left;padding:6px;border-bottom:1px solid #e2e8f0;background:#f8fafc';const td='padding:6px;border-bottom:1px solid #f1f5f9;vertical-align:top';
      let html='<div style="font-weight:700;margin-top:4px">Jumlah blokir per petugas</div><div style="overflow-x:auto"><table style="'+tbl+'"><tr><th style="'+th+'">No</th><th style="'+th+'">Nama</th><th style="'+th+'">Seksi/Tim</th><th style="'+th+'">Jumlah</th><th style="'+th+'">Terakhir</th></tr>'
        +per.map((p,i)=>'<tr><td style="'+td+'">'+(i+1)+'</td><td style="'+td+'">'+esc(p.nama)+'</td><td style="'+td+'">'+esc(p.bidang||'-')+'</td><td style="'+td+'"><b>'+Number(p.jumlah||0)+'</b></td><td style="'+td+'">'+fmtWib(p.terakhir)+'</td></tr>').join('')+'</table></div>';
      html+='<div style="font-weight:700">Rekap per bulan</div><div style="overflow-x:auto"><table style="'+tbl+'"><tr><th style="'+th+'">Bulan</th><th style="'+th+'">Jumlah blokir</th></tr>'
        +bln.map(b=>'<tr><td style="'+td+'">'+fmtBulan(b.bulan)+'</td><td style="'+td+'"><b>'+Number(b.jumlah||0)+'</b></td></tr>').join('')+'</table></div>';
      html+='<div style="font-weight:700">Daftar kejadian (terbaru di atas)</div><div style="overflow-x:auto"><table style="'+tbl+'"><tr><th style="'+th+'">Diblokir</th><th style="'+th+'">Nama</th><th style="'+th+'">Jenis</th><th style="'+th+'">Hari ke</th><th style="'+th+'">LHI terakhir</th><th style="'+th+'">Dibuka</th><th style="'+th+'">Input dalam 24 jam</th><th style="'+th+'">Keterangan</th></tr>'
        +rows.map(x=>{const sah=String(x.validity||'SAH')==='SAH';return '<tr'+(sah?'':' style="color:#94a3b8"')+'><td style="'+td+'">'+fmtWib(x.blocked_at)+'</td><td style="'+td+'">'+esc(x.nama)+'</td><td style="'+td+'">'+esc(LHI_BLOCK_TYPE_LABEL[x.block_type]||x.block_type)+'</td><td style="'+td+'">'+(x.day_number==null?'-':Number(x.day_number))+'</td><td style="'+td+'">'+fmtWib(x.last_input_at)+'</td><td style="'+td+'">'+(x.unblocked_at?fmtWib(x.unblocked_at)+'<br>'+esc(LHI_UNBLOCK_LABEL[x.unblock_method]||x.unblock_method||'')+(x.unblocked_by_name?' ('+esc(x.unblocked_by_name)+')':''):'Belum dibuka')+'</td><td style="'+td+'">'+(x.input_within_24h===true?'YA'+(x.input_report_id?'<br><span style="color:#64748b">'+esc(x.input_report_id)+'</span>':''):(x.input_within_24h===false?'TIDAK':'-'))+'</td><td style="'+td+'">'+(sah?'Sah':'Tidak sah (bug penghitungan)')+'</td></tr>';}).join('')+'</table></div>';
      el.innerHTML=html;
    }catch(e){el.innerHTML='<div class="access-muted">Gagal memuat: '+esc(e.message||e)+'</div>';}
  };
  window.toggleAccessSetting=async function(key,current){const next=current==='AKTIF'?'NONAKTIF':'AKTIF';if(!confirm('Ubah '+key+' menjadi '+next+'?'))return;const r=await callAccessApi('apiSetAccessSetting',key,next);if(!r.ok)alert(r.msg||'Gagal mengubah pengaturan.');await render();};
  window.deactivateLhiGlobalBlock=async function(){if(!confirm("Buka blokir global dan seluruh blokir individual, lalu mulai kelonggaran 5 hari (120 jam)?"))return;try{const r=await callAccessApi("apiStartLhiGrace");if(!r||r.ok!==true){alert((r&&r.msg)||"Pembukaan blokir gagal. Mode Blok Aplikasi tetap aktif. Silakan coba kembali.");await render();return;}alert(r.msg||"Blokir berhasil dibuka dan kelonggaran 5 hari (120 jam) dimulai.");if(window.__IPSRS_LHI_RECOVERY_MODE){location.reload();return;}await render();}catch(e){alert("Pembukaan blokir gagal. Mode Blok Aplikasi tetap aktif. "+String(e&&e.message||e));await render();}};
  window.saveAccessPermission=async function(){const g=document.getElementById('permGrantee').value,t=document.getElementById('permTarget').value;if(g===t){alert('Pemberi izin dan target harus berbeda.');return;}const r=await callAccessApi('apiSetEditPermission',g,t,true);if(!r.ok)alert(r.msg||'Gagal menyimpan izin.');await render();};
  window.togglePermission=async function(g,t,current){const next=current==='AKTIF'?false:true;const r=await callAccessApi('apiSetEditPermission',g,t,next);if(!r.ok)alert(r.msg||'Gagal mengubah izin.');await render();};
  const timer=setInterval(()=>{mount();if(mounted)clearInterval(timer);},500);setTimeout(mount,50);
})();
