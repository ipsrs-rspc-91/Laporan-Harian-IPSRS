-- README Form Blok Bagian 6: layar Form Blok menampilkan nama petugas pemicu Mode Blok global.
-- Pemicu adalah petugas yang dipantau (status aktif) dengan hari ke-N 11 atau lebih.
-- Hanya dapat dipanggil oleh fungsi server (service_role), tidak dari browser.
create or replace function public.lhi_global_block_triggers()
returns table(staff_id text, nama text, jabatan text, hari_ke integer)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select s.staff_id, s.nama, s.jabatan, public.lhi_day_number(s.staff_id) as hari_ke
  from public.staff s
  where s.status = any(array['Aktif','DIBLOKIR_LHI_7_HARI','Nonaktif_LHI_HARI_8'])
    and public.lhi_day_number(s.staff_id) >= 11
  order by hari_ke desc, s.nama;
$$;

revoke all on function public.lhi_global_block_triggers() from public, anon, authenticated;
grant execute on function public.lhi_global_block_triggers() to service_role;
