
do $patch$
declare
  v_def text;
  v_old text := 'if not exists(select 1 from public.lhi_discipline_incidents where status=''GRACE'') then';
  v_new text := 'if not exists(select 1 from public.lhi_discipline_incidents where status in (''GRACE'',''LOCKED'')) and coalesce((select value from public.access_settings where key=''LHI_GLOBAL_BLOCK''),''NONAKTIF'') <> ''AKTIF'' then';
begin
  select pg_get_functiondef('public.run_lhi_discipline_scheduler()'::regprocedure) into v_def;
  if position(v_old in v_def)=0 then
    raise exception 'Scheduler guard pattern not found; refusing unsafe patch';
  end if;
  execute replace(v_def,v_old,v_new);
end
$patch$;
