/*
 * Modul MASTER DATA: tambah Area Kerja baru dan Item baru dari Form Input, dan saran item yang sama atau mirip
 * (pemeriksaan akhir tetap di server). Gaya panel saran ada di master-data.css (#itemSimilarityCandidates).
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.handleAreaKerjaChange = handleAreaKerjaChange;
  window.closeTambahAreaModal = closeTambahAreaModal;
  window.simpanAreaBaru = simpanAreaBaru;
  window.refreshItemOptions = refreshItemOptions;
  window.handleItemChange = handleItemChange;
  window.openTambahItemModal = openTambahItemModal;
  window.closeTambahItemModal = closeTambahItemModal;
  window.simpanItemBaru = simpanItemBaru;
  // ============================================================
  // TAMBAH AREA KERJA BARU (dipicu memilih "+ Tambah Area Kerja Baru" di select AreaKerja)
  // ============================================================
  function handleAreaKerjaChange(){
    const sel = document.getElementById('AreaKerja');
    if(sel.value === ADD_NEW_VALUE){
      sel.value = ''; // select dikembalikan ke kosong SEBELUM modal dibuka
      refreshItemOptions(); // Item ikut direset ke "Pilih area kerja dahulu..."
      openTambahAreaModal();
      return;
    }
    refreshItemOptions();
    // Posisi tombol Simpan ditangani terpusat oleh event change/focusin.
  }
  function openTambahAreaModal(){
    document.getElementById('areaBaruInput').value = '';
    setMsg('areaBaruMsg', '');
    document.getElementById('areaModalBg').classList.add('show');
  }
  function closeTambahAreaModal(){
    document.getElementById('areaModalBg').classList.remove('show');
    const sel = document.getElementById('AreaKerja');
    if(sel.value === ADD_NEW_VALUE) sel.value = '';
  }
  // Penahan klik ganda (audit ulang 12-12-2026): klik Simpan dua kali dulu mengirim dua permintaan; yang kedua
  // menulis pesan "sudah ada" ke jendela yang sudah tertutup.
  let areaSedangDisimpan = false, itemSedangDisimpan = false;

  async function simpanAreaBaru(){
    if(areaSedangDisimpan) return;
    const nama = document.getElementById('areaBaruInput').value.trim();
    if(!nama){ setMsg('areaBaruMsg', 'Nama area kerja wajib diisi.', true); return; }
    setMsg('areaBaruMsg', 'Menyimpan...');
    areaSedangDisimpan = true;
    try{
      const json = await authRun('apiTambahAreaKerja', nama, MASTER_AREA);
      if(json && json.ok){
        appendAreaKerjaOption(json.area);
        document.getElementById('AreaKerja').value = json.area;
        refreshItemOptions();
        closeTambahAreaModal();
        setMsg('msgInput', 'Area kerja "' + json.area + '" ditambahkan & dipilih.');
      } else {
        setMsg('areaBaruMsg', (json && json.msg) ? json.msg : 'Gagal menambah area kerja.', true);
      }
    }catch(err){
      setMsg('areaBaruMsg', 'Error: ' + (err && err.message ? err.message : err), true);
    }finally{
      areaSedangDisimpan = false;
    }
  }

  // ============================================================
  // ITEM (bergantung pada Area Kerja) + TAMBAH ITEM BARU
  // ============================================================
  /**
   * Menampilkan Item sesuai Area Kerja yang aktif dipilih (data master database,
   * MASTER_ITEMS_BY_AREA), lalu menaruh "+ Tambah Item Baru" di paling bawah. Dipanggil
   * ulang setiap Area Kerja berganti -- Item sebelumnya SELALU direset
   * (select dibangun ulang dari kosong) supaya Item dari Area Kerja lama
   * tidak pernah ikut terbawa ke Area Kerja baru.
   */
  function refreshItemOptions(){
    const area = document.getElementById('AreaKerja').value;
    const sel = document.getElementById('Item');
    sel.innerHTML = '';
    if(!area || area === ADD_NEW_VALUE){
      sel.innerHTML = '<option value="">Pilih area kerja dahulu&hellip;</option>';
      return;
    }
    sel.innerHTML = '<option value="">Pilih item&hellip;</option>';
    (MASTER_ITEMS_BY_AREA[area] || []).forEach(it => {
      const opt = document.createElement('option');
      opt.value = it; opt.innerText = it;
      sel.appendChild(opt);
    });
    appendAddNewOption('Item', '+ Tambah Item Baru');
  }

  function handleItemChange(event){
    const sel = document.getElementById('Item');
    if(sel.value === ADD_NEW_VALUE){
      // Cegah event change memicu listener scroll global.
      if(event && typeof event.stopPropagation === 'function') event.stopPropagation();
      sel.value = '';
      const area = document.getElementById('AreaKerja').value;
      if(!area){ setMsg('msgInput', 'Pilih Area Kerja terlebih dahulu sebelum menambah item.', true); return; }

      // Android menutup native select dengan event lanjutan setelah change.
      // Jeda pendek saja (0 ms) masih memungkinkan event penutup itu berjalan
      // setelah modal tampil. Tunda pembukaan sampai picker benar-benar selesai.
      window.setTimeout(function(){
        const page = document.getElementById('page-input');
        const modal = document.getElementById('itemModalBg');
        if(!page || !page.classList.contains('active') || !modal || !page.contains(modal)) return;
        openTambahItemModal();
      }, 450);
      return;
    }

    // Posisi tombol Simpan ditangani terpusat oleh event change/focusin.
  }

  function openTambahItemModal(){
    const area = document.getElementById('AreaKerja').value;
    const input = document.getElementById('itemBaruInput');
    document.getElementById('itemBaruAreaLabel').innerText = area || '-';
    input.value = '';
    hideItemSimilarityPanel_();
    setMsg('itemBaruMsg', '');
    document.getElementById('itemModalBg').classList.add('show');
    // Live suggestions appear while typing; saving still runs the authoritative backend check.
    if(input && !input.dataset.liveSimilarityBound){
      input.addEventListener('input', renderLiveItemSuggestions_);
      input.dataset.liveSimilarityBound = '1';
    }
    renderLiveItemSuggestions_();
  }
  function closeTambahItemModal(){
    document.getElementById('itemModalBg').classList.remove('show');
    const sel = document.getElementById('Item');
    if(sel.value === ADD_NEW_VALUE) sel.value = '';
  }
  let _itemSimilarityCandidates = [];
  const esc = escapeHtml;
  function itemSimilarityPanel_(){
    const input=document.getElementById('itemBaruInput');
    if(!input)return null;
    let panel=document.getElementById('itemSimilarityCandidates');
    if(!panel){
      panel=document.createElement('div');panel.id='itemSimilarityCandidates';panel.hidden=true;
      input.insertAdjacentElement('afterend',panel);
    }
    return panel;
  }
  function hideItemSimilarityPanel_(){
    const p=document.getElementById('itemSimilarityCandidates');if(p){p.hidden=true;p.innerHTML='';}
    _itemSimilarityCandidates=[];
  }
  function normalizeLiveItem_(value){
    return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('id').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
  }
  function liveLevenshteinScore_(a,b){
    if(a===b)return 1;
    if(!a.length||!b.length)return 0;
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const cur=[i];
      for(let j=1;j<=b.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      prev=cur;
    }
    return 1-prev[b.length]/Math.max(a.length,b.length,1);
  }
  function renderLiveItemSuggestions_(){
    const input=document.getElementById('itemBaruInput');
    const areaEl=document.getElementById('AreaKerja');
    if(!input||!areaEl)return;
    const raw=String(input.value||'').trim(),query=normalizeLiveItem_(raw);
    const p=itemSimilarityPanel_();
    if(!p)return;
    if(query.length<2){p.hidden=true;p.innerHTML='';return;}
    const area=areaEl.value;
    // GLOBAL duplicate guard: compare against every work area, not only the selected area.
    const globalItems=[];
    for(const [areaName,items] of Object.entries(MASTER_ITEMS_BY_AREA||{})){
      for(const value of (items||[]))globalItems.push({name:String(value||'').trim(),area:String(areaName||'')});
    }
    const uniqueByName=new Map();
    for(const row of globalItems){
      const name=String(row.name||'').trim(),norm=normalizeLiveItem_(name);
      if(!name||!norm)continue;
      if(!uniqueByName.has(norm))uniqueByName.set(norm,{name,areas:[]});
      const entry=uniqueByName.get(norm);
      if(row.area&&!entry.areas.includes(row.area))entry.areas.push(row.area);
    }
    const unique=[],tokens=new Set(query.split(' ').filter(Boolean));
    for(const [norm,row] of uniqueByName.entries()){
      const other=new Set(norm.split(' ').filter(Boolean));
      let overlap=0;for(const token of tokens)if(other.has(token))overlap++;
      const tokenScore=tokens.size&&other.size?overlap/(tokens.size+other.size-overlap):0;
      const score=Math.max(liveLevenshteinScore_(query,norm),tokenScore);
      const isPrefix=norm.includes(query)||query.includes(norm);
      if(norm===query||isPrefix||score>=0.58||tokenScore>=0.5)unique.push({name:row.name,areas:row.areas,score:norm===query?1:score,exact:norm===query});
    }
    unique.sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score||a.name.localeCompare(b.name,'id'));
    const candidates=unique.slice(0,8);
    if(!candidates.length){
      p.hidden=false;
      p.innerHTML='<div class="mirip-judul-ringan">Belum ditemukan item yang sama atau mirip di semua area kerja. Anda dapat melanjutkan mengetik; pemeriksaan akhir dilakukan saat Simpan.</div>';
      return;
    }
    p.innerHTML='<div class="mirip-judul">Item yang sama atau hampir sama — pilih jika sesuai:</div>'+
      '<div class="mirip-daftar">'+candidates.map((x,i)=>'<div class="mirip-kartu mirip-kartu-pilih" data-live-item-card="'+i+'" role="button" tabindex="0"><span>'+esc(x.name)+(x.exact?' <small>(sama persis)</small>':' <small class="mirip-skor">('+Math.round(x.score*100)+'% kemiripan)</small>')+'</span><button type="button" data-live-item-index="'+i+'" class="btn mirip-pilih">Pilih</button></div>').join('')+'</div>'+
      '<div class="mirip-catatan-kecil">Jika spesifikasi berbeda, lanjutkan mengetik nama lengkap lalu tekan Simpan untuk item baru.</div>';
    p.hidden=false;
    const chooseExisting=(index)=>{
      const candidate=candidates[index];if(!candidate)return;
      const currentArea=String(document.getElementById('AreaKerja')?.value||'');
      if(!(candidate.areas||[]).includes(currentArea)){
        setMsg('itemBaruMsg',(candidate.exact?'ITEM SUDAH TERDAFTAR':'ITEM SERUPA DITEMUKAN')+' di lokasi: '+(candidate.areas||[]).join(', ')+'. Item lintas area tidak dapat dipilih sebagai item area ini. Pastikan bukan data duplikat.',true);
        return;
      }
      const sel=document.getElementById('Item');
      if(sel){refreshItemOptions();sel.value=candidate.name;}
      closeTambahItemModal();
      hideItemSimilarityPanel_();
      setMsg('msgInput','Item yang sudah ada dipilih: "'+candidate.name+'".');
    };
    p.querySelectorAll('[data-live-item-index]').forEach(btn=>btn.addEventListener('click',()=>chooseExisting(Number(btn.getAttribute('data-live-item-index')))));
    p.querySelectorAll('[data-live-item-card]').forEach(card=>{
      card.addEventListener('click',event=>{if(event.target.closest('button'))return;chooseExisting(Number(card.getAttribute('data-live-item-card')));});
      card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();chooseExisting(Number(card.getAttribute('data-live-item-card')));}});
    });
  }
  function showItemSimilarityPanel_(candidates,area,nama,exact=false){
    const p=itemSimilarityPanel_();if(!p)return;
    _itemSimilarityCandidates=Array.isArray(candidates)?candidates:[];
    const currentArea=String(document.getElementById('AreaKerja')?.value||'');
    p.innerHTML='<div class="mirip-judul">Ditemukan item yang sama atau mirip secara global. Periksa lokasi sebelum melanjutkan:</div>'+
      '<div class="mirip-daftar" id="itemSimilarityList">'+_itemSimilarityCandidates.map((x,i)=>{const sameArea=String(x.area||'')===currentArea;return '<div class="mirip-kartu"><span>'+esc(x.name)+' <small class="mirip-skor">('+Math.round(Number(x.score||0)*100)+'% mirip)</small><br><small>Lokasi: '+esc(x.area||'Tidak diketahui')+'</small></span><button type="button" data-similar-index="'+i+'" class="btn mirip-gunakan" '+(sameArea?'':'disabled')+'>'+(sameArea?'Gunakan item ini':'Terdaftar di area lain')+'</button></div>';}).join('')+'</div>'+
      (exact?'':'<div class="mirip-catatan">Jika kandidat berbeda spesifikasi, lanjutkan hanya setelah dipastikan bukan item yang sama.</div><button type="button" id="itemSimilarityContinue" class="btn mirip-lanjut">Kandidat berbeda spesifikasi — lanjutkan</button>');
    p.hidden=false;
    p.querySelectorAll('[data-similar-index]').forEach(btn=>btn.addEventListener('click',()=>{
      const x=_itemSimilarityCandidates[Number(btn.getAttribute('data-similar-index'))];if(!x)return;
      const sel=document.getElementById('Item');if(sel){refreshItemOptions();sel.value=x.name;}
      closeTambahItemModal();setMsg('msgInput','Menggunakan item yang sudah ada: "'+x.name+'".');
      hideItemSimilarityPanel_();
    }));
    const go=p.querySelector('#itemSimilarityContinue');if(go)go.addEventListener('click',()=>simpanItemBaru(true));
  }
  async function simpanItemBaru(allowSimilar=false){
    if(itemSedangDisimpan) return;
    const area = document.getElementById('AreaKerja').value;
    const nama = document.getElementById('itemBaruInput').value.trim();
    if(!area){ setMsg('itemBaruMsg', 'Area kerja wajib dipilih.', true); return; }
    if(!nama){ setMsg('itemBaruMsg', 'Nama item wajib diisi.', true); return; }
    setMsg('itemBaruMsg', allowSimilar?'Memeriksa ulang dan menambahkan...':'Memeriksa item yang sama atau mirip...');
    itemSedangDisimpan = true;
    try{
      const existingForArea = MASTER_ITEMS_BY_AREA[area] || [];
      const json = await authRun('apiTambahItem', area, nama, existingForArea, allowSimilar);
      if(json && json.ok){
        hideItemSimilarityPanel_();
        tambahItemMaster_(area, json.item);
        refreshItemOptions();
        document.getElementById('Item').value = json.item;
        closeTambahItemModal();
        setMsg('msgInput', 'Item "' + json.item + '" ditambahkan dan dipilih. Ka IPSRS dapat melakukan pemeriksaan setelahnya.');
      } else if(json && (json.needs_choice || json.exact) && Array.isArray(json.candidates) && json.candidates.length){
        showItemSimilarityPanel_(json.candidates,area,nama,!!json.exact);
        setMsg('itemBaruMsg',json.exact?'Nama item sudah ada. Gunakan item yang ditampilkan; item duplikat tidak dibuat.':'Ada '+json.candidates.length+' kandidat mirip. Pilih yang sudah ada atau pastikan kandidat tidak sesuai.',true);
      } else {
        setMsg('itemBaruMsg', (json && json.msg) ? json.msg : 'Gagal menambah item.', true);
      }
    }catch(err){
      setMsg('itemBaruMsg', 'Error: ' + (err && err.message ? err.message : err), true);
    }finally{
      itemSedangDisimpan = false;
    }
  }

})();
