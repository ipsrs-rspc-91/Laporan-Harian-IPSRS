grant usage on schema private to authenticated;
grant execute on function private.current_staff_id() to authenticated;
grant execute on function private.current_staff_role() to authenticated;
grant execute on function private.can_view_report(text,text) to authenticated;
grant execute on function private.can_edit_report(text,text) to authenticated;
