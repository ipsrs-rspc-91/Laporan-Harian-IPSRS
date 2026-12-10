
create schema if not exists private;

create or replace function private.current_staff_id()
returns text
language sql
security definer
set search_path=''
stable
as $$
  select s.staff_id
  from public.staff s
  where s.auth_user_id = (select auth.uid())
    and s.status = 'Aktif'
  limit 1
$$;

create or replace function private.current_staff_role()
returns text
language sql
security definer
set search_path=''
stable
as $$
  select s.role
  from public.staff s
  where s.auth_user_id = (select auth.uid())
    and s.status = 'Aktif'
  limit 1
$$;

create or replace function private.can_view_report(p_staff_id text,p_role_snapshot text)
returns boolean
language plpgsql
security definer
set search_path=''
stable
as $$
declare me text; myrole text; team_setting text;
begin
  me := private.current_staff_id();
  myrole := private.current_staff_role();
  if me is null then return false; end if;
  if myrole = 'KA_IPSRS' then return true; end if;
  if p_staff_id = me then return true; end if;
  if p_role_snapshot = 'KA_IPSRS' then return false; end if;
  select upper(value) into team_setting from public.access_settings where key='LAPORAN_TIM';
  return coalesce(team_setting,'AKTIF')='AKTIF';
end;
$$;

create or replace function private.can_edit_report(p_staff_id text,p_role_snapshot text)
returns boolean
language plpgsql
security definer
set search_path=''
stable
as $$
declare me text; myrole text;
begin
  me := private.current_staff_id();
  myrole := private.current_staff_role();
  if me is null then return false; end if;
  if myrole = 'KA_IPSRS' then return true; end if;
  if p_staff_id = me then return true; end if;
  if p_role_snapshot = 'KA_IPSRS' then return false; end if;
  return exists(
    select 1 from public.edit_permissions ep
    where ep.granted_to_staff_id=me and ep.is_active=true
  );
end;
$$;

revoke all on function private.current_staff_id() from public, anon, authenticated;
revoke all on function private.current_staff_role() from public, anon, authenticated;
revoke all on function private.can_view_report(text,text) from public, anon, authenticated;
revoke all on function private.can_edit_report(text,text) from public, anon, authenticated;

alter table public.reports enable row level security;
alter table public.staff enable row level security;
alter table public.access_settings enable row level security;
alter table public.edit_permissions enable row level security;
alter table public.report_history enable row level security;
alter table public.audit_log enable row level security;
alter table public.master_data enable row level security;
alter table public.migration_errors enable row level security;

drop policy if exists authenticated_read_reports on public.reports;
drop policy if exists staff_insert_own_report on public.reports;
drop policy if exists staff_update_own_or_admin_report on public.reports;

create policy reports_select_authorized on public.reports
for select to authenticated
using ((select private.can_view_report(staff_id,role_snapshot)));

create policy reports_insert_own on public.reports
for insert to authenticated
with check (staff_id=(select private.current_staff_id()));

create policy reports_update_authorized on public.reports
for update to authenticated
using ((select private.can_edit_report(staff_id,role_snapshot)))
with check (staff_id=(select private.current_staff_id()) or (select private.current_staff_role())='KA_IPSRS');

drop policy if exists "admins insert access settings" on public.access_settings;
drop policy if exists "admins update access settings" on public.access_settings;
drop policy if exists "admins delete access settings" on public.access_settings;
drop policy if exists "authenticated read access settings" on public.access_settings;
create policy access_settings_read_ka on public.access_settings for select to authenticated using ((select private.current_staff_role())='KA_IPSRS');
create policy access_settings_insert_ka on public.access_settings for insert to authenticated with check ((select private.current_staff_role())='KA_IPSRS');
create policy access_settings_update_ka on public.access_settings for update to authenticated using ((select private.current_staff_role())='KA_IPSRS') with check ((select private.current_staff_role())='KA_IPSRS');
create policy access_settings_delete_ka on public.access_settings for delete to authenticated using ((select private.current_staff_role())='KA_IPSRS');

drop policy if exists "authenticated read edit permissions" on public.edit_permissions;
drop policy if exists "admins insert edit permissions" on public.edit_permissions;
drop policy if exists "admins update edit permissions" on public.edit_permissions;
drop policy if exists "admins delete edit permissions" on public.edit_permissions;
create policy edit_permissions_read_ka on public.edit_permissions for select to authenticated using ((select private.current_staff_role())='KA_IPSRS');
create policy edit_permissions_insert_ka on public.edit_permissions for insert to authenticated with check ((select private.current_staff_role())='KA_IPSRS');
create policy edit_permissions_update_ka on public.edit_permissions for update to authenticated using ((select private.current_staff_role())='KA_IPSRS') with check ((select private.current_staff_role())='KA_IPSRS');
create policy edit_permissions_delete_ka on public.edit_permissions for delete to authenticated using ((select private.current_staff_role())='KA_IPSRS');

drop policy if exists admins_read_report_history on public.report_history;
create policy report_history_read_admins on public.report_history for select to authenticated using ((select private.current_staff_role()) in ('KA_IPSRS','ADMINISTRASI'));

drop policy if exists admins_read_audit_log on public.audit_log;
create policy audit_log_read_admins on public.audit_log for select to authenticated using ((select private.current_staff_role()) in ('KA_IPSRS','ADMINISTRASI'));

drop policy if exists authenticated_read_staff on public.staff;
create policy authenticated_read_staff on public.staff for select to authenticated using (true);

drop policy if exists authenticated_read_master_data on public.master_data;
create policy authenticated_read_master_data on public.master_data for select to authenticated using (is_active=true);

drop policy if exists "admins read migration errors" on public.migration_errors;
create policy migration_errors_read_admins on public.migration_errors for select to authenticated using ((select private.current_staff_role()) in ('KA_IPSRS','ADMINISTRASI'));

create or replace function private.protect_report_identity()
returns trigger
language plpgsql
set search_path=''
as $$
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
$$;

drop trigger if exists trg_protect_report_identity on public.reports;
create trigger trg_protect_report_identity
before update on public.reports
for each row execute function private.protect_report_identity();

create index if not exists idx_reports_staff_date on public.reports(staff_id,tanggal);
create index if not exists idx_reports_bidang_date on public.reports(bidang_snapshot,tanggal);
create index if not exists idx_edit_permissions_grantee_active on public.edit_permissions(granted_to_staff_id,is_active);
