// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.syncAreaKerjaPicker_ = syncAreaKerjaPicker_;
  window.buildAreaKerjaPicker_ = buildAreaKerjaPicker_;
  window.closeAreaItemPicker_ = closeAreaItemPicker_;
  window.syncKategoriPicker_ = syncKategoriPicker_;
  window.populateStaticSelects = populateStaticSelects;
  window.loadMasterDataFromSupabase = loadMasterDataFromSupabase;
  window.loadItemKustomAll = loadItemKustomAll;
  window.appendAddNewOption = appendAddNewOption;
  window.appendKategoriOption = appendKategoriOption;
  window.appendAreaKerjaOption = appendAreaKerjaOption;
/*
 * Modul FORM INPUT: pemilih Area Kerja dan Kategori, pemuatan master data dari Supabase.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
  // ============================================================
  // KATEGORI / AREA / ITEM (data asli dari aplikasi lama, lihat StaticData.html)
  //
  // Kategori, Area Kerja, dan Item TETAP <select> HTML NATIVE (bukan custom
  // dropdown/combobox). Option "+ Tambah ... Baru" ditaruh sebagai <option>
  // PALING BAWAH di dalam select yang sama (Kategori, AreaKerja, Item) --
  // BUKAN tombol di luar select. Select FilterKategori/FilterArea (dipakai
  // untuk MEMFILTER daftar laporan, bukan mengisi laporan baru) TIDAK diberi
  // option tambah -- fungsinya cuma menampilkan pilihan yang sudah ada.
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
    }else if(bidang==='workshop'){
      // Workshop belum mempunyai prefix Area Kerja khusus di master.
      // Jangan memindahkan area lain secara asumsi.
      return list;
    }else{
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
    // Nama master tetap dipakai sebagai value untuk kompatibilitas data/API,
    // tetapi label field harus konsisten dengan nama yang terlihat di modal.
    const displayValue = value;
    if(label) label.textContent=displayValue || 'Pilih area kerja…';
    picker.querySelectorAll('.area-picker-option').forEach(btn=>{
      btn.classList.toggle('is-selected',btn.dataset.value===value);
      btn.setAttribute('aria-selected',btn.dataset.value===value?'true':'false');
    });
  }

  function injectAreaItemPickerStyles_(){
    if(document.getElementById('ipsrsAreaItemPickerStyles')) return;
    const style=document.createElement('style');
    style.id='ipsrsAreaItemPickerStyles';
    style.textContent=`
      .area-item-picker-bg{position:fixed;inset:0;z-index:10040;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(15,23,42,.52);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
      .area-item-picker-bg.show{display:flex}
      .area-item-picker-modal{width:min(760px,100%);max-height:min(82vh,760px);display:flex;flex-direction:column;background:#fff;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 24px 70px rgba(15,23,42,.28);overflow:hidden;color:#0f172a}
      .area-item-picker-head{display:grid;grid-template-columns:minmax(0,.9fr) auto minmax(0,1.1fr) 36px;align-items:center;gap:8px;padding:10px 18px;border-bottom:1px solid #e2e8f0}
      .area-item-picker-search-toggle{min-height:32px;padding:5px 9px;border:1px solid #93c5fd;border-radius:9px;background:#eff6ff;color:#1d4ed8;font:inherit;font-size:12px;font-weight:800;white-space:nowrap;cursor:pointer}
      .area-item-picker-search-toggle:hover,.area-item-picker-search-toggle[aria-expanded="true"]{background:#dbeafe;border-color:#60a5fa}
      .area-item-picker-search-panel{display:flex;flex-direction:column;gap:8px;padding:10px 14px;border-bottom:1px solid #e2e8f0;background:#f8fafc}
      .area-item-picker-search-panel[hidden]{display:none!important}
      .area-item-picker-search-input{width:100%;min-height:42px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#0f172a;font:inherit;font-size:14px;outline:none}
      .area-item-picker-search-input:focus{border-color:#3b82f6;box-shadow:0 0 0 2px rgba(59,130,246,.12)}
      .area-item-picker-search-results{max-height:210px;overflow:auto;display:grid;gap:6px}
      .area-item-picker-search-result{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#0f172a;text-align:left;cursor:pointer}
      .area-item-picker-search-result:hover{background:#eff6ff;border-color:#93c5fd}
      .area-item-picker-search-result strong{font-size:13px;line-height:1.35}
      .area-item-picker-search-result span{font-size:11px;color:#64748b}
      .area-item-picker-head-label{text-align:center;font-size:11px;font-weight:800;letter-spacing:.07em;color:#64748b;padding:4px 8px}
      .area-item-picker-close{width:36px;height:36px;flex:0 0 36px;border:1px solid #fecaca;border-radius:10px;background:#fef2f2;color:#dc2626;font-size:24px;font-weight:800;line-height:1;cursor:pointer}
      .area-item-picker-close:hover{background:#fee2e2;border-color:#f87171;color:#b91c1c}
      .area-item-picker-columns{display:grid;grid-template-columns:minmax(0, .9fr) minmax(0,1.1fr);min-height:260px;overflow:hidden;flex:1}
      .area-item-picker-side{min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden;padding:12px}
      .area-item-picker-area-list,.area-item-picker-item-list{min-height:0;flex:1 1 auto;overflow:auto;overscroll-behavior:contain;overflow-anchor:none}
      .area-item-picker-area-list{overflow-x:hidden;overflow-y:auto;scrollbar-width:thin;box-sizing:border-box}
      .area-item-picker-area-list .area-item-picker-group,.area-item-picker-area-list .area-item-picker-area,.area-item-picker-area-list .area-item-picker-group-head{max-width:100%;box-sizing:border-box}
      .area-item-picker-group{border-bottom:1px solid #e2e8f0;padding:0 0 5px;margin:0 0 5px}
      .area-item-picker-group-head{display:flex;width:100%;min-height:42px;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#334155;text-align:left;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
      .area-item-picker-group-head:hover{background:#f8fafc}
      .area-item-picker-group-head-direct{cursor:pointer}
      .area-item-picker-group-head-direct::after{content:'›';font-size:20px;font-weight:500;line-height:1;color:#64748b}
      .area-item-picker-group-head-direct.is-direct-active{background:#dbeafe;border-color:#3b82f6;color:#1d4ed8}
      .area-item-picker-plus{display:inline-flex;width:25px;height:25px;flex:0 0 25px;align-items:center;justify-content:center;border:1px solid #cbd5e1;border-radius:7px;color:#475569;font-size:18px;font-weight:600;line-height:1}
      .area-item-picker-group-body{padding:5px 0 0 8px}
      .area-item-picker-group-body[hidden]{display:none!important}
      .area-item-picker-add{flex:0 0 auto}
      .area-item-picker-side:first-child{background:#f8fafc;border-right:1px solid #e2e8f0}
      /* Label kolom tetap terlihat dan berada di tengah saat daftar di-scroll. */
      .area-item-picker-area,.area-item-picker-item{display:flex;width:100%;align-items:center;text-align:left;gap:8px;border:1px solid transparent;border-radius:10px;padding:11px 10px;margin:0 0 5px;background:transparent;color:#334155;font-size:13px;line-height:1.35;cursor:pointer}
      .area-item-picker-area{border:1.5px solid #cbd5e1;background:#fff;justify-content:space-between;box-shadow:0 1px 2px rgba(15,23,42,.05)}
      .area-item-picker-area-name{display:flex;flex:1 1 auto;min-width:0;flex-direction:column;white-space:normal;overflow-wrap:anywhere;word-break:normal}
      .area-item-picker-area-detail{font-weight:500}
      .area-item-picker-area.is-active .area-item-picker-area-detail{color:inherit}
      .area-item-picker-add{display:flex;width:100%;align-items:center;text-align:left;gap:8px;border:1px solid #93c5fd;border-radius:10px;padding:11px 10px;margin:8px 0 0;background:#dbeafe;color:#1d4ed8;font-size:13px;font-weight:700;line-height:1.35;cursor:pointer;box-shadow:0 1px 2px rgba(15,23,42,.06)}
      .area-item-picker-add:hover{background:#DBEAFE;border-color:#2563EB;color:#1D4ED8;box-shadow:0 0 0 2px rgba(37,99,235,.16)}
      .area-item-picker-add-item{border-color:#93c5fd;color:#1d4ed8;background:#dbeafe}
      .area-item-picker-add-item:hover{background:#DBEAFE;border-color:#2563EB;color:#1D4ED8;box-shadow:0 0 0 2px rgba(37,99,235,.16)}
      .area-item-picker-area:hover,.area-item-picker-item:hover{background:#eff6ff}
      .area-item-picker-area.is-active{background:#dbeafe;border-color:#3b82f6;color:#1d4ed8;font-weight:700;box-shadow:0 0 0 1px rgba(59,130,246,.18)}
      .area-item-picker-area .area-item-picker-count{margin-left:auto;flex:0 0 auto;color:#64748b;font-size:11px;font-weight:600}
      .area-item-picker-item{border:1.5px solid #cbd5e1;background:#fff;justify-content:space-between;box-shadow:0 1px 2px rgba(15,23,42,.05);font-size:16px}
      .area-item-picker-item:hover{border-color:#93c5fd}
      .area-item-picker-empty{padding:18px 10px;text-align:center;color:#64748b;font-size:13px;line-height:1.5}
      /* Tombol tambah harus sama dengan state area kerja terpilih (M.E. Umum). */
      .area-item-picker-add{margin-top:8px;border:1px solid #93c5fd;color:#1d4ed8;background:#dbeafe}
      .area-item-picker-add:hover{border-color:#60a5fa;color:#1d4ed8;background:#bfdbfe}
      .area-item-picker-add-item{border-color:#93c5fd;color:#1d4ed8;background:#dbeafe}
      .area-item-picker-add-item:hover{border-color:#60a5fa;color:#1d4ed8;background:#bfdbfe}
      @media(max-width:560px){.area-item-picker-bg{padding:8px}.area-item-picker-modal{max-height:86vh;border-radius:14px}.area-item-picker-head{padding:13px 14px}.area-item-picker-columns{grid-template-columns:minmax(0,.88fr) minmax(0,1.12fr);min-height:300px}.area-item-picker-side{padding:8px}.area-item-picker-area,.area-item-picker-item,.area-item-picker-add{padding:10px 8px;font-size:13px}.area-item-picker-title{font-size:16px}}
    `;
    document.head.appendChild(style);
  }

  function buildAreaKerjaPicker_(){
    const sel=document.getElementById('AreaKerja');
    const picker=document.getElementById('areaKerjaPicker');
    if(!sel || !picker) return;
    injectAreaItemPickerStyles_();
    picker.innerHTML='';
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='area-picker-trigger';
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-expanded','false');
    trigger.innerHTML='<span class="area-picker-value">Pilih area kerja…</span><span class="area-picker-chevron">⌄</span>';
    picker.appendChild(trigger);

    // Browsing an area is temporary; only choosing an item commits AreaKerja.
    let browsingArea = String(sel.value || '').trim();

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
          button.addEventListener('click',()=>{
            sel.value=result.area;sel.dispatchEvent(new Event('change',{bubbles:true}));
            const itemSel=document.getElementById('Item');
            if(itemSel){
              if(!Array.from(itemSel.options).some(o=>o.value===result.item)){
                const opt=document.createElement('option');opt.value=result.item;opt.textContent=result.item;
                itemSel.insertBefore(opt,itemSel.options.length?itemSel.options[itemSel.options.length-1]:null);
              }
              itemSel.value=result.item;itemSel.dispatchEvent(new Event('input',{bubbles:true}));itemSel.dispatchEvent(new Event('change',{bubbles:true}));
            }
            syncAreaKerjaPicker_();closeAreaItemPicker_();
          });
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
            itemList.innerHTML='<div class="area-item-picker-empty" role="status" style="color:#b91c1c;font-weight:700">Pilih sub-area di kolom kiri dulu, lalu tekan Item Baru.</div>';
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
        btn.addEventListener('click',()=>{
          sel.value=area;
          sel.dispatchEvent(new Event('change',{bubbles:true}));
          const itemSel=document.getElementById('Item');
          if(itemSel && Array.from(itemSel.options).some(o=>o.value===itemName)){
            itemSel.value=itemName;
          }else if(itemSel){
            const opt=document.createElement('option');
            opt.value=itemName;
            opt.textContent=itemName;
            itemSel.insertBefore(opt,itemSel.options.length?itemSel.options[itemSel.options.length-1]:null);
            itemSel.value=itemName;
          }
          if(itemSel){
            itemSel.dispatchEvent(new Event('input',{bubbles:true}));
            itemSel.dispatchEvent(new Event('change',{bubbles:true}));
          }
          syncAreaKerjaPicker_();
          closeAreaItemPicker_();
        });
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
        title.textContent=groupName==='CEK LIST UTILITAS' ? 'CEK LIST UTILITAS' : groupName==='RAPAT/PERTEMUAN' ? 'Rapat/Pertemuan' : groupName;
        const isChecklistUtility=groupName==='CEK LIST UTILITAS';
        const isDirectAreaGroup=isChecklistUtility || groupName==='ADMINISTRASI IPSRS' || groupName==='RAPAT/PERTEMUAN';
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
            browsingArea = area;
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
          // CEK LIST UTILITAS dan RAPAT/PERTEMUAN: klik judul langsung memuat
          // item di kanan, tanpa subkelompok dan tanpa ikon tambah.
          if(groupName==='CEK LIST UTILITAS' || groupName==='ADMINISTRASI IPSRS' || groupName==='RAPAT/PERTEMUAN'){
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
              browsingArea = directArea;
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
            browsingArea = '';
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
      browsingArea = String(sel.value || '').trim();
      bg.dataset.browsingArea = browsingArea;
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

  function syncKategoriPicker_(){
    const sel=document.getElementById('Kategori');
    const picker=document.getElementById('kategoriPicker');
    if(!sel || !picker) return;
    const label=picker.querySelector('.kategori-picker-value');
    const value=String(sel.value||'').trim();
    if(label) label.textContent=value || 'Pilih kategori…';
    picker.querySelectorAll('.kategori-picker-option').forEach(btn=>{
      const selected=btn.dataset.value===value;
      btn.classList.toggle('is-selected',selected);
      btn.setAttribute('aria-selected',selected?'true':'false');
    });
  }

  function buildKategoriPicker_(){
    const sel=document.getElementById('Kategori');
    const picker=document.getElementById('kategoriPicker');
    if(!sel || !picker) return;

    const previous=String(sel.value||'');
    const groups=[
      {title:'PEMELIHARAAN',values:[
        ['PEMELIHARAAN RUTIN SESUAI JADWAL','PEMELIHARAAN RUTIN SESUAI JADWAL'],
        ['PEMELIHARAAN RUTIN DENGAN PENGGANTIAN','PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT'],
        ['PEMELIHARAAN DI LUAR JADWAL','PEMELIHARAAN DILUAR JADWAL RUTIN'],
        ['PEMELIHARAAN DI LUAR JADWAL DENGAN PENGGANTIAN','PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT']
      ]},
      {title:'PERBAIKAN',values:[
        ['PERBAIKAN SAJA','PERBAIKAN SAJA'],
        ['PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT','PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT']
      ]},
      {title:'PEMERIKSAAN / INSPEKSI',values:[['PEMERIKSAAN / INSPEKSI','PEMERIKSAAN / INSPEKSI']]},
      {title:'PERMINTAAN LAYANAN',values:[['PERMINTAAN LAYANAN','PERMINTAAN LAYANAN']]},
      {title:'PERTEMUAN / KOORDINASI',values:[['PERTEMUAN / KOORDINASI','PERTEMUAN / KOORDINASI']]},
      {title:'ADMINISTRASI / MANAJEMEN',values:[['ADMINISTRASI / MANAJEMEN','ADMINISTRASI / MANAJEMEN']]},
      {title:'PROYEK / RENOVASI',values:[['PROYEK / RENOVASI','PROYEK / RENOVASI']]},
      {title:'PENGUJIAN / ANALISA',values:[['PENGUJIAN / ANALISA','PENGUJIAN / ANALISA']]},
      {title:'LAINNYA',values:[['LAINNYA','LAINNYA']]}
    ];

    picker.innerHTML='';
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='kategori-picker-trigger';
    trigger.setAttribute('aria-haspopup','true');
    trigger.setAttribute('aria-expanded','false');
    trigger.innerHTML='<span class="kategori-picker-value">Pilih kategori…</span><span class="kategori-picker-chevron">⌄</span>';

    const panel=document.createElement('div');
    panel.className='kategori-picker-panel';
    panel.hidden=true;

    const choose=(value)=>{
      if(!Array.from(sel.options).some(o=>o.value===value)) return;
      sel.value=value;
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      syncKategoriPicker_();
      panel.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      document.body.classList.remove('kategori-picker-open');
    };

    const makeOption=(label,value)=>{
      const item=document.createElement('button');
      item.type='button';
      item.className='kategori-picker-option';
      item.dataset.value=value;
      item.textContent=label;
      item.setAttribute('aria-selected',value===previous?'true':'false');
      item.addEventListener('click',()=>choose(value));
      return item;
    };

    const addGroup=(title,values,openInitially)=>{
      const group=document.createElement('div');
      group.className='kategori-picker-group';
      const head=document.createElement('button');
      head.type='button';
      head.className='kategori-picker-group-head';
      head.setAttribute('aria-expanded',openInitially?'true':'false');
      head.innerHTML='<span>'+escapeHtml(title)+'</span><span class="kategori-picker-plus">'+(openInitially?'−':'+')+'</span>';
      const body=document.createElement('div');
      body.className='kategori-picker-group-body';
      body.hidden=!openInitially;
      values.forEach(([label,value])=>body.appendChild(makeOption(label,value)));
      head.addEventListener('click',()=>{
        const next=head.getAttribute('aria-expanded')!=='true';
        head.setAttribute('aria-expanded',next?'true':'false');
        head.querySelector('.kategori-picker-plus').textContent=next?'−':'+';
        body.hidden=!next;
      });
      group.appendChild(head);
      group.appendChild(body);
      panel.appendChild(group);
    };

    groups.forEach(group=>{
      const values=group.values.filter(([,value])=>Array.from(sel.options).some(o=>o.value===value));
      if(values.length) addGroup(group.title,values,values.some(([,value])=>value===previous));
    });

    const addNew=Array.from(sel.options).find(o=>o.value===ADD_NEW_VALUE);
    if(addNew){
      const add=document.createElement('button');
      add.type='button';
      add.className='kategori-picker-add';
      add.textContent=addNew.textContent || '+ Tambah Kategori Baru';
      add.addEventListener('click',()=>{
        sel.value=ADD_NEW_VALUE;
        sel.dispatchEvent(new Event('change',{bubbles:true}));
        syncKategoriPicker_();
        panel.hidden=true;
        trigger.setAttribute('aria-expanded','false');
        document.body.classList.remove('kategori-picker-open');
      });
      panel.appendChild(add);
    }

    trigger.addEventListener('click',()=>{
      const next=panel.hidden;
      panel.hidden=!next;
      trigger.setAttribute('aria-expanded',next?'true':'false');
      document.body.classList.toggle('kategori-picker-open',next);
    });

    if(!window.__IPSRS_KATEGORI_PICKER_OUTSIDE_BOUND){
      document.addEventListener('click',e=>{
        const active=document.getElementById('kategoriPicker');
        if(active && !active.contains(e.target)){
          const p=active.querySelector('.kategori-picker-panel');
          const t=active.querySelector('.kategori-picker-trigger');
          if(p) p.hidden=true;
          if(t) t.setAttribute('aria-expanded','false');
          document.body.classList.remove('kategori-picker-open');
        }
      });
      window.__IPSRS_KATEGORI_PICKER_OUTSIDE_BOUND=true;
    }

    picker.appendChild(trigger);
    picker.appendChild(panel);
    syncKategoriPicker_();
  }

  // Rebuild select Kategori + picker dari kontrak kategori form input.
  // Native #Kategori tetap menjadi sumber nilai/validasi; picker hanya UI.
  function rebuildKategoriSelects_(selectedKategori='', selectedFilterKategori=''){
    const sel=document.getElementById('Kategori');
    const filter=document.getElementById('FilterKategori');

    // Form Input hanya menampilkan kategori induk.
    // Detail PEMELIHARAAN/PERBAIKAN dipilih melalui Modal Picker,
    // bukan sebagai option native <select> agar tidak muncul sebagai
    // daftar ganda pada native picker Android.
    const formValues=[
      'PEMELIHARAAN',
      'PERBAIKAN',
      'PEMERIKSAAN / INSPEKSI',
      'PERMINTAAN LAYANAN',
      'PERTEMUAN / KOORDINASI',
      'ADMINISTRASI / MANAJEMEN',
      'PROYEK / RENOVASI',
      'PENGUJIAN / ANALISA',
      'LAINNYA'
    ];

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
      // Picker harus dibangun setelah option final tersedia.
      buildKategoriPicker_();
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

  function appendKategoriOption(nama){
    ['Kategori','FilterKategori'].forEach(id => insertOptionBeforeAddNew(document.getElementById(id), nama, nama));
  }
  function appendAreaKerjaOption(nama){
    ['AreaKerja','FilterArea'].forEach(id => insertOptionBeforeAddNew(document.getElementById(id), nama, nama));
  }

})();
