/*
 * Modul HAK AKSES: daftar petugas untuk filter, reset password petugas.
 * Dipecah dari app.js (tahap modular 3b, 06-12-2026) tanpa mengubah isi atau urutan.
 * Dimuat berurutan oleh core/manifest.js. Fungsi yang tidak dipakai file lain bersifat pribadi
 * (tahap modular 4, 06-12-2026); hubungan antar modul lewat core/hooks.js.
 */
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.loadAdminStaffListIfNeeded = loadAdminStaffListIfNeeded;
  window.syncAdminStaffFromReports_ = syncAdminStaffFromReports_;
  window.renderAdminStaffSelect = renderAdminStaffSelect;
  window.openAdminResetPasswordModal = openAdminResetPasswordModal;
  window.closeAdminResetPasswordModal = closeAdminResetPasswordModal;
  window.doAdminResetPassword = doAdminResetPassword;
  window.selectAdminStaff = selectAdminStaff;
  window.kosongkanPilihanPetugas = kosongkanPilihanPetugas;
  // ============================================================
  // ADMIN: DAFTAR PETUGAS
  // ============================================================
  async function loadAdminStaffListIfNeeded(){
    if(!CURRENT_SESSION) return;
    // Satu sumber data dipakai bersama Dashboard + Daftar Laporan.
    // Hindari request ganda saat kedua halaman membutuhkan daftar yang sama.
    if(_adminStaffListLoaded){
      renderAdminStaffSelect();
      renderDashStaffSelect();
      return;
    }
    if(_adminStaffListLoading) return _adminStaffListLoading;

    _adminStaffListLoading=(async()=>{
      try{
        const json=await authRun('apiListStaff');
        if(json && json.ok){
          ADMIN_STAFF_LIST=Array.isArray(json.data)?json.data:[];
          _adminStaffListLoaded=true;
          renderAdminStaffSelect();
          renderDashStaffSelect();
        }
      }catch(e){
        // Biarkan percobaan berikutnya mengulang request bila gagal.
      }finally{
        _adminStaffListLoading=null;
      }
    })();
    return _adminStaffListLoading;
  }
  function syncAdminStaffFromReports_(){
    const map = {};
    (Array.isArray(rawData) ? rawData : []).forEach(row => {
      const staffId = String(row.StaffID || row.staff_id || '').trim();
      if(!staffId) return;
      if(!map[staffId]){
        map[staffId] = {
          staff_id: staffId,
          nama: row.Petugas || row.Nama || row.nama || staffId,
          jabatan: row.Jabatan || row.jabatan || '',
          role: row.Role || row.role || '',
          role_label: row.RoleLabel || row.role_label || '',
          bidang: row.Bidang || row.bidang || '',
          // shift dihapus (P1 §3.6) -- field ini tidak pernah dikirim backend.
          status: 'Aktif',
          total_laporan: 0
        };
      }
      map[staffId].total_laporan++;
    });
    ADMIN_STAFF_LIST = Object.keys(map).map(k => map[k]);
    renderAdminStaffSelect();
  }

  function isActiveStaffForFilter_(st){
    // Hanya petugas aktif yang boleh muncul di dropdown Daftar Laporan.
    // Status yang tidak dikenal tetap dipertahankan untuk kompatibilitas
    // dengan data lama yang belum memiliki kolom status.
    const status = String(st && st.status || '').trim().toLowerCase();
    if(!status) return true;
    return ['aktif','active'].includes(status);
  }

  function getStaffNameForFilter_(st){
    // Dropdown menampilkan nama petugas; staff_id tetap menjadi value internal.
    return String((st && (st.nama || st.Nama || st.name || st.staff_name || st.staff_id)) || '').trim();
  }

  function renderAdminStaffSelect(){
    const sel = document.getElementById('adminStaffSelect');
    if(!sel) return;
    const current = adminSelectedStaffId || '';
    sel.innerHTML = '<option value="">Semua Petugas</option>';

    ADMIN_STAFF_LIST
      .filter(isActiveStaffForFilter_)
      .sort((a,b) => getStaffNameForFilter_(a).localeCompare(getStaffNameForFilter_(b), 'id', {sensitivity:'base'}))
      .forEach(st => {
        const namaPetugas = getStaffNameForFilter_(st);
        if(!namaPetugas) return;
        const opt = document.createElement('option');
        opt.value = st.staff_id;
        // Yang terlihat di dropdown: nama petugas saja.
        // Value internal tetap staff_id agar filter laporan tidak berubah.
        opt.innerText = namaPetugas;
        sel.appendChild(opt);
      });

    // Jika petugas yang sebelumnya dipilih sudah tidak aktif, kembalikan
    // pilihan ke Semua Petugas agar tidak tersisa filter yang tidak valid.
    const stillExists = Array.from(sel.options).some(opt => opt.value === current);
    sel.value = stillExists ? current : '';
    if(!stillExists && current) adminSelectedStaffId = '';
    updateAdminResetPasswordButton_();
  }

  function isDashboardStaffForFilter_(st){
    // Dashboard mengikuti aturan hak & wewenang yang berlaku:
    // hanya akun KA IPSRS yang tidak ditampilkan sebagai pilihan petugas.
    // Role lain (ADMINISTRASI, KASIE, STAF, PETUGAS_SHIFT, dll.) tetap tersedia.
    const role = String(st && (st.role || st.Role || '') || '').trim().toUpperCase();
    return role !== 'KA_IPSRS';
  }

  function renderDashStaffSelect(){
    const sel = document.getElementById('DashStaff');
    if(!sel) return;
    const current = sel.value;
    sel.innerHTML = '<option value="">Semua Petugas</option>';
    ADMIN_STAFF_LIST
      .filter(isActiveStaffForFilter_)
      .filter(isDashboardStaffForFilter_)
      .sort((a,b) => getStaffNameForFilter_(a).localeCompare(getStaffNameForFilter_(b), 'id', {sensitivity:'base'}))
      .forEach(st => {
        const namaPetugas = getStaffNameForFilter_(st);
        if(!namaPetugas) return;
        const opt = document.createElement('option');
        opt.value = st.staff_id;
        opt.innerText = namaPetugas;
        sel.appendChild(opt);
      });
    // SENGAJA tidak fallback ke adminSelectedStaffId di sini -- itu default
    // punya panel "Filter Petugas" di tab Laporan (default: diri sendiri).
    // Dashboard harus tetap default "Semua Petugas" sendiri, independen.
    sel.value = current || '';
  }
  function selectedAdminStaff_(){
    const staffId=String(adminSelectedStaffId||'').trim();
    if(!staffId) return null;
    return ADMIN_STAFF_LIST.find(x=>String(x.staff_id||'').trim()===staffId) || null;
  }

  function canResetSelectedStaff_(){
    const role=String(CURRENT_SESSION?.role||'').trim().toUpperCase();
    const st=selectedAdminStaff_();
    if(role!=='KA_IPSRS' || !st) return false;
    const targetRole=String(st.role||'').trim().toUpperCase();
    const targetId=String(st.staff_id||'').trim();
    const ownId=String(CURRENT_SESSION?.staff_id||'').trim();
    return !!targetId && targetId!==ownId && targetRole!=='KA_IPSRS';
  }

  function updateAdminResetPasswordButton_(){
    const btn=document.getElementById('btnAdminResetPassword');
    if(!btn) return;
    const st=selectedAdminStaff_();
    const allowed=canResetSelectedStaff_();
    btn.classList.toggle('hidden',!allowed);
    btn.disabled=!allowed;
    if(st) btn.title='Reset password '+getStaffNameForFilter_(st);
  }

  function openAdminResetPasswordModal(){
    const st=selectedAdminStaff_();
    if(!canResetSelectedStaff_() || !st){
      setMsg('adminResetPasswordMsg','Pilih petugas yang boleh direset terlebih dahulu.',true);
      return;
    }
    const name=document.getElementById('adminResetPasswordName');
    const id=document.getElementById('adminResetPasswordStaffId');
    const pw=document.getElementById('adminResetPasswordNew');
    const confirm=document.getElementById('adminResetPasswordConfirm');
    if(name) name.innerText=getStaffNameForFilter_(st);
    if(id) id.innerText=st.staff_id||'-';
    if(pw) pw.value='';
    if(confirm) confirm.value='';
    setMsg('adminResetPasswordMsg','');
    const bg=document.getElementById('adminResetPasswordModalBg');
    if(bg) bg.classList.add('show');
    setTimeout(()=>pw&&pw.focus(),50);
  }

  function closeAdminResetPasswordModal(){
    const bg=document.getElementById('adminResetPasswordModalBg');
    if(bg) bg.classList.remove('show');
    setMsg('adminResetPasswordMsg','');
  }

  async function doAdminResetPassword(){
    if(!canResetSelectedStaff_()){
      setMsg('adminResetPasswordMsg','Anda tidak memiliki hak reset password untuk petugas ini.',true);
      return;
    }
    const st=selectedAdminStaff_();
    const pw=String(document.getElementById('adminResetPasswordNew')?.value||'');
    const confirm=String(document.getElementById('adminResetPasswordConfirm')?.value||'');
    if(pw.length<6){
      setMsg('adminResetPasswordMsg','Password baru minimal 6 karakter.',true);
      return;
    }
    if(pw!==confirm){
      setMsg('adminResetPasswordMsg','Konfirmasi password tidak sama.',true);
      return;
    }
    const ok=window.confirm('Reset password '+getStaffNameForFilter_(st)+'?\n\nPassword baru akan langsung aktif. Petugas tidak diwajibkan menggantinya lagi.');
    if(!ok) return;
    setMsg('adminResetPasswordMsg','Memproses reset password...');
    try{
      const json=await authRun('apiAdminResetPassword',st.staff_id,pw);
      if(json && json.ok){
        closeAdminResetPasswordModal();
        setMsg('adminStaffResetMsg','Password '+getStaffNameForFilter_(st)+' berhasil direset dan langsung aktif.');
      }else{
        setMsg('adminResetPasswordMsg',(json&&json.msg)||'Gagal mereset password.',true);
      }
    }catch(err){
      setMsg('adminResetPasswordMsg','Error: '+(err&&err.message?err.message:err),true);
    }
  }

  // Mengosongkan pilihan petugas tanpa memuat ulang daftar (dipakai modul Laporan saat berganti tab).
  function kosongkanPilihanPetugas(){
    adminSelectedStaffId = '';
    const sel = document.getElementById('adminStaffSelect');
    if(sel) sel.value = '';
  }

  function selectAdminStaff(staffId){
    adminSelectedStaffId = staffId;
    const pill = document.getElementById('adminStaffActivePill');
    if(pill){
      if(!staffId) pill.innerText = 'Menampilkan: Semua Petugas';
      else{
        const st = ADMIN_STAFF_LIST.find(x => x.staff_id === staffId);
        pill.innerText = 'Menampilkan: ' + getStaffNameForFilter_(st);
      }
    }
    renderAdminStaffSelect();
    updateAdminResetPasswordButton_();
    // Temuan S10 (08-12-2026): filter ini milik Daftar Laporan saja. Dulu juga mengubah pilihan
    // petugas Dashboard dan memuat Dashboard di belakang layar, sehingga layar memuat Dashboard
    // menutupi halaman Laporan. Dashboard memuat datanya sendiri saat dibuka.
    applyFilters();
  }

})();
