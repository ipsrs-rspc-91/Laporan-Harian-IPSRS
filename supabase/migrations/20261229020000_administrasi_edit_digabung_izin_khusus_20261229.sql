-- Keputusan KA IPSRS 29-12-2026: saklar "Administrasi — Izin Edit" (access_settings ADMINISTRASI_EDIT)
-- digabung ke Izin Edit Khusus. Hak edit laporan petugas lain kini hanya dari Izin Edit Khusus
-- (edit_permissions), termasuk target SEMUA_TIM "Semua tim (kecuali KA IPSRS)".
--
-- 1. Agar tidak ada hak yang hilang: bila saklar ADMINISTRASI_EDIT sedang AKTIF, setiap petugas
--    ADMINISTRASI yang aktif diberi Izin Edit Khusus target SEMUA_TIM atas nama KA IPSRS.
-- 2. private.can_edit_report disamakan dengan aturan server (lib/laporan-akses.ts): cabang ADMINISTRASI
--    dibuang dan target SEMUA_TIM dikenali. Fungsi ini tidak dipakai kebijakan RLS mana pun saat ini,
--    tetapi tetap disamakan agar tidak ada dua aturan berbeda.
-- Baris ADMINISTRASI_EDIT di access_settings dibiarkan sebagai catatan sejarah; tidak dibaca lagi.
do $mig$
declare
  v_saklar text;
  v_pemberi record;
  r record;
  v_ada text;
  v_now timestamptz := now();
begin
  select upper(value) into v_saklar from public.access_settings where key = 'ADMINISTRASI_EDIT';
  if coalesce(v_saklar, 'NONAKTIF') = 'AKTIF' then
    select staff_id, nama into v_pemberi from public.staff where role = 'KA_IPSRS' and status = 'Aktif' order by staff_id limit 1;
    if v_pemberi.staff_id is null then raise exception 'KA IPSRS aktif tidak ditemukan.'; end if;
    for r in select staff_id, nama from public.staff where upper(role) = 'ADMINISTRASI' and status = 'Aktif' order by staff_id loop
      v_ada := null;
      select permission_id into v_ada from public.edit_permissions
      where granted_to_staff_id = r.staff_id and target_staff_id = 'SEMUA_TIM' limit 1;
      if v_ada is null then
        insert into public.edit_permissions(permission_id, granted_to_staff_id, granted_to_staff_name, target_staff_id, target_staff_name,
          is_active, granted_by_staff_id, granted_by_name, created_at, updated_at)
        values ('PERM-' || upper(substr(md5(random()::text || clock_timestamp()::text || r.staff_id), 1, 8)), r.staff_id, r.nama,
          'SEMUA_TIM', 'Semua tim (kecuali KA IPSRS)', true, v_pemberi.staff_id, v_pemberi.nama, v_now, v_now);
      else
        update public.edit_permissions set is_active = true, granted_to_staff_name = r.nama,
          granted_by_staff_id = v_pemberi.staff_id, granted_by_name = v_pemberi.nama, updated_at = v_now
        where permission_id = v_ada;
      end if;
      insert into public.audit_log(username, staff_id, action, report_id, keterangan, field_changed, old_value, new_value)
      values (v_pemberi.staff_id, v_pemberi.staff_id, 'SET_EDIT_PERMISSION', null,
        'Izin edit diaktifkan: ' || r.nama || ' untuk laporan Semua tim (kecuali KA IPSRS). Pengganti saklar Administrasi Izin Edit yang digabung ke Izin Edit Khusus (keputusan KA IPSRS 29-12-2026).',
        'is_active', case when v_ada is null then null else 'ada' end, 'true');
    end loop;
  end if;
end $mig$;

create or replace function private.can_edit_report(p_staff_id text, p_role_snapshot text)
 returns boolean
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  me text;
  myrole text;
  ownerrole text;
begin
  me := private.current_staff_id();
  myrole := private.current_staff_role();

  if me is null then return false; end if;
  if myrole = 'KA_IPSRS' then return true; end if;
  if p_staff_id = me then return true; end if;
  if upper(coalesce(p_role_snapshot,'')) = 'KA_IPSRS' then return false; end if;

  select upper(coalesce(s.role,'')) into ownerrole
  from public.staff s
  where s.staff_id = p_staff_id
    and s.status = 'Aktif'
  limit 1;

  if ownerrole = 'KA_IPSRS' then return false; end if;

  return exists(
    select 1
    from public.edit_permissions ep
    where ep.granted_to_staff_id = me
      and ep.target_staff_id in (p_staff_id, 'SEMUA_TIM')
      and ep.is_active = true
  );
end;
$function$;
