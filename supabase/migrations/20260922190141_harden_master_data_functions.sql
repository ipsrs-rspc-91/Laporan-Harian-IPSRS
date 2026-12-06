create or replace function public.validate_master_data_parent()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.data_type in ('KATEGORI','AREA') and new.parent_id is not null then
    raise exception 'KATEGORI/AREA tidak boleh memiliki parent_id';
  end if;
  if new.data_type = 'ITEM' then
    if new.parent_id is null then raise exception 'ITEM wajib memiliki parent AREA'; end if;
    if not exists (select 1 from public.master_data p where p.id=new.parent_id and p.data_type='AREA') then
      raise exception 'Parent ITEM harus bertipe AREA';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.set_master_data_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at=now();
  return new;
end;
$$;
