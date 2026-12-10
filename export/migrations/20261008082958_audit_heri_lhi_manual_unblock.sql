insert into public.audit_log
 (username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
 values
 ('SYSTEM','STAF-WORKSHOP-02','ADMIN_UNBLOCK_LHI_7_HARI',null,
  'Aktivasi kembali Heri Septiawan oleh otorisasi KA IPSRS; pengecualian sementara sampai 15/10/2026 23:59 WIB.',
  'status,lhi_manual_unblock_until','DIBLOKIR_LHI_7_HARI','Aktif sampai 2026-10-15T23:59:59+07:00');
