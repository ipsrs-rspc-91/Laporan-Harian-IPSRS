/* Panel Hak Akses — hanya muncul untuk KA IPSRS. */
(function(){
  let mounted=false, staffCache=[];
  // Audit X1 (10-12-2026): satu fungsi pengaman teks milik inti aplikasi (juga mengamankan tanda kutip tunggal).
  const esc=escapeHtml;
  async function callAccessApi(action,...args){
    if(typeof authRun!=='function') throw new Error('API Supabase belum siap.');
    return authRun(action,...args);
  }
  function mount(){
    if(mounted||typeof getSession!=='function')return;
    const s=getSession();
    if(!s||s.role!=='KA_IPSRS')return;
    mounted=true;
    const oldBtn=document.getElementById('accessBtn');if(oldBtn)oldBtn.remove();const btn=document.createElement('button');btn.id='accessBtn';btn.type='button';btn.className='btn block';btn.textContent='⚙ Hak Akses';btn.onclick=window.__ipsrsOpenAccessPanel;const userMenu=document.getElementById('userMenu');const pwBtn=userMenu&&userMenu.querySelector('button[onclick="openPwModal()"]');if(pwBtn&&pwBtn.parentNode===userMenu){pwBtn.insertAdjacentElement('afterend',btn);}else if(userMenu){userMenu.appendChild(btn);}else{document.body.appendChild(btn);}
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
      const [ac,st,pm,grace]=await Promise.all([callAccessApi('apiGetAccessControl'),callAccessApi('apiListStaff'),callAccessApi('apiListEditPermissions'),callAccessApi('apiGetLhiGraceStatus')]);
      if(!ac.ok)throw new Error(ac.msg||'Gagal memuat pengaturan.');
      // Laporan KA IPSRS tidak dapat diberi izin edit dan KA IPSRS sudah boleh mengedit semua, jadi KA tidak ditampilkan.
      staffCache=(st&&st.ok?st.data:[]).filter(x=>x.status!=='Nonaktif'&&String(x.role||'').toUpperCase()!=='KA_IPSRS');
      const perms=pm&&pm.ok?pm.data:[];
      const graceSummary=grace&&grace.ok&&grace.data ? ('Status: '+esc(grace.data.status)+' · Tenggat: '+esc(fmtWib(grace.data.deadline_at))+' · Terpenuhi: '+Number(grace.data.completed||0)+'/'+Number(grace.data.total||0)+' · Belum: '+Number(grace.data.pending||0)) : 'Belum ada insiden kelonggaran yang tercatat.';
      el.innerHTML=`<div class="access-grid access-grid-satu"><div class="access-card"><div class="access-row"><div><h3>Visibilitas Laporan Tim</h3><div class="access-muted">AKTIF = semua anggota IPSRS dapat melihat laporan tim. NONAKTIF = hanya pemilik dan KA IPSRS.</div></div><button class="access-switch ${ac.laporan_tim==='AKTIF'?'on':''}" data-key="LAPORAN_TIM" data-nilai="${esc(ac.laporan_tim)}" onclick="toggleAccessSetting(this.dataset.key,this.dataset.nilai)"></button></div></div></div><div class="access-card"><div class="access-row"><div><h3>Mode Form Blok Aplikasi</h3><div class="access-muted">${ac.lhi_global_block==='AKTIF' ? 'AKTIF — seluruh petugas selain KA IPSRS tidak dapat login. KA IPSRS dapat membuka kelonggaran 5 hari (120 jam).' : 'NONAKTIF — login berjalan normal sesuai status masing-masing petugas.'}</div></div>${ac.lhi_global_block==='AKTIF' && !(grace&&grace.ok&&grace.data&&grace.data.status==='GRACE') ? '<button class="access-btn-primary" onclick="deactivateLhiGlobalBlock()">Buka Blokir dan Mulai Kelonggaran 5 Hari (120 Jam)</button>' : (grace&&grace.ok&&grace.data&&grace.data.status==='GRACE' ? '<span class="access-muted">Kelonggaran 5 hari (120 jam) sedang berjalan</span>' : '<span class="access-muted">Mode blokir tidak aktif</span>')}</div></div><div class="access-card"><h3>Monitoring Kelonggaran 5 Hari (120 Jam)</h3><div class="access-muted">${graceSummary}</div></div><div class="access-card"><h3>Riwayat Petugas Terblokir</h3><div class="access-muted">Daftar permanen setiap kejadian blokir LHI, jumlah blokir per petugas, dan rekap per bulan. Hanya dapat dilihat KA IPSRS.</div><button class="access-btn-secondary" type="button" onclick="loadLhiBlockHistory()">Tampilkan riwayat</button><div id="lhiBlockHistory"></div></div><div class="access-card"><h3>Izin Edit Khusus</h3><div class="access-muted">Berikan izin kepada staf tertentu, termasuk Administrasi, untuk mengedit laporan staf lain: per petugas atau Semua tim. Laporan KA IPSRS tidak dapat diberi izin edit.</div><div class="access-form"><div><label>Petugas yang diberi izin</label><select id="permGrantee" onchange="aturPilihanTarget()">${staffCache.map(x=>`<option value="${esc(x.staff_id)}">${esc(x.nama)} — ${esc(x.role_label||x.role)}</option>`).join('')}</select></div><div><label>Boleh mengedit laporan milik <span class="access-muted" id="permTargetJumlah">(belum dipilih)</span></label><div id="permTarget" class="access-target-list" role="group" aria-label="Boleh mengedit laporan milik"><label class="access-target-item access-target-semua"><input type="checkbox" value="SEMUA_TIM" onchange="aturPilihanTarget()"> Semua tim (kecuali KA IPSRS)</label>${staffCache.map(x=>`<label class="access-target-item" data-staf="${esc(x.staff_id)}"><input type="checkbox" value="${esc(x.staff_id)}" onchange="aturPilihanTarget()"> ${esc(x.nama)} — ${esc(x.role_label||x.role)}</label>`).join('')}</div></div><button class="access-btn-primary" id="permSimpan" onclick="saveAccessPermission()">Simpan Izin</button></div><table class="access-table"><thead><tr><th>Diberi izin</th><th>Laporan milik</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${perms.length?perms.map(p=>`<tr><td>${esc(p.granted_to_staff_name)}</td><td>${esc(p.target_staff_name)}</td><td>${izinAktif(p)?'AKTIF':'NONAKTIF'}</td><td><button class="access-btn-secondary" data-pemberi="${esc(p.granted_to_staff_id)}" data-pemilik="${esc(p.target_staff_id)}" data-status="${izinAktif(p)?'AKTIF':'NONAKTIF'}" onclick="togglePermission(this.dataset.pemberi,this.dataset.pemilik,this.dataset.status)">${izinAktif(p)?'Cabut':'Aktifkan'}</button></td></tr>`).join(''):'<tr><td colspan="4">Belum ada izin khusus.</td></tr>'}</tbody></table></div><div class="access-card access-kode-reset"><h3>Kode Reset</h3><div class="access-muted">Masukkan kode Reset yang berlaku (6 digit) satu kali agar penyimpanannya diperkuat. Kode Anda tidak berubah dan tidak disimpan apa adanya.</div><div class="access-kode-reset-row"><input id="accessKodeReset" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="6 digit"><button class="access-btn-secondary" onclick="perkuatKodeReset()">Perkuat</button></div><div class="access-muted" id="accessKodeResetMsg"></div></div><div class="access-actions"><button class="access-btn-secondary" onclick="closeAccessPanel()">Selesai</button></div>`;
      // Modul lain yang menumpang kartu di panel ini (Modul Uji Coba) menggambar bagiannya sendiri.
      aturPilihanTarget();
      if(window.IPSRS&&IPSRS.hooks)IPSRS.hooks.emit('hakakses:dirender',{wadah:el});
    }catch(e){el.innerHTML='<div class="access-muted">Gagal memuat: '+esc(e.message||e)+'</div>';}
  }
  // Kolom is_active di database bertipe boolean. Temuan 29-12-2026: tampilan dulu membandingkan dengan teks 'AKTIF',
  // sehingga izin aktif tampil NONAKTIF dan tombolnya Aktifkan, dan izin tidak dapat dicabut dari panel ini.
  function izinAktif(p){ return p && (p.is_active === true || p.is_active === 'AKTIF' || p.is_active === 'true'); }
  const LHI_BLOCK_TYPE_LABEL={INDIVIDUAL:'Individual (hari ke-8)',BLOKIR_ULANG:'Blokir ulang (batas 24 jam habis)',PEMICU_BLOKIR_GLOBAL:'Pemicu blokir global (hari ke-11)'};
  const LHI_UNBLOCK_LABEL={KA_IPSRS:'Dibuka KA IPSRS',PEMULIHAN_GLOBAL:'Pemulihan global',AKTIVASI_KEMBALI:'Aktivasi kembali'};
  function fmtWib(v){ return formatWaktuWib(v) || '-'; }
  function fmtBulan(v){const p=String(v||'').split('-');const nama=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];return p.length===2?(nama[Number(p[1])-1]||p[1])+' '+p[0]:esc(v);}
  window.loadLhiBlockHistory=async function(){
    const el=document.getElementById('lhiBlockHistory');if(!el)return;
    el.innerHTML='<div class="access-muted">Memuat riwayat...</div>';
    try{
      const r=await callAccessApi('apiGetLhiBlockHistory');
      if(!r||!r.ok)throw new Error((r&&r.msg)||'Gagal memuat riwayat.');
      const rows=r.data||[],per=r.per_petugas||[],bln=r.per_bulan||[];
      if(!rows.length){el.innerHTML='<div class="access-muted">Belum ada petugas yang pernah terblokir.</div>';return;}
      let html='<div class="access-history-title">Jumlah blokir per petugas</div><div class="access-history-wrap"><table class="access-history"><tr><th>No</th><th>Nama</th><th>Seksi/Tim</th><th>Jumlah</th><th>Terakhir</th></tr>'
        +per.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(p.nama)+'</td><td>'+esc(p.bidang||'-')+'</td><td><b>'+Number(p.jumlah||0)+'</b></td><td>'+fmtWib(p.terakhir)+'</td></tr>').join('')+'</table></div>';
      html+='<div class="access-history-title">Rekap per bulan</div><div class="access-history-wrap"><table class="access-history"><tr><th>Bulan</th><th>Jumlah blokir</th></tr>'
        +bln.map(b=>'<tr><td>'+fmtBulan(b.bulan)+'</td><td><b>'+Number(b.jumlah||0)+'</b></td></tr>').join('')+'</table></div>';
      html+='<div class="access-history-title">Daftar kejadian (terbaru di atas)</div><div class="access-history-wrap"><table class="access-history"><tr><th>Diblokir</th><th>Nama</th><th>Jenis</th><th>Hari ke</th><th>LHI terakhir</th><th>Dibuka</th><th>Input dalam 24 jam</th><th>Keterangan</th></tr>'
        +rows.map(x=>{const sah=String(x.validity||'SAH')==='SAH';return '<tr'+(sah?'':' class="access-history-invalid"')+'><td>'+fmtWib(x.blocked_at)+'</td><td>'+esc(x.nama)+'</td><td>'+esc(LHI_BLOCK_TYPE_LABEL[x.block_type]||x.block_type)+'</td><td>'+(x.day_number==null?'-':Number(x.day_number))+'</td><td>'+fmtWib(x.last_input_at)+'</td><td>'+(x.unblocked_at?fmtWib(x.unblocked_at)+'<br>'+esc(LHI_UNBLOCK_LABEL[x.unblock_method]||x.unblock_method||'')+(x.unblocked_by_name?' ('+esc(x.unblocked_by_name)+')':''):'Belum dibuka')+'</td><td>'+(x.input_within_24h===true?'YA'+(x.input_report_id?'<br><span class="access-muted">'+esc(x.input_report_id)+'</span>':''):(x.input_within_24h===false?'TIDAK':'-'))+'</td><td>'+(sah?'Sah':'Tidak sah (bug penghitungan)')+'</td></tr>';}).join('')+'</table></div>';
      el.innerHTML=html;
    }catch(e){el.innerHTML='<div class="access-muted">Gagal memuat: '+esc(e.message||e)+'</div>';}
  };
  const ACCESS_SETTING_LABEL={LAPORAN_TIM:'Visibilitas Laporan Tim'};
  // Temuan R13 (cek ulang 10-12-2026): KA memperkuat penyimpanan kode Reset tanpa mengganti angkanya.
  window.perkuatKodeReset=async function(){
    const input=document.getElementById('accessKodeReset'),msg=document.getElementById('accessKodeResetMsg');
    const kode=String(input&&input.value||'').trim();
    if(input)input.value='';
    if(!/^\d{6}$/.test(kode)){if(msg)msg.textContent='Kode Reset harus 6 digit angka.';return;}
    if(msg)msg.textContent='Memeriksa...';
    try{const r=await callAccessApi('apiPerkuatKodeReset',kode);if(msg)msg.textContent=(r&&r.msg)||'Gagal memproses kode Reset.';}
    catch(e){if(msg)msg.textContent='Gagal memproses kode Reset. '+String(e&&e.message||e);}
  };
  window.toggleAccessSetting=async function(key,current){const next=current==='AKTIF'?'NONAKTIF':'AKTIF';if(!confirm('Ubah '+(ACCESS_SETTING_LABEL[key]||key)+' menjadi '+next+'?'))return;try{const r=await callAccessApi('apiSetAccessSetting',key,next);if(!r||!r.ok)alert((r&&r.msg)||'Gagal mengubah pengaturan.');}catch(e){alert('Gagal mengubah pengaturan. '+String(e&&e.message||e));}await render();};
  window.deactivateLhiGlobalBlock=async function(){if(!confirm("Buka blokir global dan seluruh blokir individual, lalu mulai kelonggaran 5 hari (120 jam)?"))return;try{const r=await callAccessApi("apiStartLhiGrace");if(!r||r.ok!==true){alert((r&&r.msg)||"Pembukaan blokir gagal. Mode Blok Aplikasi tetap aktif. Silakan coba kembali.");await render();return;}alert(r.msg||"Blokir berhasil dibuka dan kelonggaran 5 hari (120 jam) dimulai.");if(window.__IPSRS_LHI_RECOVERY_MODE){location.reload();return;}await render();}catch(e){alert("Pembukaan blokir gagal. Mode Blok Aplikasi tetap aktif. "+String(e&&e.message||e));await render();}};
  // Izin Edit Khusus untuk lebih dari satu petugas sekaligus (permintaan KA IPSRS 29-12-2026, contoh: ketua tim
  // dengan 4 anak buah). Daftar centang; petugas yang diberi izin tidak tampil di daftarnya sendiri; bila
  // "Semua tim" dicentang, pilihan per petugas dinonaktifkan karena sudah tercakup.
  window.aturPilihanTarget=function(){
    const wadah=document.getElementById('permTarget');if(!wadah)return;
    const pemberi=(document.getElementById('permGrantee')||{}).value||'';
    const semua=wadah.querySelector('input[value="SEMUA_TIM"]');
    wadah.querySelectorAll('.access-target-item[data-staf]').forEach(function(lbl){
      const kotak=lbl.querySelector('input');const diriSendiri=lbl.dataset.staf===pemberi;
      lbl.hidden=diriSendiri;if(diriSendiri)kotak.checked=false;
      kotak.disabled=!!(semua&&semua.checked);
    });
    const n=pilihanTarget().length,info=document.getElementById('permTargetJumlah');
    if(info)info.textContent=semua&&semua.checked?'(semua tim)':(n?'('+n+' petugas dipilih)':'(belum dipilih)');
  };
  function pilihanTarget(){
    const wadah=document.getElementById('permTarget');if(!wadah)return[];
    const semua=wadah.querySelector('input[value="SEMUA_TIM"]');
    if(semua&&semua.checked)return['SEMUA_TIM'];
    return Array.from(wadah.querySelectorAll('.access-target-item[data-staf]:not([hidden]) input:checked')).map(function(k){return k.value;});
  }
  let simpanIzinBerjalan=false;
  window.saveAccessPermission=async function(){
    if(simpanIzinBerjalan)return;
    const g=document.getElementById('permGrantee').value,target=pilihanTarget();
    if(!target.length){alert('Pilih minimal satu petugas atau Semua tim.');return;}
    if(target.indexOf(g)>=0){alert('Pemberi izin dan target harus berbeda.');return;}
    simpanIzinBerjalan=true;const tombol=document.getElementById('permSimpan');if(tombol)tombol.disabled=true;
    const gagal=[];
    // Satu per satu agar setiap izin tercatat di jejak audit dan kegagalan satu nama tidak membatalkan yang lain.
    for(const t of target){
      try{const r=await callAccessApi('apiSetEditPermission',g,t,true);if(!r||!r.ok)gagal.push(namaTarget(t)+': '+((r&&r.msg)||'gagal'));}
      catch(e){gagal.push(namaTarget(t)+': '+String(e&&e.message||e));}
    }
    simpanIzinBerjalan=false;
    if(gagal.length)alert('Sebagian izin gagal disimpan:\n'+gagal.join('\n'));
    await render();
  };
  function namaTarget(t){if(t==='SEMUA_TIM')return'Semua tim';const x=staffCache.find(function(s){return s.staff_id===t;});return x?x.nama:t;}
  window.togglePermission=async function(g,t,current){const next=current==='AKTIF'?false:true;try{const r=await callAccessApi('apiSetEditPermission',g,t,next);if(!r||!r.ok)alert((r&&r.msg)||'Gagal mengubah izin.');}catch(e){alert('Gagal mengubah izin. '+String(e&&e.message||e));}await render();};
  // Tombol Hak Akses mengikuti akun yang sedang login: dipasang untuk KA IPSRS, disembunyikan untuk akun lain
  // (dulu tombol tetap ada setelah KA keluar dan petugas lain masuk di perangkat yang sama).
  function syncAccessButton(){
    const s=typeof getSession==='function'?getSession():null;
    const isKa=!!(s&&s.role==='KA_IPSRS');
    if(isKa&&!mounted)mount();
    const btn=document.getElementById('accessBtn');if(btn)btn.hidden=!isKa;
    if(!isKa){const bg=document.getElementById('accessBg');if(bg)bg.classList.remove('show');}
  }
  if(window.IPSRS&&IPSRS.hooks)IPSRS.hooks.on('login:success',syncAccessButton,'hak-akses');
  setInterval(syncAccessButton,1000);setTimeout(syncAccessButton,50);
})();
