CREATE TABLE IF NOT EXISTS public.lhi_discipline_scheduler_backup_20261102 AS
SELECT now() AS backed_up_at,
       pg_get_functiondef('public.run_lhi_discipline_scheduler()'::regprocedure) AS function_definition;

DO $repair$
DECLARE
  v_definition text;
  v_old_loop text := 'for v_stage in 0..8 loop';
  v_new_loop text := 'for v_stage in 0..3650 loop';
  v_anchor text := '  -- Mark snapshot duties completed as reports arrive.';
  v_extension text := $extension$
  -- Extend an active global-lock incident with today's missing LHI duties.
  -- This keeps the incident counter current after the initial 9-day snapshot.
  select incident_id into v_incident
  from public.lhi_discipline_incidents
  where status in ('GRACE','LOCKED')
  order by incident_id desc
  limit 1;

  if v_incident is not null then
    insert into public.lhi_discipline_obligations(incident_id,staff_id,required_date)
    select v_incident,s.staff_id,v_today
    from public.staff s
    where coalesce(s.role,'') <> 'KA_IPSRS'
      and s.status in ('Aktif','Nonaktif_LHI_HARI_8')
      and not exists (
        select 1
        from public.reports r
        where r.staff_id=s.staff_id
          and r.tanggal=v_today
          and r.deleted_at is null
      )
    on conflict(incident_id,staff_id,required_date) do nothing;
  end if;

$extension$;
BEGIN
  v_definition := pg_get_functiondef('public.run_lhi_discipline_scheduler()'::regprocedure);

  IF position(v_old_loop in v_definition) = 0 THEN
    RAISE EXCEPTION 'Backup aman, tetapi pola loop scheduler tidak ditemukan; perubahan dibatalkan.';
  END IF;
  IF position(v_anchor in v_definition) = 0 THEN
    RAISE EXCEPTION 'Backup aman, tetapi titik injeksi scheduler tidak ditemukan; perubahan dibatalkan.';
  END IF;

  v_definition := replace(v_definition, v_old_loop, v_new_loop);
  v_definition := replace(v_definition, v_anchor, v_extension || v_anchor);

  EXECUTE v_definition;
END
$repair$;
