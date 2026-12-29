-- Keputusan KA IPSRS 29-12-2026: Pantiarso (KASIE-ME, Kasie. ME-Workshop) boleh mengedit laporan semua tim
-- kecuali laporan KA IPSRS. Memakai Izin Edit Khusus dengan target SEMUA_TIM (lihat lib/laporan-akses.ts),
-- sehingga petugas baru nanti ikut tercakup. Dapat dicabut KA IPSRS dari panel Hak Akses (tombol Cabut).
-- Dicatat atas nama KA IPSRS, sama seperti bila izin diberikan dari panel Hak Akses.
do $mig$
declare
  v_pemberi record;
  v_penerima record;
  v_ada text;
  v_now timestamptz := now();
begin
  select staff_id, nama into v_pemberi from public.staff where role = 'KA_IPSRS' and status = 'Aktif' order by staff_id limit 1;
  select staff_id, nama into v_penerima from public.staff where staff_id = 'KASIE-ME' and status = 'Aktif';
  if v_pemberi.staff_id is null then raise exception 'KA IPSRS aktif tidak ditemukan.'; end if;
  if v_penerima.staff_id is null then raise exception 'Petugas KASIE-ME (Pantiarso) aktif tidak ditemukan.'; end if;

  select permission_id into v_ada from public.edit_permissions
  where granted_to_staff_id = v_penerima.staff_id and target_staff_id = 'SEMUA_TIM' limit 1;

  if v_ada is null then
    insert into public.edit_permissions(permission_id, granted_to_staff_id, granted_to_staff_name, target_staff_id, target_staff_name,
      is_active, granted_by_staff_id, granted_by_name, created_at, updated_at)
    values ('PERM-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)), v_penerima.staff_id, v_penerima.nama,
      'SEMUA_TIM', 'Semua tim (kecuali KA IPSRS)', true, v_pemberi.staff_id, v_pemberi.nama, v_now, v_now);
  else
    update public.edit_permissions set is_active = true, granted_to_staff_name = v_penerima.nama,
      granted_by_staff_id = v_pemberi.staff_id, granted_by_name = v_pemberi.nama, updated_at = v_now
    where permission_id = v_ada;
  end if;

  insert into public.audit_log(username, staff_id, action, report_id, keterangan, field_changed, old_value, new_value)
  values (v_pemberi.staff_id, v_pemberi.staff_id, 'SET_EDIT_PERMISSION', null,
    'Izin edit diaktifkan: ' || v_penerima.nama || ' untuk laporan Semua tim (kecuali KA IPSRS). Keputusan KA IPSRS 29-12-2026.',
    'is_active', case when v_ada is null then null else 'ada' end, 'true');
end $mig$;
