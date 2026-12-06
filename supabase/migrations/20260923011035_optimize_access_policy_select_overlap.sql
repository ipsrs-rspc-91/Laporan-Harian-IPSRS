
drop policy if exists "admins manage access settings" on public.access_settings;
drop policy if exists "admins manage edit permissions" on public.edit_permissions;

create policy "admins insert access settings"
on public.access_settings for insert to authenticated
with check (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
));

create policy "admins update access settings"
on public.access_settings for update to authenticated
using (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
))
with check (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
));

create policy "admins delete access settings"
on public.access_settings for delete to authenticated
using (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
));

create policy "admins insert edit permissions"
on public.edit_permissions for insert to authenticated
with check (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
));

create policy "admins update edit permissions"
on public.edit_permissions for update to authenticated
using (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
))
with check (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
));

create policy "admins delete edit permissions"
on public.edit_permissions for delete to authenticated
using (exists (
  select 1 from public.staff s
  where s.auth_user_id=(select auth.uid())
    and s.role in ('KA_IPSRS','ADMINISTRASI')
    and s.status='Aktif'
));
