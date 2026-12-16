// Keadaan form bersama (CREATE atau EDIT). Dibaca juga oleh riwayat-edit.js dan lhi-draft-autosave.js.
let _reportFormMode = 'CREATE';
let _editingReportId = null;
// Temuan S2 (cek ulang 10-12-2026): versi laporan saat form EDIT dibuka, dikirim ke server agar perubahan orang
// lain sejak itu tidak tertimpa diam-diam.
let _editingReportVersion = null;
let _editTransitionToken = null;
let _historyLoadedForReportId = null;
// Satu-satunya daftar kolom isian Form Input (dikunci saat hanya melihat, disimpan oleh draf otomatis).
const INPUT_EDITABLE_IDS = ['Tanggal','Pelapor','Pukul','NoLK','Ruang',
  'MasalahKegiatan','Tindakan','SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah','Status',
  'Kategori','KategoriPenggantian','AreaKerja','Item','Keterangan'];
// Fungsi lain di file ini pribadi milik modul (tidak terlihat dari modul lain).
(function(){
  // Fungsi yang dipakai file lain atau halaman HTML.
  window.setStatusValue = setStatusValue;
  window.selectInputStatus = selectInputStatus;
  window.openDateTimePicker = openDateTimePicker;
  window.closeDateTimePicker = closeDateTimePicker;
  window.goToDateTimeTimeMode = goToDateTimeTimeMode;
  window.backToDateTimeDateMode = backToDateTimeDateMode;
  window.changeDateTimeMonth = changeDateTimeMonth;
  window.applyDateTimePicker = applyDateTimePicker;
  window.closeRequiredFieldsModal = closeRequiredFieldsModal;
  window.validateInputPayload = validateInputPayload;
  window.saveData = saveData;
  window.openSaveSuccessModal = openSaveSuccessModal;
  window.closeSaveSuccessModal = closeSaveSuccessModal;
  window.resetInputFieldsAfterCreate = resetInputFieldsAfterCreate;
  window.startCreateReportForm = startCreateReportForm;
  window.setInputSelectValue = setInputSelectValue;
  window.openEditModalForReport = openEditModalForReport;
  window.deleteCurrentReport = deleteCurrentReport;
  window.cancelEditReport = cancelEditReport;
  window.syncDateTimeDisplay_ = syncDateTimeDisplay_;
/*
 * Modul FORM INPUT: status, pemilih tanggal-waktu, validasi, simpan, edit, hapus laporan,
 * dan jendela "Laporan berhasil disimpan". Dimuat berurutan oleh core/manifest.js.
 */
  // ============================================================
  // INPUT LAPORAN
  // ============================================================
  function setStatusValue(value){
    const status = document.getElementById('Status');
    const v = value == null ? '' : String(value);
    if(status) status.value = v;

    document.querySelectorAll('#page-input .status-choice').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.status === v);
    });
  }

  function selectInputStatus(value){
    const status = document.getElementById('Status');
    if(status && status.disabled) return;
    setStatusValue(value);
  }

  function setStatusButtonsDisabled(disabled){
    document.querySelectorAll('#page-input .status-choice').forEach(btn => {
      btn.disabled = !!disabled;
    });
  }

  let _dateTimePickerDate = null;
  let _dateTimePickerMonth = null;
  let _dateTimePickerMode = 'DATE';
  let _dateTimeDateSelectedByUser = false;
  let _dateTimeHourSelectedByUser = false;
  let _dateTimeMinuteSelectedByUser = false;

  function pad2_(n){ return String(n).padStart(2,'0'); }

  // Mengubah nilai tanggal laporan menjadi Date lokal (jam 00:00). Menerima YYYY-MM-DD, atau tanggal-waktu
  // ISO (misalnya 2026-09-19T17:00:00.000Z) yang dibaca sebagai tanggal di zona Asia/Jakarta.
  function parseDateOnly_(value){
    const s=String(value||'').trim();
    if(!s) return null;
    if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(s)){
      const parsed=new Date(s);
      if(Number.isNaN(parsed.getTime())) return null;
      const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(parsed);
      const get=type=>Number(parts.find(p=>p.type===type)?.value||'');
      const d=new Date(get('year'),get('month')-1,get('day'));
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!m) return null;
    const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function renderDateTimePickerCalendar_(){
    const title=document.getElementById('datetimeMonthTitle'), days=document.getElementById('datetimeDays');
    if(!title||!days||!_dateTimePickerMonth) return;
    title.textContent=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(_dateTimePickerMonth);
    const y=_dateTimePickerMonth.getFullYear(), m=_dateTimePickerMonth.getMonth(), first=new Date(y,m,1);
    const start=new Date(y,m,1-first.getDay()), selected=_dateTimePickerDate;
    const batasHariIni=parseDateOnly_(todayLocalISO());
    days.innerHTML='';
    for(let i=0;i<42;i++){
      const d=new Date(start); d.setDate(start.getDate()+i);
      const b=document.createElement('button'); b.type='button'; b.className='datetime-day';
      if(d.getMonth()!==m) b.classList.add('other-month');
      if(selected&&d.getFullYear()===selected.getFullYear()&&d.getMonth()===selected.getMonth()&&d.getDate()===selected.getDate()) b.classList.add('selected');
      b.textContent=d.getDate();
      // Tanggal setelah hari ini (WIB) tidak bisa dipilih; server juga menolaknya (audit ulang 12-12-2026).
      if(d > batasHariIni){ b.disabled=true; b.classList.add('datetime-day-future'); days.appendChild(b); continue; }
      b.addEventListener('click',()=>{
        _dateTimePickerDate=new Date(d);
        _dateTimeDateSelectedByUser=true;
        renderDateTimePickerCalendar_();
        updateDateTimePickerFooter_();
      });
      days.appendChild(b);
    }
  }

  function centerDateTimeSelectOption_(selectEl){
    if(!selectEl) return;
    const selected=selectEl.querySelector('.datetime-time-option.selected');
    if(!selected) return;
    const target=selected.offsetTop - Math.max(0,(selectEl.clientHeight-selected.offsetHeight)/2);
    const maxScroll=Math.max(0,selectEl.scrollHeight-selectEl.clientHeight);
    selectEl.scrollTop=Math.max(0,Math.min(maxScroll,target));
  }

  function centerDateTimeDefaults_(){
    const h=document.getElementById('datetimeHour'), min=document.getElementById('datetimeMinute');
    centerDateTimeSelectOption_(h);
    centerDateTimeSelectOption_(min);
  }

  function renderDateTimeOptionList_(container, count, selectedValue, onSelect){
    if(!container) return;
    container.innerHTML='';
    const frag=document.createDocumentFragment();
    // Menit yang paling umum digunakan ditempatkan di posisi strategis
    // agar 00, 15, 30, 45 dapat dipilih dengan cepat tanpa mencari.
    const minutePriority=['00','15','30','45'];
    const allValues=Array.from({length:count},(_,i)=>pad2_(i));
    let values;
    if(container.id==='datetimeMinute'){
      // Tempatkan 00/15/30/45 di area tengah grid agar mudah ditemukan.
      // Semua menit lainnya tetap tersedia dan urut.
      const normalValues=allValues.filter(v=>!minutePriority.includes(v));
      const insertAt=Math.floor(normalValues.length/2)-3; // posisi awal baris tengah
      values=normalValues.slice(0,insertAt)
        .concat(minutePriority)
        .concat(normalValues.slice(insertAt));
    }else{
      values=allValues;
    }
    values.forEach(value=>{
      const btn=document.createElement('button');
      const isCommonMinute=container.id==='datetimeMinute' && minutePriority.includes(value);
      btn.type='button';
      btn.className='datetime-time-option'
        + (value===selectedValue ? ' selected' : '')
        + (isCommonMinute ? ' datetime-minute-common' : '');
      btn.dataset.value=value;
      btn.setAttribute('role','option');
      btn.setAttribute('aria-selected', value===selectedValue ? 'true' : 'false');
      btn.textContent=value;
      btn.addEventListener('click', function(){ onSelect(value); });
      frag.appendChild(btn);
    });
    container.appendChild(frag);
  }

  function getDateTimeListValue_(id, fallback){
    const el=document.getElementById(id);
    const selected=el?.querySelector('.datetime-time-option.selected');
    return selected ? selected.dataset.value : fallback;
  }

  function setDateTimeListValue_(id, value){
    const el=document.getElementById(id);
    if(!el) return;
    const target=pad2_(Number(value));
    el.querySelectorAll('.datetime-time-option').forEach(btn=>{
      const selected=btn.dataset.value===target;
      btn.classList.toggle('selected',selected);
      btn.setAttribute('aria-selected',selected?'true':'false');
    });
    centerDateTimeSelectOption_(el);
  }

  function populateDateTimePickerOptions_(){
    const h=document.getElementById('datetimeHour'), min=document.getElementById('datetimeMinute');
    if(!h||!min) return;

    // Native <select size="5"> sengaja tidak dipakai lagi.
    // Chrome Android dapat memperlakukan native select/option secara berbeda,
    // termasuk ketika user mengetuk nilai yang sama dengan nilai aktif.
    // Daftar tombol memberi event click yang konsisten pada touch screen.
    // Laporan baru tidak boleh otomatis memilih 12:30.
    // Jam dan menit harus dipilih oleh user.
    renderDateTimeOptionList_(h,24,null,selectDateTimeHour_);
    renderDateTimeOptionList_(min,60,null,selectDateTimeMinute_);
    _dateTimeHourSelectedByUser=false;
    _dateTimeMinuteSelectedByUser=false;
    requestAnimationFrame(centerDateTimeDefaults_);
  }

  function setDateTimePickerMode_(mode){
    _dateTimePickerMode=mode==='TIME'?'TIME':'DATE';
    const calendarPane=document.getElementById('datetimeCalendarPane');
    const timePane=document.getElementById('datetimeTimePane');
    const title=document.getElementById('datetimePickerTitle');
    const head=document.querySelector('.datetime-picker-head');
    const modal=document.querySelector('.datetime-picker-modal');
    const footerDate=document.getElementById('datetimeFooterDate');
    const footerTime=document.getElementById('datetimeFooterTime');
    if(calendarPane) calendarPane.classList.toggle('datetime-pane-hidden',_dateTimePickerMode!=='DATE');
    if(timePane) timePane.classList.toggle('datetime-pane-hidden',_dateTimePickerMode!=='TIME');
    if(head) head.classList.toggle('datetime-time-mode',_dateTimePickerMode==='TIME');
    if(modal) modal.classList.toggle('datetime-time-mode',_dateTimePickerMode==='TIME');
    if(title) title.textContent=_dateTimePickerMode==='DATE'?'Pilih Tanggal':'Pilih Pukul';
    if(footerDate) footerDate.classList.toggle('datetime-footer-hidden',_dateTimePickerMode!=='DATE');
    if(footerTime) footerTime.classList.toggle('datetime-footer-hidden',_dateTimePickerMode!=='TIME');
    if(_dateTimePickerMode==='TIME') updateDateTimePickerSelectionMessage_();
  }

  function updateDateTimePickerFooter_(){
    const btn=document.getElementById('datetimeGoTimeBtn');
    if(btn) btn.disabled=!_dateTimeDateSelectedByUser;
  }

  function updateDateTimePickerSelectionMessage_(){
    const msg=document.getElementById('datetimeTimeSelectionMessage');
    const hour=document.getElementById('datetimeHour');
    const minute=document.getElementById('datetimeMinute');
    if(!msg||!hour||!minute) return;
    if(_dateTimeHourSelectedByUser && _dateTimeMinuteSelectedByUser){
      msg.className='datetime-selection-message datetime-selection-ok';
      msg.textContent='✓ Pukul telah dipilih: '+getDateTimeListValue_('datetimeHour','12')+':'+getDateTimeListValue_('datetimeMinute','30');
    }else if(!_dateTimeHourSelectedByUser){
      msg.className='datetime-selection-message datetime-selection-warning';
      msg.textContent='⚠ Silakan pilih jam terlebih dahulu';
    }else{
      msg.className='datetime-selection-message datetime-selection-warning';
      msg.innerHTML='<span class="datetime-selection-hour-ok">✓ Jam '+getDateTimeListValue_('datetimeHour','12')+' telah dipilih</span>' +
        '<span class="datetime-selection-minute-warning"> · Silakan pilih menit</span>';
    }
  }

  function selectDateTimeHour_(value){
    setDateTimeListValue_('datetimeHour', value);
    _dateTimeHourSelectedByUser=true;
    updateDateTimePickerSelectionMessage_();
  }

  function selectDateTimeMinute_(value){
    setDateTimeListValue_('datetimeMinute', value);
    _dateTimeMinuteSelectedByUser=true;
    updateDateTimePickerSelectionMessage_();
  }

  function openDateTimePicker(){
    const tanggal=document.getElementById('Tanggal'), pukul=document.getElementById('Pukul');
    if(tanggal?.disabled||pukul?.disabled) return;
    // Laporan baru: kalender dibuka pada hari ini menurut WIB, bukan jam perangkat (audit ulang 12-12-2026).
    const base=parseDateOnly_(tanggal?.value)||parseDateOnly_(todayLocalISO());
    _dateTimePickerDate=new Date(base);
    _dateTimePickerMonth=new Date(base.getFullYear(),base.getMonth(),1);
    populateDateTimePickerOptions_();
    const hm=String(pukul?.value||'').match(/^(\d{1,2}):(\d{2})/);
    const hour=document.getElementById('datetimeHour'), minute=document.getElementById('datetimeMinute');
    const hasExistingTime=!!hm;
    const hasExistingDate=!!tanggal?.value;
    // Hanya laporan EDIT yang sudah memiliki waktu yang langsung dipilih.
    // Laporan baru tetap kosong sampai user memilih Jam dan Menit.
    if(hm){
      const hourValue=pad2_(hm[1]);
      const minuteValue=pad2_(Math.max(0,Math.min(59,Number(hm[2]))));
      setDateTimeListValue_('datetimeHour', hourValue);
      setDateTimeListValue_('datetimeMinute', minuteValue);
    }
    // Tanggal yang tampil saat picker dibuka (tanggal laporan yang sudah ada,
    // atau hari ini untuk laporan baru) dianggap sebagai tanggal terpilih.
    // Ini sesuai dengan tanggal yang sudah terlihat/ditandai pada kalender,
    // sehingga tombol OK tidak harus didahului klik tanggal lain.
    _dateTimeDateSelectedByUser=true;

    // Valid hanya jika laporan EDIT memang memiliki waktu tersimpan.
    // Laporan baru harus memilih Jam dan Menit terlebih dahulu.
    _dateTimeHourSelectedByUser=hasExistingTime;
    _dateTimeMinuteSelectedByUser=hasExistingTime;
    renderDateTimePickerCalendar_();
    document.getElementById('datetimePickerBackdrop')?.classList.remove('hidden');
    setDateTimePickerMode_('DATE');
    updateDateTimePickerFooter_();
  }

  function closeDateTimePicker(){
    document.getElementById('datetimePickerBackdrop')?.classList.add('hidden');
  }

  function goToDateTimeTimeMode(){
    if(!_dateTimeDateSelectedByUser){
      alert('Silakan pilih tanggal terlebih dahulu.');
      return;
    }

    // Tampilkan mode waktu tanpa menimpa nilai waktu yang sudah ada. Laporan baru tidak punya
    // jam bawaan (jam dan menit wajib dipilih); laporan yang diedit tetap memakai waktunya.
    setDateTimePickerMode_('TIME');
    requestAnimationFrame(()=>{
      centerDateTimeDefaults_();
      // Satu frame tambahan setelah pane TIME selesai layout.
      requestAnimationFrame(centerDateTimeDefaults_);
    });
  }

  function backToDateTimeDateMode(){
    setDateTimePickerMode_('DATE');
    updateDateTimePickerFooter_();
  }

  function changeDateTimeMonth(delta){
    if(!_dateTimePickerMonth) return;
    _dateTimePickerMonth=new Date(_dateTimePickerMonth.getFullYear(),_dateTimePickerMonth.getMonth()+delta,1);
    renderDateTimePickerCalendar_();
  }

  function applyDateTimePicker(){
    if(!_dateTimeDateSelectedByUser){
      alert('Silakan pilih tanggal terlebih dahulu.');
      return;
    }
    if(!_dateTimeHourSelectedByUser || !_dateTimeMinuteSelectedByUser){
      updateDateTimePickerSelectionMessage_();
      alert(!_dateTimeHourSelectedByUser
        ? 'Jam wajib diisi. Silakan pilih jam terlebih dahulu.'
        : 'Menit wajib diisi. Silakan pilih menit terlebih dahulu.');
      return;
    }
    const hour=getDateTimeListValue_('datetimeHour','12');
    const minute=getDateTimeListValue_('datetimeMinute','00');
    const tanggal=_dateTimePickerDate.getFullYear()+'-'+pad2_(_dateTimePickerDate.getMonth()+1)+'-'+pad2_(_dateTimePickerDate.getDate());
    const pukul=hour+':'+minute;
    const t=document.getElementById('Tanggal'), p=document.getElementById('Pukul');
    if(t) t.value=tanggal;
    if(p) p.value=pukul;
    syncDateTimeDisplay_();
    closeDateTimePicker();
  }

  function syncDateTimeDisplay_(){
    const t=document.getElementById('Tanggal')?.value||'', p=document.getElementById('Pukul')?.value||'';
    const datePart=document.getElementById('TanggalWaktuDate'), timePart=document.getElementById('TanggalWaktuTime'), box=document.getElementById('TanggalWaktuDisplay');
    if(!datePart||!timePart||!box) return;
    const d=parseDateOnly_(t);
    if(d){
      datePart.textContent=pad2_(d.getDate())+'/'+pad2_(d.getMonth()+1)+'/'+d.getFullYear();
      timePart.textContent=p||'--:--';
      box.classList.add('has-value');
    }else{
      datePart.textContent='Pilih tanggal';
      timePart.textContent=p||'--:--';
      box.classList.remove('has-value');
    }
  }

  function getInputPayload(){
    const payload = {
      Tanggal: document.getElementById('Tanggal').value,
      Pelapor: document.getElementById('Pelapor').value.trim(),
      Pukul: document.getElementById('Pukul').value.trim(),
      NoLK: document.getElementById('NoLK').value.trim(),
      Ruang: document.getElementById('Ruang').value.trim(),
      MasalahKegiatan: document.getElementById('MasalahKegiatan').value.trim(),
      Tindakan: document.getElementById('Tindakan').value.trim(),
      ...getSpmuPayload_(),
      Status: document.getElementById('Status').value,
      Kategori: document.getElementById('Kategori').value,
      // Pilihan lanjutan "dengan penggantian spare part / material / unit" (PEMELIHARAAN atau PERBAIKAN).
      DenganPenggantian: isPenggantianCategory_(document.getElementById('Kategori').value),
      AreaKerja: document.getElementById('AreaKerja').value,
      Item: document.getElementById('Item').value,
      Keterangan: document.getElementById('Keterangan').value.trim()
    };
    if(_reportFormMode !== 'EDIT'){
      payload.Petugas = CURRENT_SESSION ? (CURRENT_SESSION.nama || CURRENT_SESSION.username) : '';
    }
    return payload;
  }

  function getMissingRequiredFields(p){
    const missing = [];
    if(!String(p.Tanggal || '').trim()) missing.push('Tanggal');
    if(!String(p.Pukul || '').trim()) missing.push('Jam');
    if(!String(p.Ruang || '').trim()) missing.push('Ruangan');
    if(!String(p.MasalahKegiatan || '').trim()) missing.push('Masalah/Kegiatan');
    if(!String(p.Tindakan || '').trim()) missing.push('Tindakan');
    if(!String(p.Status || '').trim()) missing.push('Status');
    if(!String(p.Kategori || '').trim()) missing.push('Kategori');
    if(!String(p.AreaKerja || '').trim()) missing.push('Area Kerja');
    if(!String(p.Item || '').trim()) missing.push('Item');

    // Hanya kategori penggantian yang mewajibkan Spare Part / Unit, Type, dan Jumlah.
    // Daftarnya satu di kategori-spmu.js (isPenggantianCategory_), sama dengan server.
    const unitComplete=!!(String(p.UnitStatus||'').trim() && String(p.UnitName||'').trim() && String(p.UnitType||'').trim() && String(p.UnitJumlah||'').trim());
    const spareComplete=!!(String(p.SparePartMaterialStatus||'').trim() && String(p.SparePartMaterial||'').trim() && String(p.SparePartMaterialType||'').trim() && String(p.SparePartMaterialJumlah||'').trim());
    const unitPartial=!!(String(p.UnitStatus||'').trim() || String(p.UnitName||'').trim() || String(p.UnitType||'').trim() || String(p.UnitJumlah||'').trim());
    const sparePartial=!!(String(p.SparePartMaterialStatus||'').trim() || String(p.SparePartMaterial||'').trim() || String(p.SparePartMaterialType||'').trim() || String(p.SparePartMaterialJumlah||'').trim());
    const legacyKind=String(p.SparePartUnitKind||'').trim().toUpperCase();
    const legacyComplete=!!(legacyKind && String(p.SparePartUnitStatus||'').trim() && String(p.SparePartUnit||'').trim() && String(p.Type||'').trim() && String(p.Jumlah||'').trim());
    const anySide=unitComplete || spareComplete || legacyComplete;
    const materialOrUnitRequired = isPenggantianCategory_(p.Kategori) || anySide || unitPartial || sparePartial;
    if(materialOrUnitRequired && !anySide){
      missing.push('SPARE PART / MATERIAL / UNIT');
    }
    if(unitPartial && !unitComplete) missing.push('Data UNIT belum lengkap');
    if(sparePartial && !spareComplete) missing.push('Data SPARE PART / MATERIAL belum lengkap');
    return missing;
  }

  function openRequiredFieldsModal(fields){
    const bg = document.getElementById('requiredFieldsModalBg');
    const list = document.getElementById('requiredFieldsModalList');
    if(!bg || !list) return;
    list.innerHTML = fields.map(function(field){
      return '<li><span class="required-modal-dot"></span><span>' +
        escapeHtml(field) +
        ' <strong>wajib diisi</strong>.</span></li>';
    }).join('');
    bg.classList.add('show');
    document.body.classList.add('modal-open');
  }

  function closeRequiredFieldsModal(){
    const bg = document.getElementById('requiredFieldsModalBg');
    if(bg) bg.classList.remove('show');
    document.body.classList.remove('modal-open');
  }

  function validateInputPayload(p){
    const missing = getMissingRequiredFields(p);
    if(missing.length) return missing[0] + ' wajib diisi.';
    // Jaga-jaga di tampilan (validasi sesungguhnya tetap di server ipsrs-api): pilihan
    // "+ Tambah ... Baru" tidak boleh lolos sebagai nilai laporan.
    if(p.Kategori === ADD_NEW_VALUE || p.AreaKerja === ADD_NEW_VALUE || p.Item === ADD_NEW_VALUE){
      return 'Pilihan tidak valid, silakan pilih ulang dari dropdown.';
    }
    return '';
  }

  // Audit ulang 12-12-2026: tombol Simpan yang ditekan dua kali saat sinyal lambat dulu membuat 2 laporan kembar
  // (tidak ada penahan simpan ganda di tampilan maupun server). Selama simpan berjalan, tekanan berikutnya diabaikan.
  let _simpanBerjalan = false;
  async function saveData(){
    if(_simpanBerjalan) return;
    const payload = getInputPayload();
    const missingRequired = getMissingRequiredFields(payload);
    if(missingRequired.length){
      openRequiredFieldsModal(missingRequired);
      setMsg('msgInput', missingRequired[0] + ' wajib diisi.', true);
      return;
    }
    const err = validateInputPayload(payload);
    if(err){ setMsg('msgInput', err, true); return; }

    const inputPage = document.getElementById('page-input');
    const inputPageIsEdit = !!(inputPage && inputPage.classList.contains('edit-mode'));
    const isEditMode = _reportFormMode === 'EDIT' || inputPageIsEdit;
    const editingReportId = String(_editingReportId || '').trim();

    // FAIL-SAFE: halaman EDIT tidak boleh pernah jatuh menjadi CREATE.
    // Jika state EDIT kehilangan report ID, batalkan penyimpanan agar tidak
    // membuat baris/laporan baru secara tidak sengaja.
    if(isEditMode && !editingReportId){
      setMsg('msgInput', 'ID laporan EDIT tidak ditemukan. Penyimpanan dibatalkan untuk mencegah duplikasi.', true);
      alert('ID laporan EDIT tidak ditemukan. Penyimpanan dibatalkan. Silakan buka laporan kembali dari menu Laporan.');
      return;
    }

    const isEdit = isEditMode;
    if(isEdit){
      const confirmed = window.confirm(
        'KONFIRMASI EDIT LAPORAN\n\n' +
        'Anda akan MENGUBAH laporan yang sudah tersimpan (ID: ' + editingReportId + ').\n\n' +
        'Pastikan seluruh data—terutama tanggal, ruang, masalah, tindakan, SPMU, kategori, area kerja, item, keterangan, dan status—sudah benar.\n\n' +
        'Pilih OK untuk menyimpan perubahan, atau Batal untuk kembali memeriksa form.'
      );
      if(!confirmed) return;
    }
    setMsg('msgInput', isEdit ? 'Menyimpan perubahan...' : 'Menyimpan...');
    _simpanBerjalan = true;
    const tombolSimpan = document.getElementById('btnSaveInput');
    if(tombolSimpan){ tombolSimpan.disabled = true; tombolSimpan.setAttribute('aria-busy', 'true'); }
    try{
      const json = isEdit
        ? await authRun('apiUpdateReport', editingReportId, payload, _editingReportVersion)
        : await authRun('apiCreateReport', payload);

      if(json && json.ok){
        // Laporan baru atau hasil edit mengubah status "sudah isi hari ini" di server. Simpanan
        // sementara data Laporan (laporan-list.js) dan Dashboard dikosongkan agar Monitoring
        // Harian, Rekap, dan Daftar tidak menampilkan status lama.
        if(typeof window.__ipsrsClearLaporanApiCache === 'function'){
          window.__ipsrsClearLaporanApiCache();
        }
        if(typeof window.__ipsrsClearDashboardCache === 'function'){
          window.__ipsrsClearDashboardCache();
        }
        if(isEdit){
          _saveSuccessWasEdit = true;
          invalidateLaporanViews();
          startCreateReportForm(true);
          openSaveSuccessModal();
        } else {
          invalidateLaporanViews();
          setMsg('msgInput', '');
          resetInputFieldsAfterCreate();
          // Hapus draft lokal secara eksplisit setelah server mengonfirmasi CREATE berhasil.
          // Jangan bergantung pada observer modal karena modal berada di fragment Laporan
          // yang dimuat secara deferred dan bisa belum terpasang saat modul autosave init.
          try {
            if (window.__IPSRS_LHI_DRAFT_V1 && typeof window.__IPSRS_LHI_DRAFT_V1.clear === 'function') {
              window.__IPSRS_LHI_DRAFT_V1.clear();
            }
          } catch (draftClearError) {
            console.warn('[LHI_DRAFT] Gagal membersihkan draft setelah simpan:', draftClearError);
          }
          openSaveSuccessModal();
        }
      } else {
        setMsg('msgInput', (json && json.msg) ? json.msg : (isEdit ? 'Gagal menyimpan perubahan.' : 'Gagal menyimpan laporan.'), true);
      }
    }catch(err){
      setMsg('msgInput', 'Error: ' + (err && err.message ? err.message : err), true);
    }finally{
      _simpanBerjalan = false;
      if(tombolSimpan){ tombolSimpan.disabled = false; tombolSimpan.removeAttribute('aria-busy'); }
    }
  }

  function resetInputFieldsAfterCreate(){
    // Semua kolom ini hanya ada sekali, di pages/Page_Input.html.
    ['Tanggal','Pelapor','Pukul','NoLK','Ruang','MasalahKegiatan','Tindakan','SparePartUnitKind','SparePartUnitStatus','SparePartUnit','Type','Jumlah','Keterangan','Kategori','KategoriPenggantian','AreaKerja'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.value = '';
    });
    resetSpmuState_();
    // Kategori dan Area Kerja memakai tombol pemilih terpisah dari <select> aslinya; teksnya ikut disamakan.
    if(typeof window.__ipsrsSyncKategoriModalTrigger === 'function') window.__ipsrsSyncKategoriModalTrigger();
    syncAreaKerjaPicker_();
    refreshItemOptions();
    setStatusValue('');
    syncDateTimeDisplay_();
    // Modul lain yang menambah bagian di Form Input ikut mengembalikan bagiannya (contoh: Cek List Utilitas).
    if(window.IPSRS && IPSRS.hooks) IPSRS.hooks.emit('forminput:direset', { mode: 'CREATE' });
  }

  function startCreateReportForm(forceCreate){
    // Jangan izinkan reset CREATE tak sengaja saat proses EDIT masih aktif.
    // Navigasi Input normal dan reset setelah simpan memanggil forceCreate=true.
    if(!forceCreate && _reportFormMode === 'EDIT' && _editingReportId){
      console.warn('[EDIT] startCreateReportForm() diabaikan karena EDIT masih aktif:', _editingReportId);
      return;
    }
    _editTransitionToken = null;
    _reportFormMode = 'CREATE';
    const editCaution = document.getElementById('editCautionBanner');
    if(editCaution) editCaution.classList.add('hidden');
    const inputPage = document.getElementById('page-input');
    if(inputPage) inputPage.classList.remove('edit-mode');
    _editingReportId = null;
    _editingReportVersion = null;
    _historyLoadedForReportId = null;

    const title = document.getElementById('inputPageTitle');
    const desc = document.getElementById('inputPageDesc');
    const btn = document.getElementById('btnSaveInput');
    const deleteBtn = document.getElementById('btnDeleteReport');
    const note = document.getElementById('inputPermissionNote');
    const history = document.getElementById('inputHistoryPanel');
    if(title) title.innerText = 'Input Laporan';
    if(desc) desc.innerText = 'Isi laporan kegiatan / perbaikan harian ini ';
    if(btn){ btn.innerText = 'Simpan Laporan'; btn.classList.remove('hidden'); }
    if(deleteBtn) deleteBtn.classList.add('hidden');
    const cancelBtn = document.getElementById('btnCancelEdit');
    if(cancelBtn) cancelBtn.classList.add('hidden');
    if(note) note.classList.add('hidden');
    if(history) history.classList.add('hidden');

    INPUT_EDITABLE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if(el) el.disabled = false;
    });
    setStatusButtonsDisabled(false);
    const petugas = document.getElementById('Petugas');
    if(petugas){
      petugas.disabled = false;
      petugas.readOnly = true;
      petugas.value = CURRENT_SESSION ? (CURRENT_SESSION.nama || CURRENT_SESSION.username || '') : '';
    }

    resetInputFieldsAfterCreate();
    setMsg('msgInput','');
  }

  function getReportField_(report, names){
    if(!report) return '';
    const list=Array.isArray(names)?names:[names];
    for(let i=0;i<list.length;i++){
      const key=list[i];
      if(Object.prototype.hasOwnProperty.call(report,key) &&
         report[key] !== null &&
         report[key] !== undefined &&
         String(report[key]).trim() !== ''){
        return report[key];
      }
    }
    return '';
  }

  function setInputSelectValue(id, value){
    const sel = document.getElementById(id);
    if(!sel) return;
    const v = value == null ? '' : String(value);
    if(v && !Array.from(sel.options).some(o => o.value === v)){
      const opt = document.createElement('option');
      opt.value = v;
      opt.innerText = v;
      sel.appendChild(opt);
    }
    sel.value = v;
  }

  async function openEditModalForReport(report){
    if(!report) return;

    const reportIdKey = Object.keys(report).find(function(k){
      return /^(report[_ ]?id|id[_ ]?report)$/i.test(String(k).trim()) ||
             (/report/i.test(k) && /id/i.test(k));
    });

    const resolvedReportId = String(
      report.ID ??
      report.report_id ??
      report.ReportID ??
      report.id ??
      (reportIdKey ? report[reportIdKey] : '') ??
      ''
    ).trim();

    if(!resolvedReportId){
      alert('ID laporan tidak ditemukan. Form EDIT dibatalkan agar tidak berisiko membuat duplikat.');
      console.error('[EDIT] Report tanpa ID:', report);
      return;
    }

    _reportFormMode = 'EDIT';
    _editingReportId = resolvedReportId;
    _editTransitionToken = resolvedReportId + '|' + Date.now() + '|' + Math.random().toString(36).slice(2);
    const editTransitionToken = _editTransitionToken;
    _historyLoadedForReportId = null;

    goPage('input', true);

    const inputPage = document.getElementById('page-input');
    if(inputPage) inputPage.classList.add('edit-mode');
    if(window.IPSRS && IPSRS.hooks) IPSRS.hooks.emit('forminput:direset', { mode: 'EDIT' });
    // Tombol Batal tampil sejak form edit dibuka (juga selama data dimuat), agar edit bisa dibatalkan kapan saja.
    const cancelBtn = document.getElementById('btnCancelEdit');
    if(cancelBtn){ cancelBtn.innerText = 'Batal'; cancelBtn.classList.remove('hidden'); }

    const title = document.getElementById('inputPageTitle');
    const desc = document.getElementById('inputPageDesc');
    const btn = document.getElementById('btnSaveInput');
    const deleteBtn = document.getElementById('btnDeleteReport');
    const note = document.getElementById('inputPermissionNote');
    const history = document.getElementById('inputHistoryPanel');

    if(title) title.innerText = 'Edit Laporan';
    const editCaution = document.getElementById('editCautionBanner');
    if(editCaution) editCaution.classList.remove('hidden');
    if(desc) desc.innerText = 'Perubahan pada laporan tersimpan — periksa data sebelum menyimpan.';
    if(btn){ btn.innerText = 'Memuat...'; btn.classList.add('hidden'); }
    if(note){ note.classList.add('hidden'); note.innerText = ''; }

    INPUT_EDITABLE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if(el) el.disabled = true;
    });
    setStatusButtonsDisabled(true);

    setMsg('msgInput','Mengambil data laporan terbaru...');

    let latest = null;
    try{
      const json = await authRun('apiGetReportById', resolvedReportId);

      if(_editTransitionToken !== editTransitionToken ||
         _reportFormMode !== 'EDIT' ||
         String(_editingReportId || '').trim() !== resolvedReportId){
        console.warn('[EDIT] Transisi EDIT dibatalkan karena state berubah.');
        return;
      }

      if(!json || !json.ok){
        throw new Error((json && json.msg) ? json.msg : 'Gagal mengambil data laporan terbaru.');
      }

      latest = json.data || json.report || null;
      if(!latest){
        throw new Error('Data laporan terbaru tidak ditemukan.');
      }
      _editingReportVersion = Number.isInteger(Number(latest.version)) ? Number(latest.version) : null;
    }catch(err){
      if(_editTransitionToken !== editTransitionToken) return;
      if(title) title.innerText = 'Edit Laporan';
      if(desc) desc.innerText = 'Gagal mengambil data laporan terbaru.';
      setMsg('msgInput', 'Gagal memuat laporan: ' + (err && err.message ? err.message : err), true);
      console.error('[EDIT] Gagal mengambil laporan terbaru:', err);
      return;
    }

    const editable = canEditReport(latest);

    if(title) title.innerText = 'Edit Laporan';
    if(desc) desc.innerText = 'ID: ' + resolvedReportId + ' · Petugas: ' + (getReportField_(latest, ['Petugas','nama_snapshot','petugas']) || '-') + ' · Data terbaru dari server';
    if(btn){
      btn.innerText = 'Simpan Perubahan';
      btn.classList.toggle('hidden', !editable);
    }
    const tombolBatal = document.getElementById('btnCancelEdit');
    if(tombolBatal) tombolBatal.innerText = editable ? 'Batal' : 'Kembali';
    if(deleteBtn){
      const canDelete = editable && CURRENT_SESSION && String(CURRENT_SESSION.role||'').toUpperCase()==='KA_IPSRS';
      deleteBtn.classList.toggle('hidden', !canDelete);
    }
    if(note){
      note.classList.toggle('hidden', editable);
      note.innerText = 'Anda hanya dapat MELIHAT laporan ini (bukan milik Anda). Hanya pemilik laporan, Administrasi, atau KA IPSRS yang dapat mengedit.';
    }

    INPUT_EDITABLE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if(el) el.disabled = !editable;
    });
    setStatusButtonsDisabled(!editable);

    const editData = {
      Tanggal: getReportField_(latest, ['Tanggal','tanggal']),
      Pelapor: getReportField_(latest, ['Pelapor','pelapor']),
      Pukul: getReportField_(latest, ['Pukul','pukul']),
      NoLK: getReportField_(latest, ['NoLK','nolk','no_lk']),
      Ruang: getReportField_(latest, ['Ruang','ruang']),
      MasalahKegiatan: getReportField_(latest, ['MasalahKegiatan','masalah_kegiatan']),
      Tindakan: getReportField_(latest, ['Tindakan','tindakan']),
      SparePartUnitKind: getReportField_(latest, ['SparePartUnitKind','spare_part_unit_kind']),
      SparePartUnitStatus: getReportField_(latest, ['SparePartUnitStatus','spare_part_unit_status']),
      SparePartUnit: getReportField_(latest, ['SparePartUnit','spare_part_unit']),
      Type: getReportField_(latest, ['Type','type']),
      Jumlah: getReportField_(latest, ['Jumlah','jumlah']),
      UnitStatus: getReportField_(latest, ['UnitStatus','unit_status']),
      UnitName: getReportField_(latest, ['UnitName','unit_name']),
      UnitType: getReportField_(latest, ['UnitType','unit_type']),
      UnitJumlah: getReportField_(latest, ['UnitJumlah','unit_jumlah']),
      SparePartMaterialStatus: getReportField_(latest, ['SparePartMaterialStatus','spare_part_material_status']),
      SparePartMaterial: getReportField_(latest, ['SparePartMaterial','spare_part_material']),
      SparePartMaterialType: getReportField_(latest, ['SparePartMaterialType','spare_part_material_type']),
      SparePartMaterialJumlah: getReportField_(latest, ['SparePartMaterialJumlah','spare_part_material_jumlah']),
      Status: getReportField_(latest, ['Status','status']),
      Kategori: getReportField_(latest, ['Kategori','kategori']),
      AreaKerja: getReportField_(latest, ['AreaKerja','area_kerja']),
      Item: getReportField_(latest, ['Item','item']),
      Keterangan: getReportField_(latest, ['Keterangan','keterangan']),
      Petugas: getReportField_(latest, ['Petugas','nama_snapshot','petugas'])
    };

    document.getElementById('Tanggal').value = editData.Tanggal || '';
    document.getElementById('Pelapor').value = String(editData.Pelapor || '').trim();
    document.getElementById('Pukul').value = editData.Pukul || '';
    // Saat mengedit, tampilkan Pelapor/No LK jika salah satu memiliki data.
    setPelaporLkSection(!!(String(editData.Pelapor || '').trim() || String(editData.NoLK || '').trim()));
    updatePelaporLkStatus_();
    syncDateTimeDisplay_();
    document.getElementById('NoLK').value = editData.NoLK || '';
    document.getElementById('Ruang').value = editData.Ruang || '';
    document.getElementById('MasalahKegiatan').value = editData.MasalahKegiatan || '';
    document.getElementById('Tindakan').value = editData.Tindakan || '';
    resetSpmuState_();
    const legacyKind=String(editData.SparePartUnitKind||'').trim().toUpperCase();
    if(editData.UnitName || editData.UnitStatus || editData.UnitType || String(editData.UnitJumlah||'').trim()){
      window.__IPSRS_SPMU_STATE.UNIT={status:String(editData.UnitStatus||'').trim().toUpperCase(),name:String(editData.UnitName||'').trim(),type:String(editData.UnitType||'').trim(),qty:String(editData.UnitJumlah??'').trim()};
    }else if(legacyKind==='UNIT'){
      window.__IPSRS_SPMU_STATE.UNIT={status:String(editData.SparePartUnitStatus||'').trim().toUpperCase(),name:String(editData.SparePartUnit||'').trim(),type:String(editData.Type||'').trim(),qty:String(editData.Jumlah??'').trim()};
    }
    if(editData.SparePartMaterial || editData.SparePartMaterialStatus || editData.SparePartMaterialType || String(editData.SparePartMaterialJumlah||'').trim()){
      window.__IPSRS_SPMU_STATE['SPARE PART / MATERIAL']={status:String(editData.SparePartMaterialStatus||'').trim().toUpperCase(),name:String(editData.SparePartMaterial||'').trim(),type:String(editData.SparePartMaterialType||'').trim(),qty:String(editData.SparePartMaterialJumlah??'').trim()};
    }else if(legacyKind==='SPARE PART / MATERIAL'){
      window.__IPSRS_SPMU_STATE['SPARE PART / MATERIAL']={status:String(editData.SparePartUnitStatus||'').trim().toUpperCase(),name:String(editData.SparePartUnit||'').trim(),type:String(editData.Type||'').trim(),qty:String(editData.Jumlah??'').trim()};
    }
    const kindEl=document.getElementById('SparePartUnitKind'); if(kindEl) kindEl.value='';
    setStatusValue(editData.Status || '');

    setInputSelectValue('Kategori', editData.Kategori || '');
    // Pilihan lanjutan tidak disimpan di laporan; saat edit, kotak SPMU wajib bila laporan sudah berisi data SPMU.
    const penggantianEl = document.getElementById('KategoriPenggantian'); if(penggantianEl) penggantianEl.value = '';
    setInputSelectValue('AreaKerja', editData.AreaKerja || '');
    // Kategori dan kedua sisi SPMU sudah dipulihkan; hitung ulang kelas visual
    // setelah seluruh nilai edit terpasang agar border merah tidak tertinggal.
    updateSparePartToggleStatus();
    if(typeof window.updateRequiredFieldVisuals === 'function') window.updateRequiredFieldVisuals();
    // Sinkronkan label kontrol kustom setelah nilai form edit diisi programatis.
    if(typeof window.__ipsrsSyncKategoriModalTrigger === 'function') window.__ipsrsSyncKategoriModalTrigger();
    if(typeof syncAreaKerjaPicker_ === 'function') syncAreaKerjaPicker_();
    refreshItemOptions();
    setInputSelectValue('Item', editData.Item || '');
    document.getElementById('Keterangan').value = editData.Keterangan || '';

    const petugas = document.getElementById('Petugas');
    if(petugas){
      petugas.disabled = false;
      petugas.readOnly = true;
      petugas.value = editData.Petugas || '';
    }

    // Modul lain yang menambah bagian di Form Input dapat menyesuaikan diri setelah isian edit terpasang
    // (contoh: laporan Cek List dibuka kembali sebagai form Cek List, 12-12-2026).
    if(window.IPSRS && IPSRS.hooks) IPSRS.hooks.emit('forminput:terisi', { mode: 'EDIT', bisaDiedit: !!editable });

    console.info('[EDIT] Data laporan terbaru dipetakan ke form:', {
      id: resolvedReportId,
      tanggal: editData.Tanggal,
      pelapor: editData.Pelapor,
      ruang: editData.Ruang,
      status: editData.Status
    });

    setMsg('msgInput','');

    if(history){
      const showHistory = CURRENT_SESSION && (CURRENT_SESSION.role === 'KA_IPSRS' || CURRENT_SESSION.role === 'ADMINISTRASI');
      history.classList.toggle('hidden', !showHistory);
      if(showHistory){
        document.getElementById('historyList').classList.add('hidden');
        document.getElementById('historyList').innerHTML = '';
      }
    }
  }

  async function deleteCurrentReport(){
    const reportId=String(_editingReportId||'').trim();
    const role=String(CURRENT_SESSION && CURRENT_SESSION.role || '').toUpperCase();
    if(_reportFormMode!=='EDIT' || !reportId){ alert('Tidak ada laporan yang sedang diedit.'); return; }
    if(role!=='KA_IPSRS'){ alert('Hanya KA IPSRS yang dapat menghapus laporan.'); return; }
    const first=window.confirm('Hapus laporan ini? Data tidak dimusnahkan permanen, tetapi dipindahkan menjadi arsip dan tidak akan tampil pada laporan aktif.');
    if(!first) return;
    const reason=window.prompt('Masukkan alasan penghapusan laporan (wajib, minimal 5 karakter):','');
    if(reason===null) return;
    const trimmed=String(reason).trim();
    if(trimmed.length<5){ alert('Alasan penghapusan wajib diisi minimal 5 karakter.'); return; }
    if(trimmed.length>500){ alert('Alasan penghapusan maksimal 500 karakter.'); return; }

    const btn=document.getElementById('btnDeleteReport');
    if(btn){ btn.disabled=true; btn.innerText='Menghapus...'; }
    setMsg('msgInput','Menghapus laporan...');
    try{
      const json=await authRun('apiDeleteReport',reportId,trimmed);
      if(!json || !json.ok) throw new Error((json&&json.msg)||'Gagal menghapus laporan.');
      try{ if(typeof window.__ipsrsClearLaporanApiCache==='function') window.__ipsrsClearLaporanApiCache(); }catch(e){}
      setMsg('msgInput','');
      startCreateReportForm(true);
      goPage('laporan');
      setTimeout(function(){
        try{
          if(typeof window.forceReloadLaporan==='function') window.forceReloadLaporan();
          else if(typeof window.loadReportsBySelectedMonth==='function') window.loadReportsBySelectedMonth(true);
        }catch(e){ console.warn('[DELETE] refresh laporan gagal',e); }
      },120);
      alert('Laporan berhasil dihapus dan disimpan sebagai arsip.');
    }catch(err){
      if(btn){ btn.disabled=false; btn.innerText='Hapus Laporan'; }
      setMsg('msgInput','Gagal menghapus laporan: '+(err&&err.message?err.message:err),true);
    }
  }

  // Aksi EDIT dari modal Pengingat Laporan Lama.
  // UI memakai CanEdit dari backend; endpoint apiGetReportById/apiUpdateReport tetap memvalidasi ulang.
  window.__ipsrsOpenReportEditFromReminder = async function(report){
    if(!report || !canEditReport(report)){
      alert('Anda tidak memiliki hak akses untuk mengedit laporan ini.');
      return;
    }
    await openEditModalForReport(report);
  };


  // ===== Jendela "Laporan berhasil disimpan" =====
  // Memberi reaksi yang jelas setelah Simpan, terutama di HP. Menyimpan konteks aksi yang memunculkan jendela. State EDIT akan di-reset
  // setelah update berhasil, jadi closeSaveSuccessModal() tidak boleh menebak
  // status EDIT dari _reportFormMode/_editingReportId.
  let _saveSuccessWasEdit = false;

  // Judul jendela tetap "Laporan berhasil disimpan" (pages/Page_Input.html); kolom pesan tambahan tidak ada di halaman,
  // jadi baris pengisinya dihapus (audit ulang 12-12-2026).
  // Batal edit (keputusan KA IPSRS 16-12-2026): keluar dari form edit tanpa menyimpan, kembali ke Daftar Laporan
  // seperti sesudah Simpan Perubahan. Laporan di server tidak berubah. Saat penyimpanan sedang berjalan, Batal
  // tidak dijalankan agar tidak memotong proses simpan.
  function cancelEditReport(){
    if(_simpanBerjalan || _reportFormMode !== 'EDIT') return;
    startCreateReportForm(true);
    if(typeof window.bukaLaporan === 'function') window.bukaLaporan({ tab:'daftar' });
    else goPage('laporan');
  }

  function openSaveSuccessModal(){
    document.getElementById('saveSuccessModalBg').classList.add('show');
  }
  function closeSaveSuccessModal(){
    const bg = document.getElementById('saveSuccessModalBg');
    if(bg) bg.classList.remove('show');
    document.body.classList.remove('modal-open');

    // Jika modal muncul setelah EDIT, kembali ke Daftar Laporan agar
    // pengguna dapat langsung memeriksa data hasil perubahan di daftar.
    // Untuk CREATE tetap kembali ke Form Input baru seperti sebelumnya.
    const wasEdit = _saveSuccessWasEdit === true;
    _saveSuccessWasEdit = false;

    if(wasEdit){
      startCreateReportForm(true);

      // Tandai tujuan internal sebelum goPage('laporan'). Dengan begitu
      // resetLaporanSubTabCache() langsung membuka Daftar Laporan dan hanya
      // menjalankan satu loader, tanpa sempat memuat Laporan Saya terlebih dulu.
      if(typeof window.bukaLaporan === 'function') window.bukaLaporan({ tab:'daftar' });
      else goPage('laporan');
      return;
    }

    // CREATE: setelah penyimpanan berhasil, kembali ke Form Input baru di posisi paling atas.
    // goPage('input') sudah mengosongkan form (startCreateReportForm) dan menggulir ke atas,
    // jadi di sini tidak ada geser layar tambahan. Dulu ada geser ke kartu form pada 180 ms
    // yang bertabrakan dengan geser ke atas dari goPage (80 dan 250 ms), sehingga layar
    // naik, turun, lalu naik lagi (kedip) setelah OK ditekan.
    try{
      if(window.__IPSRS_LHI_DRAFT_V1 && typeof window.__IPSRS_LHI_DRAFT_V1.clear === 'function'){
        window.__IPSRS_LHI_DRAFT_V1.clear();
      }
    }catch(draftClearError){
      console.warn('[LHI_DRAFT] Gagal memastikan draft bersih setelah konfirmasi OK:',draftClearError);
    }
    try{ if(document.activeElement) document.activeElement.blur(); }catch(e){}
    goPage('input');

    // Pengaman terakhir setelah halaman aktif: urutan fokus/blur di HP tidak boleh
    // menyisakan isi laporan sebelumnya. Hanya mengosongkan nilai; tidak menggeser layar.
    window.setTimeout(function(){
      try{
        resetInputFieldsAfterCreate();
        if(window.__IPSRS_LHI_DRAFT_V1 && typeof window.__IPSRS_LHI_DRAFT_V1.clear === 'function'){
          window.__IPSRS_LHI_DRAFT_V1.clear();
        }
      }catch(resetError){
        console.error('[LHI_CREATE_RESET] Final reset after OK failed:',resetError);
      }
    },80);
  }
})();
