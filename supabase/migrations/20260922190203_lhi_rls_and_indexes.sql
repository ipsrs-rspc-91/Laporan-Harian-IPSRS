create index if not exists master_data_parent_idx on public.master_data(parent_id);

create policy "authenticated_read_staff"
on public.staff for select to authenticated using (true);

create policy "authenticated_read_reports"
on public.reports for select to authenticated using (true);

create policy "staff_insert_own_report"
on public.reports for insert to authenticated
with check (
  staff_id = (select s.staff_id from public.staff s where s.auth_user_id = (select auth.uid()) limit 1)
);

create policy "staff_update_own_or_admin_report"
on public.reports for update to authenticated
using (
  staff_id = (select s.staff_id from public.staff s where s.auth_user_id = (select auth.uid()) limit 1)
  or exists (
    select 1 from public.staff s
    where s.auth_user_id = (select auth.uid())
      and s.role in ('KA_IPSRS','ADMINISTRASI')
  )
)
with check (
  staff_id = (select s.staff_id from public.staff s where s.auth_user_id = (select auth.uid()) limit 1)
  or exists (
    select 1 from public.staff s
    where s.auth_user_id = (select auth.uid())
      and s.role in ('KA_IPSRS','ADMINISTRASI')
  )
);

create policy "admins_read_report_history"
on public.report_history for select to authenticated
using (
  exists (
    select 1 from public.staff s
    where s.auth_user_id = (select auth.uid())
      and s.role in ('KA_IPSRS','ADMINISTRASI')
  )
);

create policy "admins_read_audit_log"
on public.audit_log for select to authenticated
using (
  exists (
    select 1 from public.staff s
    where s.auth_user_id = (select auth.uid())
      and s.role in ('KA_IPSRS','ADMINISTRASI')
  )
);

create policy "authenticated_read_master_data"
on public.master_data for select to authenticated using (is_active = true);
