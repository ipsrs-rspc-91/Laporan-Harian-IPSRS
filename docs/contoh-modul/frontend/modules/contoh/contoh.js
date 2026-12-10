/*
 * Modul CONTOH: kerangka modul baru LHI. Salin folder ini menjadi frontend/modules/<nama-modul>/,
 * ganti kata "contoh" dengan nama modul, lalu ikuti docs/contoh-modul/README.md.
 *
 * Aturan yang dijaga audit GitHub:
 * 1. Seluruh isi dibungkus (function(){ ... })() agar fungsi modul pribadi (Module privacy gate).
 * 2. Tidak menimpa fungsi modul lain; mengubah alur inti hanya lewat IPSRS.hooks (Module isolation gate).
 * 3. Nama global (window.X) yang dibuat di sini hanya diubah oleh modul ini (Shared data single owner gate).
 * 4. Aksi server yang dipanggil dicatat di MASTER_PROJECT Bagian 6.1 dan 7 (Module contract gate).
 */
(function(){
  // Fungsi yang dipakai halaman HTML atau modul lain dibuka secara tertulis di sini.
  window.bukaContoh = bukaContoh;

  const ID_PANEL = 'contohPanel';

  async function bukaContoh(){
    const panel = document.getElementById(ID_PANEL);
    if(!panel) return;
    panel.innerHTML = '<div class="contoh-pesan">Memuat...</div>';
    try{
      // Semua panggilan server lewat authRun (core/app-core.js); jangan memanggil fetch langsung.
      const json = await authRun('apiGetSystemInfo');
      if(!json || !json.ok){
        panel.innerHTML = '<div class="contoh-pesan">' + escapeHtml((json && json.msg) || 'Gagal memuat data.') + '</div>';
        return;
      }
      // Teks dari server selalu diamankan dengan escapeHtml sebelum masuk ke halaman.
      panel.innerHTML = '<div class="contoh-pesan">' + escapeHtml(json.api_version || '-') + '</div>';
    }catch(err){
      panel.innerHTML = '<div class="contoh-pesan">' + escapeHtml(err && err.message ? err.message : err) + '</div>';
    }
  }

  // Bereaksi terhadap peristiwa resmi. Error di sini ditahan inti dan tidak mengganggu modul lain.
  if(window.IPSRS && IPSRS.hooks){
    IPSRS.hooks.on('login:success', function(){ /* contoh: siapkan data modul setelah login */ }, 'contoh');
  }
})();
