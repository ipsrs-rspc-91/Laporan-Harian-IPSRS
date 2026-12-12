-- Modul uji Cek List Utilitas dibuka untuk seluruh petugas shift (permintaan KA IPSRS 12-12-2026, sesudah audit
-- komprehensif kode modul). Tahap Uji KA ke Bertahap dengan petugas terpilih semua akun PETUGAS_SHIFT yang aktif.
-- Petugas shift baru di kemudian hari ditambahkan lewat Hak Akses, kartu Modul Uji Coba, tombol Ubah petugas.
update public.modul_uji
set tahap = 'BERTAHAP',
    petugas_terpilih = (select coalesce(array_agg(staff_id order by staff_id), '{}')
                        from public.staff where role = 'PETUGAS_SHIFT' and status = 'Aktif'),
    keterangan = 'Di jendela Tanggal & Jam, setelah memilih jam: kiri OK Cek List (form biru "Input Cek List"; Kategori, Area Kerja, Item terisi otomatis; kolom Cek List Utilitas berisi angka pokok LVMDP dan Chiller yang wajib diisi; Ruang, Masalah / Kegiatan, Tindakan terisi otomatis) atau kanan OK LHI (form biasa). Minimal 1 cek list per shift dengan peringatan. Grafik Cek List di Laporan.',
    updated_at = now(),
    updated_by = 'KAIPSRS'
where kode = 'cek-list-utilitas' and tahap = 'UJI_KA';

insert into public.audit_log (username, staff_id, action, report_id, keterangan, field_changed, old_value, new_value)
select 'KAIPSRS', 'KAIPSRS', 'MODUL_UJI_DIUBAH', null,
       'Modul Cek List Utilitas dipindah dari Uji KA ke Bertahap untuk seluruh petugas shift aktif (permintaan KA IPSRS, lewat migrasi)',
       'modul_uji:cek-list-utilitas', 'UJI_KA', 'BERTAHAP'
where exists (select 1 from public.modul_uji where kode = 'cek-list-utilitas' and tahap = 'BERTAHAP'
              and updated_at > now() - interval '1 minute');
