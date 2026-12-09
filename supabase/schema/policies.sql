-- RLS policy schema public
-- Diekspor otomatis dari produksi Supabase (tcrmlhfsroyhaxdfwyll) oleh scripts/export-production-schema.mjs.
-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.

create policy "access_settings_read_ka" on public.access_settings as PERMISSIVE for SELECT to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) AND (key <> 'LHI_RESET_CODE_HASH'::text)));

create policy "audit_log_select_authorized" on public.audit_log as PERMISSIVE for SELECT to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text) OR ((( SELECT private.current_staff_role() AS current_staff_role) = 'ADMINISTRASI'::text) AND ((report_id IS NULL) OR (EXISTS ( SELECT 1
   FROM reports r
  WHERE ((r.report_id = audit_log.report_id) AND ( SELECT private.can_view_report(r.staff_id, r.role_snapshot) AS can_view_report))))))));

create policy "edit_permissions_read_ka" on public.edit_permissions as PERMISSIVE for SELECT to authenticated
  using ((( SELECT private.current_staff_role() AS current_staff_role) = 'KA_IPSRS'::text));

create policy "authenticated_read_master_data" on public.master_data as PERMISSIVE for SELECT to authenticated
  using ((is_active = true));

create policy "migration_errors_read_admins" on public.migration_errors as PERMISSIVE for SELECT to authenticated
  using ((( SELECT private.current_staff_role() AS current_staff_role) = ANY (ARRAY['KA_IPSRS'::text, 'ADMINISTRASI'::text])));

create policy "report_history_select_authorized" on public.report_history as PERMISSIVE for SELECT to authenticated
  using (((( SELECT private.current_staff_role() AS current_staff_role) = ANY (ARRAY['KA_IPSRS'::text, 'ADMINISTRASI'::text])) AND (EXISTS ( SELECT 1
   FROM reports r
  WHERE ((r.report_id = report_history.report_id) AND ( SELECT private.can_view_report(r.staff_id, r.role_snapshot) AS can_view_report))))));

create policy "reports_select_authorized" on public.reports as PERMISSIVE for SELECT to authenticated
  using (((deleted_at IS NULL) AND ( SELECT private.can_view_report(reports.staff_id, reports.role_snapshot) AS can_view_report)));
