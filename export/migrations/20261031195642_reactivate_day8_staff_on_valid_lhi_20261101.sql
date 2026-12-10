
create or replace function public.reactivate_lhi_staff_after_report()
returns trigger
language plpgsql
security definer
set search_path=public,pg_temp
as $$
begin
 if new.deleted_at is null then
  update public.staff
  set status='Aktif'
  where staff_id=new.staff_id and status='Nonaktif_LHI_HARI_8';
 end if;
 return new;
end;
$$;
drop trigger if exists trg_reactivate_lhi_staff_after_report on public.reports;
create trigger trg_reactivate_lhi_staff_after_report
after insert or update of deleted_at,tanggal on public.reports
for each row execute function public.reactivate_lhi_staff_after_report();
