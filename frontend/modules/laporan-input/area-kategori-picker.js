// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.syncAreaKerjaPicker_ = syncAreaKerjaPicker_;
  window.buildAreaKerjaPicker_ = buildAreaKerjaPicker_;
  window.closeAreaItemPicker_ = closeAreaItemPicker_;
  window.populateStaticSelects = populateStaticSelects;
  window.loadMasterDataFromSupabase = loadMasterDataFromSupabase;
  window.loadItemKustomAll = loadItemKustomAll;
  window.appendAddNewOption = appendAddNewOption;
  window.appendAreaKerjaOption = appendAreaKerjaOption;
/*
 * Modul FORM INPUT: pemilih Area Kerja dan Kategori, pemuatan master data dari Supabase.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
  // ============================================================
  // KATEGORI / AREA / ITEM
  // Nilai disimpan di <select> native (Kategori, AreaKerja, Item) yang diisi dari data master database.
  // Pilihan "+ Tambah ... Baru" hanya ada di AreaKerja dan Item (kategori baku dikunci).
  // FilterKategori/FilterArea (penyaring Daftar Laporan) tidak diberi pilihan tambah.
  // Gaya pemilih Area dan Item: modules/laporan-input/laporan-input.css (bagian akhir).
  // ============================================================
  // Urutan Area Kerja dinamis berdasarkan bidang petugas.
  // Master Supabase tetap menjadi sumber data; sort_order database tidak diubah.
  function getPrioritizedAreaList_(areas){
    const list=Array.isArray(areas)?areas.slice():[];
    const bidang=String(CURRENT_SESSION?.bidang||'').trim().toLowerCase();
    if(!bidang) return list;

    let isMine;
    if(bidang==='me'){
      isMine=name => /^m\.e\b/i.test(String(name||'').trim());
    }else if(bidang==='sipil'){
      isMine=name => /^sipil\b/i.test(String(name||'').trim());
    }else if(bidang==='elektromedik'){
      isMine=name => /^elektromedik\b/i.test(String(name||'').trim());
    }else if(bidang==='kesling'){
      isMine=name => /^kesling\b/i.test(String(name||'').trim());
    }else{
      // Workshop dan bidang lain belum mempunyai awalan Area Kerja khusus di master;
      // jangan memindahkan area secara asumsi.
      return list;
    }

    return list.filter(isMine).concat(list.filter(a=>!isMine(a)));
  }

  // ============================================================
  // AREA KERJA — grouped accordion picker
  // Native #AreaKerja tetap dipertahankan sebagai sumber nilai/validasi.
  // UI pilihan menggunakan group collapse agar daftar panjang tidak memenuhi HP.
  // ============================================================
  function getAreaKerjaGroup_(name){
    const n=String(name||'').trim();
    if(/^m\.e\b/i.test(n)) return 'M.E.';
    if(/^sipil\b/i.test(n)) return 'SIPIL';
    if(/^elektromedik\b/i.test(n)) return 'ELEKTROMEDIK';
    if(/^kesling\b/i.test(n)) return 'KESLING';
    // Normalisasi nama agar variasi spasi/tanda baca dari master data tidak
    // membuat area utilitas jatuh ke kelompok generik LAINNYA.
    const compact=n.toLowerCase().replace(/[^a-z0-9]/g,'');
    if(compact.includes('ceklistutilitas') || compact.includes('ceklistmeutiliti')) return 'CEK LIST UTILITAS';
    // Administrasi IPSRS menjadi tombol area tersendiri tepat setelah Cek List Utilitas.
    if(compact === 'administrasiipsrs') return 'ADMINISTRASI IPSRS';
    // Rapat/Pertemuan adalah tombol kelompok tersendiri.
    if(compact === 'rapatpertemuan') return 'RAPAT/PERTEMUAN';
    // Area panel LVMDV pada master data adalah kelompok cek list LVMDP.
    // Pisahkan dari LAINNYA agar sesuai pengelompokan operasional.
    if(compact.includes('arearuangpanellvmdvlantai1') || compact.includes('ceklistlvmdp')) return 'CEK LIST LVMDP';
    if(/^kitchen\b/i.test(n)) return 'KITCHEN / DAPUR';
    // Kelompok UMUM / LAINNYA digabung ke kelompok LAINNYA.
    return 'LAINNYA';
  }

  // Kelompok yang judulnya langsung menampilkan item (tanpa subkelompok).
  const DIRECT_AREA_GROUPS_=['CEK LIST UTILITAS','ADMINISTRASI IPSRS','RAPAT/PERTEMUAN'];

  function getAreaKerjaGroupOrder_(){
    const bidang=String(CURRENT_SESSION?.bidang||'').trim().toLowerCase();
    const mine=bidang==='me'?'M.E.':bidang==='sipil'?'SIPIL':bidang==='elektromedik'?'ELEKTROMEDIK':bidang==='kesling'?'KESLING':null;
    const base=['M.E.','SIPIL','ELEKTROMEDIK','KESLING','CEK LIST UTILITAS','ADMINISTRASI IPSRS','RAPAT/PERTEMUAN','CEK LIST LVMDP','KITCHEN / DAPUR','LAINNYA'];
    return mine ? [mine,...base.filter(x=>x!==mine)] : base;
  }

  function syncAreaKerjaPicker_(){
    const sel=document.getElementById('AreaKerja');
    const picker=document.getElementById('areaKerjaPicker');
    if(!sel || !picker) return;
    const label=picker.querySelector('.area-picker-value');
    const value=String(sel.value||'').trim();
    if(label) label.textContent=value || 'Pilih area kerja…';
    picker.querySelectorAll('.area-picker-option').forEach(btn=>{
      btn.classList.toggle('is-selected',btn.dataset.value===value);
      btn.setAttribute('aria-selected',btn.dataset.value===value?'true':'false');
    });
  }

  function buildAreaKerjaPicker_(){
    const sel=document.getElementById('AreaKerja');
    const picker=document.getElementById('areaKerjaPicker');
    if(!sel || !picker) return;
    picker.innerHTML='';
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='area-picker-trigger';
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-expanded','false');
    trigger.innerHTML='<span class="area-picker-value">Pilih area kerja…</span><span class="area-picker-chevron">⌄</span>';
    picker.appendChild(trigger);

    // Area yang sedang dilihat disimpan di bg.dataset.browsingArea; hanya memilih item yang mengubah AreaKerja.

    let bg=document.getElementById('areaItemPickerModalBg');
    if(!bg){
      bg=document.createElement('div');
      bg.id='areaItemPickerModalBg';
      bg.className='area-item-picker-bg';
      bg.innerHTML='<section class="area-item-picker-modal" role="dialog" aria-modal="true" aria-labelledby="areaItemPickerTitle"><header class="area-item-picker-head"><div class="area-item-picker-head-label area-item-picker-head-area">AREA KERJA</div><button type="button" class="area-item-picker-search-toggle" aria-expanded="false">⌕ Cari Item</button><div class="area-item-picker-head-label area-item-picker-head-item">ITEM</div><button type="button" class="area-item-picker-close" aria-label="Tutup">×</button></header><div class="area-item-picker-search-panel" hidden><input type="search" class="area-item-picker-search-input" placeholder="Ketik nama item yang dicari…" aria-label="Cari item"><div class="area-item-picker-search-results" role="listbox" aria-label="Hasil pencarian item"><div class="area-item-picker-empty">Ketik nama item untuk mencari di semua area kerja.</div></div></div><div class="area-item-picker-columns"><div class="area-item-picker-side"><div class="area-item-picker-area-list"></div></div><div class="area-item-picker-side"><div class="area-item-picker-item-list"><div class="area-item-picker-empty">Pilih area kerja di kolom kiri.</div></div><button type="button" class="area-item-picker-add area-item-picker-add-item">＋  Item Baru</button></div></div></section>';
      document.body.appendChild(bg);
      bg.addEventListener('click',e=>{if(e.target===bg) closeAreaItemPicker_();});
      bg.querySelector('.area-item-picker-close').addEventListener('click',closeAreaItemPicker_);
      const searchToggle=bg.querySelector('.area-item-picker-search-toggle');
      const searchPanel=bg.querySelector('.area-item-picker-search-panel');
      const searchInput=bg.querySelector('.area-item-picker-search-input');
      const searchResults=bg.querySelector('.area-item-picker-search-results');
      function renderGlobalItemSearch_(query){
        if(!searchResults)return;
        const q=String(query||'').trim().toLocaleLowerCase('id');
        searchResults.innerHTML='';
        if(!q){searchResults.innerHTML='<div class="area-item-picker-empty">Ketik nama item untuk mencari di semua area kerja.</div>';return;}
        const allAreas=Array.from(sel.options).filter(o=>o.value&&o.value!==ADD_NEW_VALUE&&!o.disabled).map(o=>o.value);
        const matches=[];
        allAreas.forEach(areaName=>getItemsForArea_(areaName).forEach(itemName=>{
          if(itemName.toLocaleLowerCase('id').includes(q))matches.push({area:areaName,item:itemName});
        }));
        const unique=new Map();
        matches.forEach(x=>unique.set(x.area+'\\u0000'+x.item,x));
        const found=Array.from(unique.values()).sort((a,b)=>a.item.localeCompare(b.item,'id')||a.area.localeCompare(b.area,'id')).slice(0,100);
        if(!found.length){searchResults.innerHTML='<div class="area-item-picker-empty">Item tidak ditemukan. Coba kata kunci lain.</div>';return;}
        found.forEach(result=>{
          const button=document.createElement('button');button.type='button';button.className='area-item-picker-search-result';button.setAttribute('role','option');
          const name=document.createElement('strong');name.textContent=result.item;
          const areaLabel=document.createElement('span');areaLabel.textContent='Area Kerja: '+result.area;
          button.append(name,areaLabel);
          button.addEventListener('click',()=>commitAreaItem_(result.area,result.item));
          searchResults.appendChild(button);
        });
      }
      searchToggle.addEventListener('click',()=>{
        const opening=searchPanel.hidden;
        searchPanel.hidden=!opening;searchToggle.setAttribute('aria-expanded',String(opening));
        if(opening){searchInput.focus();renderGlobalItemSearch_(searchInput.value);}
      });
      searchInput.addEventListener('input',()=>renderGlobalItemSearch_(searchInput.value));
      bg.querySelector('.area-item-picker-add-item').addEventListener('click',(event)=>{
        // Hentikan bubbling agar klik tombol picker tidak ikut mengenai modal/layer di bawahnya.
        if(event && typeof event.stopPropagation==='function') event.stopPropagation();
        const currentArea=String(sel.value||'').trim();
        const activeArea=bg.querySelector('.area-item-picker-area.is-active');
        const activeGroupHead=bg.querySelector('.area-item-picker-group-head[aria-expanded="true"]');
        const activeGroupName=String(activeGroupHead?.querySelector('span')?.textContent||'').trim().toUpperCase();
        const isLainnyaGroup=activeGroupName==='LAINNYA';
        // Khusus kelompok LAINNYA, wajib memilih salah satu sub-menu secara eksplisit.
        // Jangan gunakan browsingArea atau nilai AreaKerja lama sebagai jalan pintas.
        const areaName=String(
          isLainnyaGroup
            ? (activeArea?.dataset.areaValue||'')
            : (activeArea?.dataset.areaValue || bg.dataset.browsingArea || currentArea || '')
        ).trim();
        if(!areaName){
          // Jangan menutup picker tanpa konteks area; pesan harus terlihat di dalam modal.
          const itemList=bg.querySelector('.area-item-picker-item-list');
          if(itemList){
            itemList.innerHTML='<div class="area-item-picker-empty area-item-picker-empty-error" role="status">Pilih sub-area di kolom kiri dulu, lalu tekan Item Baru.</div>';
          }
          return;
        }
        // Jangan refresh ulang select Item jika Area Kerja sebenarnya tidak berubah.
        // Ini mempertahankan item terpilih saat tombol Item Baru ditekan.
        if(String(sel.value||'').trim() !== areaName){
          sel.value=areaName;
          sel.dispatchEvent(new Event('change',{bubbles:true}));
        }
        // Validasi tujuan sebelum menutup picker agar tidak meninggalkan layar kosong.
        const page=document.getElementById('page-input');
        const modal=document.getElementById('itemModalBg');
        if(!page || !page.classList.contains('active') || !modal || !page.contains(modal)){
          console.warn('[IPSRS] Modal Tambah Item tidak dibuka', {
            pageExists:!!page,
            pageActive:!!page?.classList.contains('active'),
            modalExists:!!modal,
            modalInsideInputPage:!!(page && modal && page.contains(modal))
          });
          return;
        }

        // Tutup picker dan buka modal tujuan dalam satu event turn.
        // Browser melukis hasil akhirnya sekali, sehingga tidak ada jeda 450 ms
        // atau frame kosong yang terlihat di antara kedua modal.
        closeAreaItemPicker_();
        openTambahItemModal();
      });
    }

    // Satu-satunya cara memilih Area Kerja dan Item dari pemilih (dulu ditulis dua kali).
    // Item yang belum ada di select disisipkan sebelum pilihan "+ Tambah" bila ada.
    function commitAreaItem_(area,itemName){
      sel.value=area;
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      const itemSel=document.getElementById('Item');
      if(itemSel){
        if(!Array.from(itemSel.options).some(o=>o.value===itemName)) insertOptionBeforeAddNew(itemSel,itemName,itemName);
        itemSel.value=itemName;
        itemSel.dispatchEvent(new Event('input',{bubbles:true}));
        itemSel.dispatchEvent(new Event('change',{bubbles:true}));
      }
      syncAreaKerjaPicker_();
      closeAreaItemPicker_();
    }

    function getItemsForArea_(area){
      const master=MASTER_ITEMS_BY_AREA[area]||[];
      const custom=CUSTOM_ITEMS_BY_AREA[area]||[];
      return Array.from(new Set(master.concat(custom).map(x=>String(x||'').trim()).filter(Boolean)));
    }

    function renderItems_(area){
      const list=bg.querySelector('.area-item-picker-item-list');
      if(!list) return;
      list.innerHTML='';
      // Reset scroll di dalam renderer agar setiap render Area Kerja mulai dari atas.
      list.scrollTop=0;
      if(typeof list.scrollTo==='function') list.scrollTo({top:0,left:0,behavior:'auto'});
      const items=getItemsForArea_(area);
      if(!items.length){
        const empty=document.createElement('div');
        empty.className='area-item-picker-empty';
        empty.textContent='Belum ada item untuk area ini. Pilih area lain atau tambahkan item melalui form.';
        list.appendChild(empty);
        return;
      }
      items.forEach(itemName=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='area-item-picker-item';
        const label=document.createElement('span');
        label.textContent=itemName;
        // Seluruh kotak item dapat diklik untuk memilih item; tanpa panah
        // navigasi karena klik tidak membuka dropdown/modal lanjutan.
        btn.append(label);
        btn.addEventListener('click',()=>commitAreaItem_(area,itemName));
        list.appendChild(btn);
      });
    }

    function renderAreas_(){
      const list=bg.querySelector('.area-item-picker-area-list');
      const itemList=bg.querySelector('.area-item-picker-item-list');
      if(!list || !itemList) return;
      list.innerHTML='';
      itemList.innerHTML='<div class="area-item-picker-empty">Pilih kelompok dan area kerja di kolom kiri.</div>';
      const areas=Array.from(sel.options)
        .filter(o=>o.value && o.value!==ADD_NEW_VALUE && !o.disabled)
        .map(o=>o.value);
      const groups=new Map();
      areas.forEach(area=>{
        const groupName=getAreaKerjaGroup_(area);
        if(!groups.has(groupName)) groups.set(groupName,[]);
        groups.get(groupName).push(area);
      });
      const groupOrder=getAreaKerjaGroupOrder_();
      const orderedGroups=Array.from(groups.keys()).sort((a,b)=>{
        const ai=groupOrder.indexOf(a), bi=groupOrder.indexOf(b);
        return (ai<0?999:ai)-(bi<0?999:bi) || a.localeCompare(b,'id');
      });
      orderedGroups.forEach(groupName=>{
        const group=document.createElement('div');
        group.className='area-item-picker-group';
        const head=document.createElement('button');
        head.type='button';
        head.className='area-item-picker-group-head';
        head.setAttribute('aria-expanded','false');
        const title=document.createElement('span');
        title.textContent=groupName==='RAPAT/PERTEMUAN' ? 'Rapat/Pertemuan' : groupName;
        const isDirectAreaGroup=DIRECT_AREA_GROUPS_.includes(groupName);
        if(!isDirectAreaGroup){
          const plus=document.createElement('span');
          plus.className='area-item-picker-plus';
          plus.textContent='+';
          plus.setAttribute('aria-hidden','true');
          head.append(title,plus);
        }else{
          // Area khusus ini langsung menampilkan item saat judul diklik.
          head.classList.add('area-item-picker-group-head-direct');
          head.append(title);
        }
        const body=document.createElement('div');
        body.className='area-item-picker-group-body';
        body.hidden=true;
        const areaButtons=[];
        groups.get(groupName).forEach(area=>{
          // Area master bernama LAINNYA ditangani oleh judul kelompok LAINNYA,
          // agar tidak tampil dua kali. Item asli tetap dimuat saat judul diklik.
          if(groupName==='LAINNYA' && String(area).trim().toUpperCase()==='LAINNYA') return;
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='area-item-picker-area';
          btn.dataset.areaValue=area;
          btn.setAttribute('aria-pressed','false');
          const name=document.createElement('span');
          name.className='area-item-picker-area-name';
          const areaParts=String(area).trim().match(/^(.+?)\s+(\([^()]*\))$/);
          if(areaParts){
            const mainName=document.createElement('span');
            mainName.textContent=areaParts[1];
            const detail=document.createElement('span');
            detail.className='area-item-picker-area-detail';
            detail.textContent=areaParts[2];
            name.append(mainName,detail);
          }else{
            name.textContent=area;
          }
          const count=document.createElement('span');
          count.className='area-item-picker-count';
          count.textContent=String(getItemsForArea_(area).length);
          btn.append(name,count);
          btn.addEventListener('click',()=>{
            bg.dataset.browsingArea = area;
            list.querySelectorAll('.area-item-picker-area').forEach(x=>{
              const active=x===btn;
              x.classList.toggle('is-active',active);
              x.setAttribute('aria-pressed',active?'true':'false');
            });
            renderItems_(area);
            itemList.scrollTop=0;
            if(typeof itemList.scrollTo==='function') itemList.scrollTo({top:0,left:0,behavior:'auto'});
            requestAnimationFrame(()=>{
              itemList.scrollTop=0;
              if(typeof itemList.scrollTo==='function') itemList.scrollTo({top:0,left:0,behavior:'auto'});
            });
          });
          body.appendChild(btn);
          areaButtons.push(btn);
        });
        const scrollGroupToTop=()=>requestAnimationFrame(()=>{
          // Posisikan kelompok yang baru diklik di bagian atas area scroll,
          // agar daftar area langsung terlihat tanpa pengguna menggulir manual.
          const listRect=list.getBoundingClientRect();
          const groupRect=group.getBoundingClientRect();
          list.scrollTop += groupRect.top-listRect.top;
        });
        head.addEventListener('click',()=>{
          // Kelompok langsung (DIRECT_AREA_GROUPS_): klik judul langsung memuat
          // item di kanan, tanpa subkelompok dan tanpa ikon tambah.
          if(isDirectAreaGroup){
            list.querySelectorAll('.area-item-picker-group').forEach(otherGroup=>{
              const otherHead=otherGroup.querySelector('.area-item-picker-group-head');
              const otherBody=otherGroup.querySelector('.area-item-picker-group-body');
              const otherPlus=otherGroup.querySelector('.area-item-picker-plus');
              if(otherBody) otherBody.hidden=true;
              if(otherHead) otherHead.setAttribute('aria-expanded','false');
              if(otherPlus) otherPlus.textContent='+';
              if(otherHead) otherHead.classList.remove('is-direct-active');
            });
            head.classList.add('is-direct-active');
            head.setAttribute('aria-expanded','true');
            const directArea=groups.get(groupName).find(area =>
              groupName==='RAPAT/PERTEMUAN'
                ? String(area).trim().toLowerCase()==='rapat/pertemuan'
                : groupName==='ADMINISTRASI IPSRS'
                  ? String(area).trim().toLowerCase()==='administrasi ipsrs'
                  : true
            );
            if(directArea){
              // Open the group for browsing only; do not commit AreaKerja yet.
              bg.dataset.browsingArea = directArea;
              renderItems_(directArea);
            }
            scrollGroupToTop();
            return;
          }
          const willOpen=body.hidden;
          // Judul LAINNYA juga menjadi akses langsung ke area master LAINNYA.
          // Area itu tidak ditampilkan lagi sebagai subkelompok duplikat.
          if(groupName==='LAINNYA'){
            // LAINNYA hanya membuka daftar sub-menu. Judul kelompok bukan pilihan
            // Area Kerja dan tidak boleh otomatis memuat item atau mengaktifkan tambah item.
            bg.dataset.browsingArea = '';
            list.querySelectorAll('.area-item-picker-area').forEach(areaButton=>{
              areaButton.classList.remove('is-active');
              areaButton.setAttribute('aria-pressed','false');
            });
            itemList.innerHTML='<div class="area-item-picker-empty">Pilih sub-menu LAINNYA di kolom kiri untuk menampilkan item.</div>';
          }
          // Accordion tunggal: saat kelompok baru dibuka, tutup semua kelompok lain.
          list.querySelectorAll('.area-item-picker-group').forEach(otherGroup=>{
            const otherHead=otherGroup.querySelector('.area-item-picker-group-head');
            const otherBody=otherGroup.querySelector('.area-item-picker-group-body');
            const otherPlus=otherGroup.querySelector('.area-item-picker-plus');
            if(!otherHead || !otherBody) return;
            const isCurrent=otherGroup===group;
            otherBody.hidden=isCurrent ? !willOpen : true;
            otherHead.setAttribute('aria-expanded',isCurrent && willOpen ? 'true' : 'false');
            otherHead.classList.remove('is-direct-active');
            if(otherPlus) otherPlus.textContent=isCurrent && willOpen ? '−' : '+';
          });
          scrollGroupToTop();
        });
        group.append(head,body);
        list.appendChild(group);
      });
    }

    function open_(){
      // Reset temporary browsing to the currently committed form value.
      bg.dataset.browsingArea = String(sel.value || '').trim();
      renderAreas_();
      bg.classList.add('show');
      trigger.setAttribute('aria-expanded','true');
      document.body.classList.add('area-picker-open');
    }
    trigger.addEventListener('click',open_);
    syncAreaKerjaPicker_();
  }

  // Expose picker builder for deterministic UI initialization and regression testing.
  window.buildAreaKerjaPicker_ = buildAreaKerjaPicker_;

  function closeAreaItemPicker_(){
    const bg=document.getElementById('areaItemPickerModalBg');
    if(bg) bg.classList.remove('show');
    const trigger=document.querySelector('#areaKerjaPicker .area-picker-trigger');
    if(trigger) trigger.setAttribute('aria-expanded','false');
    document.body.classList.remove('area-picker-open');
    syncAreaKerjaPicker_();
    if(typeof window.__ipsrsSyncFieldColors === 'function') window.__ipsrsSyncFieldColors();
  }

  // Mengisi select Kategori (Form Input) dan FilterKategori (Daftar Laporan) dari data master database.
  // Pilihan di Form Input dilakukan lewat jendela Kategori (modules/kategori/kategori-modal.js);
  // select native tetap menjadi sumber nilai/validasi.
  function rebuildKategoriSelects_(selectedKategori='', selectedFilterKategori=''){
    const sel=document.getElementById('Kategori');
    const filter=document.getElementById('FilterKategori');

    // Satu sumber: daftar kategori baku dari data master (urutan sort_order database).
    // Detail PEMELIHARAAN/PERBAIKAN dipilih lewat jendela Kategori dan ditambahkan sebagai pilihan saat dipilih.
    const formValues=Array.isArray(MASTER_KATEGORI) ? MASTER_KATEGORI : [];

    if(sel){
      sel.innerHTML='';
      const placeholder=document.createElement('option');
      placeholder.value='';
      placeholder.textContent='Pilih kategori...';
      sel.appendChild(placeholder);
      formValues.forEach(value=>{
        const opt=document.createElement('option');
        opt.value=value;
        opt.textContent=value;
        sel.appendChild(opt);
      });
      if(selectedKategori && Array.from(sel.options).some(o=>o.value===selectedKategori)){
        sel.value=selectedKategori;
      }
    }

    if(filter){
      filter.innerHTML='';
      const placeholder=document.createElement('option');
      placeholder.value='';
      placeholder.textContent='Semua Kategori';
      filter.appendChild(placeholder);
      const values=Array.isArray(MASTER_KATEGORI) ? MASTER_KATEGORI : [];
      values.forEach(value=>{
        const name=String(value||'').trim();
        if(!name || Array.from(filter.options).some(o=>o.value===name)) return;
        const opt=document.createElement('option');
        opt.value=name;
        opt.textContent=name;
        filter.appendChild(opt);
      });
      if(selectedFilterKategori && Array.from(filter.options).some(o=>o.value===selectedFilterKategori)){
        filter.value=selectedFilterKategori;
      }
    }
  }

  function populateStaticSelects(){
    // Master Area, Item, dan Kategori memakai Supabase setelah berhasil
    // dimuat. STATIC_* hanya fallback awal bila API master belum tersedia.
    rebuildKategoriSelects_();
    const areaTargets = ['AreaKerja','FilterArea'];
    areaTargets.forEach(id => {
      const sel = document.getElementById(id);
      const areasForDisplay = id === 'AreaKerja'
        ? getPrioritizedAreaList_(MASTER_AREA)
        : MASTER_AREA;
      areasForDisplay.forEach(a => {
        const opt = document.createElement('option');
        opt.value = a; opt.innerText = a;
        sel.appendChild(opt);
      });
      if(id==='AreaKerja') buildAreaKerjaPicker_();
    });

    const bidangSel = document.getElementById('FilterBidang');
    BIDANG_LIST.forEach(b => {
      const opt = document.createElement('option');
      opt.value = b; opt.innerText = b;
      bidangSel.appendChild(opt);
    });
    // Dropdown "Shift" dihapus dari HTML (P1 §3.6); tidak ada lagi elemen
    // #FilterShift untuk diisi di sini.

    const monBidangSel = document.getElementById('MonFilterBidang');
    BIDANG_LIST.forEach(b => {
      const opt = document.createElement('option');
      opt.value = b; opt.innerText = b;
      monBidangSel.appendChild(opt);
    });
    // Dropdown "Shift" pada Monitoring dihapus dari HTML (P1 §3.6); tidak ada
    // lagi elemen #MonFilterShift untuk diisi di sini.
  }
  /**
   * MASTER DATA SUPABASE
   * Supabase adalah sumber kebenaran untuk AREA dan ITEM.
   * Satu request mengambil seluruh master aktif sehingga perubahan nama,
   * penambahan, nonaktif, dan perubahan parent langsung diikuti frontend.
   */
  // Prevent stale STATIC_* fallback data from remaining selectable when the
  // authoritative Supabase master-data request fails or returns an incomplete payload.
  function invalidateMasterDataFallback_(){
    MASTER_AREA = [];
    MASTER_ITEMS_BY_AREA = {};
    MASTER_KATEGORI = [];
    MASTER_DATA_LOADED = false;
    ['Kategori','FilterKategori','AreaKerja','FilterArea','Item'].forEach(id=>{
      const sel=document.getElementById(id);
      if(!sel) return;
      const addNew=Array.from(sel.options).find(o=>o.value===ADD_NEW_VALUE);
      sel.innerHTML='';
      const empty=document.createElement('option');
      empty.value='';
      empty.textContent='Data master belum tersedia';
      sel.appendChild(empty);
      if(addNew) sel.appendChild(addNew);
    });
    try{ buildAreaKerjaPicker_(); syncAreaKerjaPicker_(); }catch(_e){}
    try{ refreshItemOptions(); }catch(_e){}
  }

  async function loadMasterDataFromSupabase(){
    try{
      const json = await authRun('apiGetMasterData');
      if(!json || !json.ok || !json.data){ invalidateMasterDataFallback_(); return false; }
      const areas = Array.isArray(json.data.areas) ? json.data.areas : [];
      const items = json.data.items && typeof json.data.items === 'object' ? json.data.items : {};
      const kategori = Array.isArray(json.data.kategori) ? json.data.kategori : [];
      if(!kategori.length || !areas.length || !Object.keys(items).length){
        invalidateMasterDataFallback_();
        console.error('[IPSRS_MASTER_DATA_INCOMPLETE]', { kategori:kategori.length, areas:areas.length, itemGroups:Object.keys(items).length });
        return false;
      }
      if(kategori.length){
        MASTER_KATEGORI = kategori
          .map(x => ({
            name: String(x.name || '').trim(),
            sort_order: Number(x.sort_order ?? 999999),
            id: Number(x.id ?? 0)
          }))
          .filter(x => x.name)
          .sort((a,b) => a.sort_order - b.sort_order || a.id - b.id)
          .map(x => x.name);
      }
      if(areas.length){
        // Urutan master HARUS mengikuti sort_order Supabase.
        // Jangan mengandalkan urutan object/response API.
        MASTER_AREA = areas
          .map(x => ({
            name: String(x.name || '').trim(),
            sort_order: Number(x.sort_order ?? 999999),
            id: Number(x.id ?? 0)
          }))
          .filter(x => x.name)
          .sort((a,b) => a.sort_order - b.sort_order || a.id - b.id)
          .map(x => x.name);
      }
      MASTER_ITEMS_BY_AREA = {};
      Object.keys(items).forEach(area => {
        MASTER_ITEMS_BY_AREA[area] = (Array.isArray(items[area]) ? items[area] : [])
          .map(x => String(x || '').trim()).filter(Boolean);
      });
      MASTER_DATA_LOADED = true;

      const currentKategori = document.getElementById('Kategori')?.value || '';
      const currentFilterKategori = document.getElementById('FilterKategori')?.value || '';
      const currentArea = document.getElementById('AreaKerja')?.value || '';
      const currentFilterArea = document.getElementById('FilterArea')?.value || '';
      ['AreaKerja','FilterArea'].forEach(id => {
        const sel = document.getElementById(id);
        if(!sel) return;
        const addNew = Array.from(sel.options).find(o => o.value === ADD_NEW_VALUE);
        sel.innerHTML = '';
        const areasForDisplay = id === 'AreaKerja'
          ? getPrioritizedAreaList_(MASTER_AREA)
          : MASTER_AREA;
        areasForDisplay.forEach(a => {
          const opt = document.createElement('option');
          opt.value = a; opt.innerText = a;
          sel.appendChild(opt);
        });
        if(addNew) sel.appendChild(addNew);
        if(id==='AreaKerja') buildAreaKerjaPicker_();
      });
      rebuildKategoriSelects_(currentKategori, currentFilterKategori);
      setInputSelectValue('AreaKerja', currentArea);
      setInputSelectValue('FilterArea', currentFilterArea);
      syncAreaKerjaPicker_();

      const currentItem = document.getElementById('Item')?.value || '';
      refreshItemOptions();
      if(currentItem) setInputSelectValue('Item', currentItem);
      return true;
    }catch(e){
      // Jangan tampilkan data master cadangan lama saat Supabase gagal dimuat.
      invalidateMasterDataFallback_();
      console.error('[IPSRS_MASTER_DATA_LOAD_FAILED]', e);
      return false;
    }
  }

  /**
   * Kategori kustom (dibuat lewat option "+ Tambah Kategori Baru") disimpan
   * permanen di sheet KATEGORI_CUSTOM (lihat Reports.gs/Api.gs) supaya SEMUA
   * petugas melihatnya, bukan cuma yang menambahkan. Dipanggil sekali di
   * afterAuthReady() setelah populateStaticSelects() mengisi kategori bawaan.
   */
  async function loadKategoriKustom(){
    try{
      const json = await authRun('apiGetKategoriKustom');
      if(json && json.ok && Array.isArray(json.kategori)){
        // Kategori kustom/legacy hanya untuk FILTER, bukan dropdown Kategori
        // pada Form Input. Form Input sekarang memakai 9 kategori induk.
        // Ini mencegah kategori lama (mis. "Buat SP3") dan kategori induk
        // yang tersimpan sebagai data kustom muncul/duplikat di Form Input.
        json.kategori.forEach(k => {
          insertOptionBeforeAddNew(document.getElementById('FilterKategori'), k, k);
        });
      }
    }catch(e){ /* gagal ambil kategori kustom bukan error fatal -- kategori bawaan tetap jalan */ }
  }

  /**
   * Area Kerja kustom (dibuat lewat option "+ Tambah Area Kerja Baru"),
   * disimpan permanen di sheet AREA_KERJA_CUSTOM. Pola sama persis dengan
   * loadKategoriKustom() di atas.
   */
  async function loadAreaKerjaKustom(){
    try{
      const json = await authRun('apiGetAreaKerjaKustom');
      if(json && json.ok && Array.isArray(json.area)){
        json.area.forEach(a => appendAreaKerjaOption(a));
      }
    }catch(e){ /* gagal ambil area kustom bukan error fatal -- area bawaan tetap jalan */ }
  }

  /**
   * Item kustom (dibuat lewat option "+ Tambah Item Baru"), dikelompokkan per
   * Area Kerja dan disimpan permanen di sheet ITEM_CUSTOM. Dimuat SEKALI ke
   * CUSTOM_ITEMS_BY_AREA (bukan per pergantian Area Kerja) supaya hemat
   * panggilan API -- refreshItemOptions() menggabungkannya dengan
   * ITEMS_BY_AREA (bawaan) tiap kali Area Kerja berganti.
   */
  async function loadItemKustomAll(){
    try{
      const json = await authRun('apiGetItemKustom');
      if(json && json.ok && json.items && typeof json.items === 'object'){
        CUSTOM_ITEMS_BY_AREA = json.items;
      }
    }catch(e){ /* gagal ambil item kustom bukan error fatal -- item bawaan tetap jalan */ }
  }

  /**
   * Sisipkan <option> baru SEBELUM option "+ Tambah ... Baru" (kalau ada),
   * supaya option tambah itu SELALU tetap berada paling bawah dropdown --
   * baik saat memuat data awal (populateStaticSelects -> load*Kustom ->
   * appendAddNewOption) maupun saat menambah satu kategori/area/item baru
   * di tengah sesi (lewat modal). Kalau select belum punya option "+ Tambah
   * ... Baru" (mis. FilterKategori/FilterArea), cukup ditambah di paling
   * bawah seperti biasa.
   */
  function insertOptionBeforeAddNew(sel, value, label){
    if(!sel) return;
    const exists = Array.from(sel.options).some(o => o.value === value);
    if(exists) return;
    const opt = document.createElement('option');
    opt.value = value; opt.innerText = label;
    const addNewOpt = Array.from(sel.options).find(o => o.value === ADD_NEW_VALUE);
    if(addNewOpt){
      const prev = addNewOpt.previousElementSibling;
      const anchor = (prev && prev.classList && prev.classList.contains('opt-separator')) ? prev : addNewOpt;
      sel.insertBefore(opt, anchor);
    } else {
      sel.appendChild(opt);
    }
  }

  /**
   * Tambahkan option separator (disabled, aman untuk native <select>) diikuti
   * option "+ Tambah ... Baru" di paling bawah select. Dipanggil SETELAH
   * seluruh data bawaan + kustom selesai dimuat, supaya urutannya benar:
   * [bawaan...] [kustom...] [separator] [+ Tambah ... Baru].
   */
  function appendAddNewOption(selectId, label){
    const sel = document.getElementById(selectId);
    if(!sel) return;
    if(Array.from(sel.options).some(o => o.value === ADD_NEW_VALUE)) return; // sudah ada, jangan dobel
    const sep = document.createElement('option');
    sep.disabled = true;
    sep.className = 'opt-separator';
    sep.innerText = '\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500';
    sel.appendChild(sep);
    const opt = document.createElement('option');
    opt.value = ADD_NEW_VALUE;
    opt.className = 'opt-add-new';
    opt.innerText = label;
    sel.appendChild(opt);
  }

  function appendAreaKerjaOption(nama){
    ['AreaKerja','FilterArea'].forEach(id => insertOptionBeforeAddNew(document.getElementById(id), nama, nama));
  }

})();
