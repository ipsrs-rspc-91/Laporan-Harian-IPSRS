-- Keamanan (audit 07-12-2026): lima fungsi SECURITY DEFINER LHI dapat dipanggil siapa saja
-- lewat /rest/v1/rpc dengan kunci publik aplikasi, termasuk lhi_admin_unblock yang membuka
-- blokir petugas hanya dengan menyebut ID KA IPSRS. Semua pemanggilan sah berasal dari
-- fungsi server ipsrs-api (service_role) atau dari fungsi database lain (pemilik fungsi),
-- sehingga hak publik dicabut tanpa mengubah perilaku aplikasi.

revoke execute on function public.lhi_admin_unblock(text, text) from public, anon, authenticated;
revoke execute on function public.lhi_discipline_status_all() from public, anon, authenticated;
revoke execute on function public.lhi_notifications_for(text, timestamp with time zone) from public, anon, authenticated;
revoke execute on function public.lhi_day_number(text, date) from public, anon, authenticated;
revoke execute on function public.lhi_last_valid_input_at(text) from public, anon, authenticated;
-- Fungsi trigger: tidak dipanggil langsung oleh siapa pun; trigger tetap berjalan.
revoke execute on function public.lhi_on_staff_reactivated() from public, anon, authenticated;

grant execute on function public.lhi_admin_unblock(text, text) to service_role;
grant execute on function public.lhi_discipline_status_all() to service_role;
grant execute on function public.lhi_notifications_for(text, timestamp with time zone) to service_role;
grant execute on function public.lhi_day_number(text, date) to service_role;
grant execute on function public.lhi_last_valid_input_at(text) to service_role;
