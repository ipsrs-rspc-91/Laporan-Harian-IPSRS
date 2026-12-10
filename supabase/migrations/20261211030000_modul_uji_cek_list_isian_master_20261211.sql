-- Isian otomatis Cek List Utilitas memakai Area Kerja dan Item yang sudah ada di data master (keputusan KA IPSRS 11-12-2026).
update public.modul_uji
set keterangan = 'Di jendela Tanggal & Jam, setelah memilih jam: kiri OK Cek List (form biru; Kategori PEMERIKSAAN / INSPEKSI, Area Kerja Cek List Utilitas, Item Cek List LVMDP + Gardu PLN + Chiller terisi otomatis) atau kanan OK LHI (form biasa).',
    updated_at = now()
where kode = 'cek-list-utilitas';
