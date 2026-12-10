-- Fungsi schema private
-- Diekspor otomatis dari produksi Supabase (tcrmlhfsroyhaxdfwyll) oleh scripts/export-production-schema.mjs.
-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.

-- private.can_edit_report(p_staff_id text, p_role_snapshot text)
CREATE OR REPLACE FUNCTION private.can_edit_report(p_staff_id text, p_role_snapshot text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me text;
  myrole text;
  ownerrole text;
  admin_edit text;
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

  if myrole = 'ADMINISTRASI' then
    select upper(value) into admin_edit
    from public.access_settings
    where key = 'ADMINISTRASI_EDIT';
    return coalesce(admin_edit,'NONAKTIF') = 'AKTIF';
  end if;

  return exists(
    select 1
    from public.edit_permissions ep
    where ep.granted_to_staff_id = me
      and ep.target_staff_id = p_staff_id
      and ep.is_active = true
  );
end;
$function$;

-- private.can_view_report(p_staff_id text, p_role_snapshot text)
CREATE OR REPLACE FUNCTION private.can_view_report(p_staff_id text, p_role_snapshot text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me text;
  myrole text;
  ownerrole text;
  team_setting text;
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

  select upper(value) into team_setting
  from public.access_settings
  where key = 'LAPORAN_TIM';

  return coalesce(team_setting,'AKTIF') = 'AKTIF';
end;
$function$;

-- private.current_staff_id()
CREATE OR REPLACE FUNCTION private.current_staff_id()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.staff_id
  from public.staff s
  where s.auth_user_id = (select auth.uid())
    and s.status = 'Aktif'
  limit 1
$function$;

-- private.current_staff_role()
CREATE OR REPLACE FUNCTION private.current_staff_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.role
  from public.staff s
  where s.auth_user_id = (select auth.uid())
    and s.status = 'Aktif'
  limit 1
$function$;

-- private.prevent_report_owner_change()
CREATE OR REPLACE FUNCTION private.prevent_report_owner_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.staff_id is distinct from old.staff_id then
    raise exception 'staff_id laporan tidak boleh diubah.';
  end if;
  return new;
end;
$function$;

-- private.protect_report_identity()
CREATE OR REPLACE FUNCTION private.protect_report_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.staff_id is distinct from old.staff_id
     or new.nama_snapshot is distinct from old.nama_snapshot
     or new.bidang_snapshot is distinct from old.bidang_snapshot
     or new.role_snapshot is distinct from old.role_snapshot
     or new.created_by_username is distinct from old.created_by_username
     or new.created_by_staff_id is distinct from old.created_by_staff_id
     or new.created_by_name is distinct from old.created_by_name
     or new.created_by_role is distinct from old.created_by_role
  then
    raise exception 'Identitas pemilik laporan tidak dapat diubah';
  end if;
  return new;
end;
$function$;
