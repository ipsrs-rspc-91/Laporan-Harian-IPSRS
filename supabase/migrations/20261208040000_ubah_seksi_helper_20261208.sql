-- Permintaan KA IPSRS 08-12-2026: Seksi/Tim "Helper" tidak dipakai lagi untuk petugas aktif.
-- Mardiyono menjadi Petugas Shift, Yosep Kurniawan Galang Narpathie menjadi Staf Workshop.
-- ID login (STAF-PENDAMPING-01 dan 02) tidak diubah supaya login dan riwayat tetap utuh.
-- Laporan lama tetap menyimpan peran dan Seksi/Tim saat laporan itu dibuat (snapshot).
update public.staff
   set role = 'PETUGAS_SHIFT', bidang = 'Shift', jabatan = 'Petugas Shift'
 where staff_id = 'STAF-PENDAMPING-01' and nama = 'Mardiyono';

update public.staff
   set role = 'STAF', bidang = 'Workshop', jabatan = 'Staf Workshop'
 where staff_id = 'STAF-PENDAMPING-02' and nama = 'Yosep Kurniawan Galang Narpathie';
