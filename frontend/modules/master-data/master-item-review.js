/* Modul MASTER DATA: Croscek Item Baru (KA IPSRS memeriksa item yang ditambahkan petugas). Gaya di master-data.css. */
(function(){
  'use strict';
  const esc=escapeHtml;
  let busy=false;
  function session(){try{return typeof getSession==='function'?getSession():null;}catch(_){return null;}}
  function ensureUI(){
    const s=session();
    // Audit ulang 12-12-2026: dulu menutup elemen yang tidak ada (masterDataManagementBg); yang benar jendela Croscek.
    const modal=document.getElementById('masterItemReviewBg');
    if(!s||s.role!=='KA_IPSRS'){if(modal)modal.classList.remove('show');return;}
    refreshCount();
  }
  async function refreshCount(){
    const s=session(), badge=document.getElementById('masterDataReviewCount');
    if(!s||s.role!=='KA_IPSRS'||!badge)return;
    try{const r=await authRun('apiListMasterItemReviews','MENUNGGU');if(!r||!r.ok)return;const n=Number.isInteger(r.total)?r.total:(r.data||[]).length;badge.textContent=String(n);badge.hidden=!n;}catch(_){}
  }
  function ensureModal(){
    let bg=document.getElementById('masterItemReviewBg');if(bg)return bg;
    bg=document.createElement('div');bg.id='masterItemReviewBg';bg.className='modal-bg';
    bg.innerHTML='<div class="modal croscek-modal" role="dialog" aria-modal="true" aria-labelledby="masterItemReviewTitle"><div class="croscek-kepala"><div><h3 id="masterItemReviewTitle">Croscek Item Baru</h3><div class="modal-sub">Item langsung dapat digunakan oleh petugas. Periksa kesesuaian master data di sini.</div></div><button type="button" class="btn" id="masterItemReviewClose">Tutup</button></div><div class="croscek-saring"><button type="button" class="btn primary" data-review-filter="MENUNGGU">Menunggu</button><button type="button" class="btn" data-review-filter="SEMUA">Semua status</button></div><div id="masterItemReviewList"><div class="modal-sub">Memuat data...</div></div></div>';
    document.body.appendChild(bg);
    bg.querySelector('#masterItemReviewClose').addEventListener('click',()=>bg.classList.remove('show'));
    bg.addEventListener('click',e=>{if(e.target===bg)bg.classList.remove('show');});
    bg.querySelectorAll('[data-review-filter]').forEach(b=>b.addEventListener('click',()=>loadRows(b.dataset.reviewFilter)));
    return bg;
  }
  async function openReview(){const bg=ensureModal();bg.classList.add('show');await loadRows('MENUNGGU');}
  async function loadRows(status){
    const list=document.getElementById('masterItemReviewList');if(!list)return;
    list.innerHTML='<div class="modal-sub">Memuat antrean pemeriksaan...</div>';
    try{
      const r=await authRun('apiListMasterItemReviews',status);
      if(!r||!r.ok)throw new Error(r&&r.msg||'Antrean tidak dapat dimuat.');
      const rows=r.data||[];
      if(!rows.length){list.innerHTML='<div class="modal-sub croscek-kosong">Tidak ada item pada daftar ini.</div>';await refreshCount();return;}
      // Temuan R9: server mengirim paling banyak r.limit baris; beri tahu bila jumlah sebenarnya lebih banyak.
      const potong=Number.isInteger(r.total)&&r.total>rows.length?'<div class="modal-sub croscek-kosong">Menampilkan '+rows.length+' dari '+r.total+' item terbaru. Selesaikan item yang menunggu agar sisanya tampil.</div>':'';
      list.innerHTML=potong+rows.map(x=>'<article class="croscek-baris"><div class="croscek-baris-kepala"><div><strong>'+esc(x.item_name)+'</strong><div class="modal-sub">Area: '+esc(x.area_name)+'</div><div class="modal-sub">Pengusul: '+esc(x.submitted_by_name||x.submitted_by_staff_id||'Tidak teridentifikasi')+' · '+esc(x.submitted_at?new Date(x.submitted_at).toLocaleString('id-ID'):'')+'</div></div><span class="badge">'+esc(x.status)+'</span></div>'+(x.review_note?'<div class="modal-sub croscek-catatan">Catatan: '+esc(x.review_note)+'</div>':'')+(x.status==='MENUNGGU'?'<div class="croscek-aksi"><button class="btn primary" data-review-action="SESUAI" data-id="'+x.review_id+'">Sesuai</button><button class="btn" data-review-action="PERLU_KOREKSI" data-id="'+x.review_id+'">Koreksi</button><button class="btn" data-review-action="DITOLAK" data-id="'+x.review_id+'">Tolak / nonaktifkan</button></div>':'<div class="modal-sub croscek-diperiksa">Diperiksa oleh '+esc(x.checked_by_name||x.checked_by_staff_id||'-')+' · '+esc(x.checked_at?new Date(x.checked_at).toLocaleString('id-ID'):'')+'</div>')+'</article>').join('');
      list.querySelectorAll('[data-review-action]').forEach(b=>b.addEventListener('click',()=>reviewOne(b.dataset.id,b.dataset.reviewAction,status)));
      await refreshCount();
    }catch(e){list.innerHTML='<div class="msg-err">'+esc(e.message||e)+'</div>';}
  }
  async function reviewOne(id,status,filter){
    if(busy)return;
    let note='',corrected='';
    if(status==='PERLU_KOREKSI'){
      corrected=window.prompt('Nama item yang benar (kosong jika hanya memberi catatan):','');
      if(corrected===null)return;
      note=window.prompt('Catatan koreksi untuk pengusul/riwayat:','');
      if(note===null)return;
      if(!corrected.trim()&&!note.trim()){alert('Isi nama koreksi atau catatan.');return;}
    }else if(status==='DITOLAK'){
      if(!window.confirm('Item akan dinonaktifkan agar tidak dipilih lagi. Laporan lama tetap dipertahankan. Lanjutkan?'))return;
      note=window.prompt('Alasan penolakan (opsional):','')||'';
    }else if(!window.confirm('Tandai item ini sebagai SESUAI?'))return;
    busy=true;
    try{
      const r=await authRun('apiReviewMasterItem',Number(id),status,note,corrected);
      if(!r||!r.ok)throw new Error(r&&r.msg||'Pemeriksaan gagal disimpan.');
      await loadRows(filter);await refreshCount();
    }catch(e){alert(e.message||e);}finally{busy=false;}
  }
  window.__ipsrsOpenMasterItemReview=openReview;
  window.__ipsrsRefreshMasterReviewCount=refreshCount;
  const observer=new MutationObserver(()=>ensureUI());
  function init(){ensureUI();const shell=document.getElementById('appShell');if(shell)observer.observe(shell,{attributes:true,attributeFilter:['class']});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  window.addEventListener('focus',refreshCount);
})();