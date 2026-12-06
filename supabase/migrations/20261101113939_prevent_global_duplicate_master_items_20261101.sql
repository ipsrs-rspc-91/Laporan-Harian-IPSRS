create or replace function public.prevent_duplicate_master_item()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  normalized_name text;
  lock_key bigint;
begin
  if upper(coalesce(new.data_type,'')) <> 'ITEM' or coalesce(new.is_active,true) is not true then
    return new;
  end if;

  -- Normalize case, whitespace and punctuation consistently across every work area.
  normalized_name := lower(regexp_replace(btrim(coalesce(new.name,'')), '[^[:alnum:]]+', ' ', 'g'));
  normalized_name := btrim(regexp_replace(normalized_name, '[[:space:]]+', ' ', 'g'));
  if normalized_name = '' then
    return new;
  end if;

  -- Lock by normalized item name only (no parent_id), so concurrent inserts
  -- into different areas cannot create a global duplicate.
  lock_key := hashtextextended(normalized_name, 0);
  perform pg_catalog.pg_advisory_xact_lock(lock_key);

  if exists (
    select 1
    from public.master_data m
    where upper(m.data_type) = 'ITEM'
      and coalesce(m.is_active,true) = true
      and lower(regexp_replace(btrim(coalesce(m.name,'')), '[^[:alnum:]]+', ' ', 'g')) = normalized_name
      and m.id is distinct from new.id
  ) then
    raise exception 'ITEM SUDAH TERDAFTAR pada master item IPSRS. Duplikasi lintas area diblokir.'
      using errcode = '23505';
  end if;

  return new;
end;
$function$;
