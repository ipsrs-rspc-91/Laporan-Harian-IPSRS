create or replace function public.protect_lhi_manual_unblock_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.lhi_manual_unblock_until is not null
     and old.lhi_manual_unblock_until > now()
     and new.status = 'Nonaktif_LHI_HARI_8'
     and old.status = 'Aktif' then
    new.status := old.status;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_lhi_manual_unblock_status on public.staff;
create trigger trg_protect_lhi_manual_unblock_status
before update of status on public.staff
for each row
execute function public.protect_lhi_manual_unblock_status();

comment on function public.protect_lhi_manual_unblock_status()
is 'Prevents the LHI discipline scheduler from deactivating a staff member while a valid manual LHI unblock window is active.';
