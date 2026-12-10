create policy "authenticated_can_read_master_data"
on public.master_data for select to authenticated using (true);

insert into public.master_data (data_type,parent_id,name,sort_order,is_active) values
('KATEGORI',NULL,'PEMELIHARAAN RUTIN SESUAI JADWAL',1,true),
('KATEGORI',NULL,'PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART BARU',2,true),
('KATEGORI',NULL,'PEMELIHARAAN DILUAR JADWAL RUTIN',3,true),
('KATEGORI',NULL,'PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART BARU',4,true),
('KATEGORI',NULL,'PERBAIKAN SAJA',5,true),
('KATEGORI',NULL,'PERBAIKAN DENGAN PENGGANTIAN SPARE PART BARU',6,true),
('KATEGORI',NULL,'PENGGANTIAN ATAU PEMASANGAN UNIT /ALAT BARU (PERBAIKAN ATAU PASANG BARU)',7,true),
('KATEGORI',NULL,'PERMINTAAN PELAYANAN ( DILUAR PEMELIHARAAN DAN PERBAIKAN)',8,true),
('KATEGORI',NULL,'MONITORING DAN EVALUASI PEKERJAAN (INTERNAL)',9,true),
('KATEGORI',NULL,'MONITORING DAN EVALUASI PEKERJAAN (PIHAK KE-3)',10,true),
('KATEGORI',NULL,'RAPAT / PERTEMUAN / SOSIALISASI / PELATIHAN',11,true),
('KATEGORI',NULL,'DISPOSISI / MEMO',12,true),
('KATEGORI',NULL,'PROJEK RENOVASI',13,true),
('KATEGORI',NULL,'DISINFEKTAN',14,true),
('KATEGORI',NULL,'ANALISA',15,true),
('KATEGORI',NULL,'AIR BERSIH',16,true),
('KATEGORI',NULL,'CEK LIST HARIAN',17,true),
('KATEGORI',NULL,'CEK LIST MINGGUAN',18,true),
('KATEGORI',NULL,'CEK LIST BULANAN',19,true),
('KATEGORI',NULL,'TEKNIK BERSIH',20,true),
('KATEGORI',NULL,'UMUM / LAIN-nya',21,true)
on conflict do nothing;

insert into public.master_data (data_type,parent_id,name,sort_order,is_active) values
('AREA',NULL,'GENERAL MAINTENANCE',1,true),
('AREA',NULL,'SIPIL  ( Sanitary)',2,true),
('AREA',NULL,'SIPIL  ( Umum 1 )',3,true),
('AREA',NULL,'SIPIl   ( Umum 2 )',4,true),
('AREA',NULL,'SIPIL  ( Kontruksi Bangunan )',5,true),
('AREA',NULL,'M.E. ( Umum )',6,true),
('AREA',NULL,'M.E. ( Penerangan )',7,true),
('AREA',NULL,'M.E. ( Kelistrikan )',8,true),
('AREA',NULL,'M.E. ( AC / Tata Udara / CHILLER )',9,true),
('AREA',NULL,'M.E. ( Telekomunikasi / MA. TV )',10,true),
('AREA',NULL,'M.E. ( Sistem Air Besih )',11,true),
('AREA',NULL,'M.E. ( Boiler /Air Panas )',12,true),
('AREA',NULL,'M.E. ( Genset )',13,true),
('AREA',NULL,'M.E. ( Fire Alarm )',14,true),
('AREA',NULL,'M.E. ( Laundry )',15,true),
('AREA',NULL,'M.E. ( Lift  / Eskalator )',16,true),
('AREA',NULL,'M.E. ( Hydrant )',17,true),
('AREA',NULL,'ELEKTROMEDIK  ( Alat Medis )',18,true),
('AREA',NULL,'ELEKTROMEDIK  ( Umum )',19,true),
('AREA',NULL,'ELEKTROMEDIK  ( Gas Medis )',20,true),
('AREA',NULL,'KESLING ( Umum )',21,true),
('AREA',NULL,'KESLING ( Sistem IPAL )',22,true),
('AREA',NULL,'KITCHEN /DAPUR',23,true),
('AREA',NULL,'CEK LIST M.E. / UTILITI',24,true),
('AREA',NULL,'UMUM / Dan Lain - Lain',25,true)
on conflict do nothing;
