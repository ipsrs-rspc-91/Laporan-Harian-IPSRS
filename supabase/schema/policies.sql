-- RLS policy schema public
-- Diekspor otomatis dari produksi Supabase (tcrmlhfsroyhaxdfwyll) oleh scripts/export-production-schema.mjs.
-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.

create policy "access_settings_delete_ka" on public.access_settings as PERMISSIVE for DELETE to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) AND (key <> 'LHI_RESET_CODE_HASH'::text)));

create policy "access_settings_insert_ka" on public.access_settings as PERMISSIVE for INSERT to authenticated
  with check (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) AND (key <> 'LHI_RESET_CODE_HASH'::text)));

create policy "access_settings_read_ka" on public.access_settings as PERMISSIVE for SELECT to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) AND (key <> 'LHI_RESET_CODE_HASH'::text)));

create policy "access_settings_update_ka" on public.access_settings as PERMISSIVE for UPDATE to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) AND (key <> 'LHI_RESET_CODE_HASH'::text)))
  with check (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) AND (key <> 'LHI_RESET_CODE_HASH'::text)));

create policy "audit_log_select_authorized" on public.audit_log as PERMISSIVE for SELECT to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) OR ((( SELECT private.current_staff_role() AS current_staff_role) = 'ADMINISTRASI'::text) AND ((report_id IS NULL) OR (EXISTS ( SELECT 1
   FROM reports r
  WHERE ((r.report_id = audit_log.report_id) AND ( SELECT private.can_view_report(r.staff_id, r.role_snapshot) AS can_view_report))))))));

create policy "edit_permissions_delete_ka" on public.edit_permissions as PERMISSIVE for DELETE to authenticated
  using ((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text));

create policy "edit_permissions_insert_ka" on public.edit_permissions as PERMISSIVE for INSERT to authenticated
  with check ((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text));

create policy "edit_permissions_read_ka" on public.edit_permissions as PERMISSIVE for SELECT to authenticated
  using ((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text));

create policy "edit_permissions_update_ka" on public.edit_permissions as PERMISSIVE for UPDATE to authenticated
  using ((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text))
  with check ((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text));

create policy "authenticated_read_master_data" on public.master_data as PERMISSIVE for SELECT to authenticated
  using ((is_active = true));

create policy "migration_errors_read_admins" on public.migration_errors as PERMISSIVE for SELECT to authenticated
  using ((( SELECT private.current_staff_role() AS current_staff_role) = ANY (ARRAY['KA_IPSRS'::text, 'ADMINISTRASI'::text])));

create policy "report_history_select_authorized" on public.report_history as PERMISSIVE for SELECT to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = ANY (ARRAY['KA_IPSRS'::text, 'ADMINISTRASI'::text])) AND (EXISTS ( SELECT 1
   FROM reports r
  WHERE ((r.report_id = report_history.report_id) AND ( SELECT private.can_view_report(r.staff_id, r.role_snapshot) AS can_view_report))))));

create policy "reports_insert_own" on public.reports as PERMISSIVE for INSERT to authenticated
  with check ((staff_id = ( SELECT private.current_staff_id() AS current_staff_id)));

create policy "reports_select_authorized" on public.reports as PERMISSIVE for SELECT to authenticated
  using (((deleted_at IS NULL) AND ( SELECT private.can_view_report(reports.staff_id, reports.role_snapshot) AS can_view_report)));

create policy "reports_update_authorized" on public.reports as PERMISSIVE for UPDATE to authenticated
  using (((deleted_at IS NULL) AND ( SELECT private.can_edit_report(reports.staff_id, reports.role_snapshot) AS can_edit_report)))
  with check (((deleted_at IS NULL) AND ( SELECT private.can_edit_report(reports.staff_id, reports.role_snapshot) AS can_edit_report)));
