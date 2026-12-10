-- Modul uji coba pertama: Cek List Utilitas (permintaan KA IPSRS 11-12-2026, MASTER_PROJECT Bagian 6.4).
-- Mulai di tahap UJI_KA: hanya akun KA IPSRS yang melihat pilihan OK Cek List / OK LHI di Form Input.
insert into public.modul_uji (kode, nama, keterangan)
values ('cek-list-utilitas', 'Cek List Utilitas',
        'Setelah tanggal dan jam diisi ada pilihan OK Cek List (form biru; Kategori PEMERIKSAAN / INSPEKSI, Area Kerja LVMDP, Item LVMDP terisi otomatis) atau OK LHI (form biasa).')
on conflict (kode) do nothing;
