-- Keputusan KA IPSRS 13-12-2026: laporan RPT1796959532541-84D684 (Sulaiman, STAF-ME-01) bertanggal 13-12-2026 yang
-- diinput 11-12-2026 (tanggal masa depan saat itu, temuan audit ulang 12-12-2026) dihapus. Penghapusan dilakukan sama
-- seperti tombol Hapus di aplikasi: laporan diarsipkan (deleted_at diisi, versi naik satu), tidak dihapus permanen,
-- dan dicatat di Jejak Audit sebagai DELETE_REPORT atas nama KA IPSRS.
-- Diuji di produksi 13-12-2026 dalam blok yang dibatalkan: 1 baris terarsip, versi 1 menjadi 2, hitungan hari tanpa
-- LHI Sulaiman tetap hari ke-2 (ada LHI sah lain pada 11-12-2026), sehingga tidak memicu peringatan atau blokir.
-- Hanya berjalan bila laporan masih aktif, sehingga aman bila dijalankan ulang.
-- Rollback: update public.reports set deleted_at=null, deleted_by_staff_id=null, deleted_by_name=null,
--   delete_reason=null, version=version+1 where report_id='RPT1796959532541-84D684';
do $$
declare v_old integer;
begin
  select version into v_old from public.reports
   where report_id = 'RPT1796959532541-84D684' and deleted_at is null;
  if v_old is null then
    return;
  end if;
  update public.reports
     set deleted_at = now(),
         deleted_by_staff_id = 'KAIPSRS',
         deleted_by_name = 'Herry Hidayat',
         delete_reason = 'Dihapus atas keputusan KA IPSRS 13-12-2026: laporan bertanggal masa depan (13-12-2026) yang diinput 11-12-2026.',
         updated_at = now(),
         updated_by_staff_id = 'KAIPSRS',
         updated_by_name = 'Herry Hidayat',
         updated_by_role = 'KA_IPSRS',
         version = v_old + 1
   where report_id = 'RPT1796959532541-84D684' and deleted_at is null;
  insert into public.audit_log(username, staff_id, action, report_id, keterangan, old_value, new_value, version_before, version_after)
  values ('KAIPSRS', 'KAIPSRS', 'DELETE_REPORT', 'RPT1796959532541-84D684',
          'Dihapus atas keputusan KA IPSRS 13-12-2026: laporan bertanggal masa depan (13-12-2026) yang diinput 11-12-2026.',
          '', 'Dihapus atas keputusan KA IPSRS 13-12-2026', v_old, v_old + 1);
end $$;
