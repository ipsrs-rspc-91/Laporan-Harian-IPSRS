/* Modul HAK AKSES: tombol Edit mengikuti aturan hak akses dari server (CanEdit per laporan).
   08-12-2026: pembacaan kebijakan sekali di awal dibuang karena berjalan sebelum login dan tidak dipakai. */
(function(){
  // Aturan tombol edit mengikuti backend (CanEdit). Perluasan resmi yang menggantikan
  // keputusan bawaan laporan, sehingga `next` sengaja tidak dipanggil.
  IPSRS.hooks.extend('canEditReport', function(next, report){
    const s = typeof getSession === 'function' ? getSession() : null;
    if(!s || !report) return false;
    if(s.role === 'KA_IPSRS') return true;
    if(String(report.StaffID||'') === String(s.staff_id||'')) return true;
    if(String(report.Role||'') === 'KA_IPSRS') return false;
    // Server mengirim CanEdit per laporan (termasuk aturan ADMINISTRASI_EDIT dan izin edit khusus);
    // tampilan tidak boleh memberi hak edit sendiri bila server mengirim CanEdit=false.
    return report.CanEdit === true;
  }, 'hak-akses');

})();
