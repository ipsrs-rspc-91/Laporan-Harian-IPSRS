-- Ringkasan jenis tindakan jejak audit untuk layar Jejak Audit KA IPSRS (10-12-2026).
-- Hanya dibaca fungsi server ipsrs-api (kunci layanan). Pengguna login dan tamu tidak dapat membacanya.
-- security_invoker: tampilan ini mengikuti hak pembacanya, bukan hak pembuatnya.
create or replace view public.audit_log_jenis
  with (security_invoker = on) as
  select action, count(*)::integer as jumlah, max("timestamp") as terakhir
  from public.audit_log
  group by action;

revoke all on public.audit_log_jenis from public, anon, authenticated;
grant select on public.audit_log_jenis to service_role;

comment on view public.audit_log_jenis is 'Jumlah catatan jejak audit per jenis tindakan; dibaca aksi apiGetJejakAuditJenis (khusus KA IPSRS).';
