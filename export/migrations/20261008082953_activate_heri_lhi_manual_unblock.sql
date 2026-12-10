update public.staff
 set status='Aktif',
     lhi_manual_unblock_until='2026-10-15T23:59:59+07:00'::timestamptz,
     updated_at=now()
 where staff_id='STAF-WORKSHOP-02'
   and nama='Heri Septiawan'
   and role='STAF'
   and bidang='Workshop';
