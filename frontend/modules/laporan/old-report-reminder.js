/* Modul LAPORAN: pengingat laporan Belum Selesai yang berumur 25 hari atau lebih, diperiksa setelah login.
 * Tidak mengubah data atau hak akses. Gayanya ada di laporan.css (#ipsrsOldReportReminder).
 */
(function(){
  'use strict';
  const MIN_AGE_DAYS=25;
  let running=false;
  const esc=escapeHtml;
  function localISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function dateOnly(v){
    const s=String(v||'').trim();
    let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(m)return s.slice(0,10);
    m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
    return '';
  }
  function getRows(payload){
    if(Array.isArray(payload))return payload;
    if(Array.isArray(payload?.data))return payload.data;
    if(Array.isArray(payload?.reports))return payload.reports;
    if(Array.isArray(payload?.rows))return payload.rows;
    return [];
  }
  function isUnfinished(row){
    const s=String(row?.Status??row?.status??row?.status_laporan??'').trim().toLowerCase();
    return ['belum','belum selesai','proses','dalam proses','pending','belum ditindaklanjuti'].includes(s);
  }
  function rowDate(row){return dateOnly(row?.Tanggal??row?.tanggal??row?.tanggal_laporan??row?.created_at);}
  function rowTime(row){
    const raw=String(row?.Pukul??row?.pukul??row?.Jam??row?.Waktu??row?.waktu??row?.jam??row?.TanggalWaktu??row?.tanggal_waktu??row?.Tanggal??row?.tanggal??'').trim();
    const m=raw.match(/(?:T|\s)(\d{1,2}[:.]\d{2})(?::\d{2})?/);
    if(m)return m[1].replace('.',':');
    const t=raw.match(/^(\d{1,2}[:.]\d{2})(?::\d{2})?$/);
    return t?t[1].replace('.',':'):'';
  }
  // Umur laporan dihitung dari hari ini menurut WIB, bukan jam perangkat (audit ulang 12-12-2026).
  function ageDays(date){
    if(!date)return -1;
    const [y,m,d]=date.split('-').map(Number);
    const [ty,tm,td]=todayLocalISO().split('-').map(Number);
    return Math.floor((Date.UTC(ty,tm-1,td)-Date.UTC(y,m-1,d))/86400000);
  }
  function close(){const el=document.getElementById('ipsrsOldReportReminder');if(el)el.remove();}
  function show(rows){
    close();
    const bg=document.createElement('div');bg.id='ipsrsOldReportReminder';
    const tableRows=rows.map((r,i)=>{
      const date=rowDate(r), age=ageDays(date);
      const displayDate=date?(()=>{const p=date.split('-');return Number(p[2])+' '+['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'][Number(p[1])-1]+' '+p[0];})():'-';
      const displayTime=rowTime(r);
      const staff=String(r.nama_snapshot??r.created_by_name??r.NamaPetugas??r.nama_petugas??r.Pelapor??r.pelapor??r.staff_name??'-');
      const item=String(r.Item??r.item??'-');
      const room=String(r.Ruang??r.ruang??'-');
      const issue=String(r.MasalahKegiatan??r.masalah_kegiatan??r.Masalah??r.masalah??'-');
      const action=String(r.Tindakan??r.tindakan??'-');
      const canEdit = r.CanEdit === true || r.canEdit === true;
      const actionCell = canEdit ? '<button type="button" class="orr-edit" data-orr-edit-index="'+i+'" aria-label="Edit laporan">✏️ Edit</button>' : '<span class="orr-no-edit" aria-label="Tidak memiliki hak edit">—</span>';
      return '<tr><td>'+(i+1)+'</td><td>'+esc(displayDate)+(displayTime?'<br>'+esc(displayTime):'')+'</td><td class="orr-age">'+age+'</td><td><strong>'+esc(item)+'</strong></td><td>'+esc(room)+'</td><td>'+esc(issue)+'</td><td>'+esc(action)+'</td><td>'+esc(staff)+'</td><td>'+actionCell+'</td></tr>';
    }).join('');
    bg.innerHTML='<div class="orr-box" role="alertdialog" aria-modal="true" aria-labelledby="orrTitle"><div class="orr-head"><div class="orr-bell" aria-hidden="true">🔔</div><div class="orr-headtext"><h3 id="orrTitle">Pengingat Laporan IPSRS</h3><div class="orr-subtitle">Ada <strong>'+rows.length+' laporan</strong> yang sudah berumur 25 hari atau lebih dan masih berstatus <strong>Belum Selesai</strong>.</div></div><button type="button" class="orr-x" aria-label="Tutup">×</button></div><div class="orr-instructions"><div class="orr-instruction"><span class="orr-number">1</span><span><strong>Segera</strong> untuk ditindak lanjuti dan <strong>pesan spare part</strong> jika diperlukan.</span></div><div class="orr-instruction"><span class="orr-number">2</span><span>Jika sudah di tindak lanjut, <strong>rubah status laporan dari Belum menjadi Selesai.</strong></span></div></div><div class="orr-table-wrap"><table><thead><tr><th>No.</th><th>Tanggal Laporan</th><th>Umur</th><th>Item</th><th>Ruang</th><th>Masalah</th><th>Tindakan Terakhir</th><th>Nama Petugas</th><th>Aksi</th></tr></thead><tbody>'+tableRows+'</tbody></table></div><div class="orr-actions"><button type="button" class="orr-close">Tutup</button></div></div>';
    document.body.appendChild(bg);
    function closeReminder(){close();}
    bg.querySelector('.orr-x').onclick=closeReminder;
    bg.querySelector('.orr-close').onclick=closeReminder;
    bg.querySelectorAll('[data-orr-edit-index]').forEach(function(button){
      button.addEventListener('click',async function(){
        const index=Number(button.getAttribute('data-orr-edit-index'));
        const report=rows[index];
        if(!report || !(report.CanEdit === true || report.canEdit === true)) return;
        if(typeof window.__ipsrsOpenReportEditFromReminder !== 'function'){
          alert('Fitur edit belum siap. Silakan muat ulang aplikasi.');
          return;
        }
        closeReminder();
        await window.__ipsrsOpenReportEditFromReminder(report);
      });
    });
  }
  function showCheckError(message){
    let el=document.getElementById('ipsrsOldReportReminderError');
    if(!el){
      el=document.createElement('div');el.id='ipsrsOldReportReminderError';
      document.body.appendChild(el);
      setTimeout(()=>{if(el&&el.isConnected)el.remove();},10000);
    }
    el.textContent='Pengingat laporan lama belum dapat diperiksa. '+String(message||'Periksa koneksi lalu muat ulang aplikasi.');
  }
  async function check(){
    if(running)return;running=true;
    try{
      const session=typeof window.getSession==='function'?window.getSession():null;
      if(!session)return;
      if(typeof window.__ipsrsFetchOverdueReports!=='function')throw new Error('Modul pengingat belum termuat. Muat ulang aplikasi.');
      const [ty,tm,td]=todayLocalISO().split('-').map(Number);
      const cutoff=localISO(new Date(ty,tm-1,td-MIN_AGE_DAYS));
      const response=await window.__ipsrsFetchOverdueReports(cutoff);
      if(!response||response.ok!==true)throw new Error(response?.msg||'Gagal memuat laporan dari server.');
      const unique=new Map();
      getRows(response).forEach(r=>{
        const d=rowDate(r);
        if(!isUnfinished(r)||!d||d>cutoff||ageDays(d)<MIN_AGE_DAYS)return;
        const id=String(r.ID??r.report_id??r.id??[d,r.Ruang,r.Item,r.Pelapor].join('|'));
        unique.set(id,r);
      });
      // Tampil bergantian dengan pengingat lain sesudah login (antrean jendela core/hooks.js, 12-12-2026);
      // urutan 10 (paling awal, permintaan KA IPSRS 13-12-2026).
      if(unique.size){const rows=Array.from(unique.values()).sort((a,b)=>rowDate(a).localeCompare(rowDate(b)));IPSRS.hooks.antreJendela('ipsrsOldReportReminder',10,function(){show(rows);},'laporan');}
    }catch(e){
      console.warn('[IPSRS_OLD_REPORT_REMINDER] Tidak dapat memuat pengingat:',e);
      showCheckError(e&&e.message?e.message:'Terjadi kesalahan saat memeriksa laporan.');
    }finally{running=false;IPSRS.hooks.lepasJendela('ipsrsOldReportReminder');}
  }
  // Diperiksa setelah login berhasil (peristiwa resmi core/hooks.js).
  // Giliran pertama ditahan sejak tombol Masuk ditekan (sesi sudah ada sebelum login selesai, dan pemeriksa
  // Disiplin LHI berjalan tiap 10 detik), lalu selama pemeriksaan ke server, agar pengingat lain tidak tampil
  // lebih dulu. Login yang gagal melepas tahanan; login berhasil memperbarui tahanan untuk pemeriksaan.
  IPSRS.hooks.extend('performLogin',async function(next){
    IPSRS.hooks.tahanJendela('ipsrsOldReportReminder',10,'laporan',60000);
    let ok=false;
    try{ok=await next.apply(this,Array.prototype.slice.call(arguments,1));return ok;}
    finally{if(!ok||window.__IPSRS_LHI_RECOVERY_MODE)IPSRS.hooks.lepasJendela('ipsrsOldReportReminder');}
  },'laporan');
  IPSRS.hooks.on('login:success',function(){IPSRS.hooks.tahanJendela('ipsrsOldReportReminder',10,'laporan');setTimeout(check,900);},'laporan');
  window.__ipsrsCheckOldReportReminder=check;
})();