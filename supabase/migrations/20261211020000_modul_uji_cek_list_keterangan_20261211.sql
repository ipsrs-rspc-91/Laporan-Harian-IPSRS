-- Keterangan modul uji Cek List Utilitas disesuaikan dengan penjelasan KA IPSRS 11-12-2026:
-- dua tombol pilihan berada di jendela Tanggal & Jam, Form Input tetap tampil biasa.
update public.modul_uji
set keterangan = 'Di jendela Tanggal & Jam, setelah memilih jam: kiri OK Cek List (form biru; Kategori PEMERIKSAAN / INSPEKSI, Area Kerja LVMDP, Item LVMDP terisi otomatis) atau kanan OK LHI (form biasa).',
    updated_at = now()
where kode = 'cek-list-utilitas';
