create or replace function public.set_report_created_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reports_server_created_at on public.reports;

create trigger trg_reports_server_created_at
before insert on public.reports
for each row
execute function public.set_report_created_at();
