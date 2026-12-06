
create or replace function public.run_lhi_discipline_scheduler()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_staff record;
  v_days integer;
  v_stage integer;
  v_event text;
  v_message text;
  v_recipient record;
  v_incident bigint;
  v_deadline timestamptz;
  v_pending integer;
  v_active_grace bigint;
  v_count integer := 0;
begin
  -- Resolve an existing 12-hour grace window first.
  select incident_id, deadline_at into v_active_grace, v_deadline
  from public.lhi_discipline_incidents
  where status = 'GRACE'
  order by incident_id desc limit 1;

  if v_active_grace is not null then
    select count(*) into v_pending
    from public.lhi_discipline_obligations
    where incident_id = v_active_grace and completed_at is null;
    if v_pending = 0 then
      update public.lhi_discipline_incidents
      set status='COMPLETED', completed_at=now()
      where incident_id=v_active_grace and status='GRACE';
      insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
      values('LHI_GLOBAL_BLOCK','NONAKTIF',now(),'SYSTEM','SYSTEM')
      on conflict(key) do update set value='NONAKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM','SYSTEM','LHI_GLOBAL_BLOCK_COMPLETED',null,'Semua kewajiban LHI pada snapshot insiden telah dipenuhi sebelum tenggat.','LHI_GLOBAL_BLOCK','AKTIF','NONAKTIF');
    elsif now() >= v_deadline then
      update public.lhi_discipline_incidents
      set status='EXPIRED', reactivated_at=now()
      where incident_id=v_active_grace and status='GRACE';
      insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
      values('LHI_GLOBAL_BLOCK','AKTIF',now(),'SYSTEM','SYSTEM')
      on conflict(key) do update set value='AKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM','SYSTEM','REACTIVATE_LHI_GLOBAL_BLOCK_TIMEOUT',null,'Masa kelonggaran 12 jam berakhir dan masih terdapat kewajiban LHI yang belum dipenuhi.','LHI_GLOBAL_BLOCK','NONAKTIF','AKTIF');
      insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
      select 'INCIDENT:'||v_active_grace||':GRACE_EXPIRED',s.staff_id,'Mode Blok Aplikasi diaktifkan kembali',
        'Masa kelonggaran 12 jam berakhir. Masih ada '||v_pending||' kewajiban LHI yang belum dipenuhi. Mode Blok Aplikasi kembali AKTIF.'
      from public.staff s
      where s.status='Aktif' or s.role='KA_IPSRS'
      on conflict(event_key,recipient_staff_id) do nothing;
    end if;
  end if;

  -- Process each active staff member and those disabled by this discipline rule.
  for v_staff in
    select staff_id,nama,role,status,lhi_manual_unblock_until
    from public.staff
    where coalesce(role,'') <> 'KA_IPSRS'
      and (status='Aktif' or status='Nonaktif_LHI_HARI_8')
    order by nama
  loop
    select count(*) into v_days
    from generate_series(0,8) g(day_offset)
    where not exists (
      select 1 from public.reports r
      where r.staff_id=v_staff.staff_id
        and r.tanggal=(v_today - g.day_offset::integer)
        and r.deleted_at is null
    )
    and not exists (
      select 1 from generate_series(0,g.day_offset-1) prior(day_offset)
      where exists (
        select 1 from public.reports r2
        where r2.staff_id=v_staff.staff_id
          and r2.tanggal=(v_today - prior.day_offset::integer)
          and r2.deleted_at is null
      )
    );

    -- Count consecutive missed calendar days from today backwards.
    v_days := 0;
    for v_stage in 0..8 loop
      exit when exists (
        select 1 from public.reports r
        where r.staff_id=v_staff.staff_id
          and r.tanggal=(v_today-v_stage)
          and r.deleted_at is null
      );
      v_days := v_days + 1;
    end loop;

    if v_days in (4,6,7) then
      v_event := v_staff.staff_id||':'||v_today::text||':DAY_'||v_days;
      v_message := case v_days
        when 4 then 'Peringatan 1: '||v_staff.nama||' belum mengisi LHI selama 4 hari kalender berturut-turut. Mohon segera mengingatkan dan melengkapi LHI.'
        when 6 then 'Peringatan 2: '||v_staff.nama||' belum mengisi LHI selama 6 hari kalender berturut-turut. Mohon segera mengingatkan dan melengkapi LHI.'
        else 'Peringatan 3: '||v_staff.nama||' belum mengisi LHI selama 7 hari kalender berturut-turut. Jika besok belum mengisi, status petugas akan dinonaktifkan.'
      end;
      insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
      select v_event,s.staff_id,'Peringatan LHI Hari ke-'||v_days,v_message
      from public.staff s
      where s.status='Aktif' or s.role='KA_IPSRS' or s.staff_id=v_staff.staff_id
      on conflict(event_key,recipient_staff_id) do nothing;
      get diagnostics v_count = row_count;
    end if;

    if v_days=8 and v_staff.status='Aktif' then
      update public.staff set status='Nonaktif_LHI_HARI_8'
      where staff_id=v_staff.staff_id and status='Aktif';
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM',v_staff.staff_id,'DEACTIVATE_LHI_DAY_8',null,'Status petugas dinonaktifkan otomatis pada hari ke-8 tanpa LHI.','status','Aktif','Nonaktif_LHI_HARI_8');
      v_event := v_staff.staff_id||':'||v_today::text||':DAY_8';
      insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
      select v_event,s.staff_id,'Petugas dinonaktifkan karena LHI',
        'Petugas '||v_staff.nama||' dinonaktifkan pada hari ke-8 karena belum mengisi LHI selama 8 hari kalender berturut-turut.'
      from public.staff s
      where s.status='Aktif' or s.role='KA_IPSRS' or s.staff_id=v_staff.staff_id
      on conflict(event_key,recipient_staff_id) do nothing;
    end if;

    if v_days>=9 then
      if v_staff.status='Nonaktif_LHI_HARI_8' then
        update public.staff set status='Aktif'
        where staff_id=v_staff.staff_id and status='Nonaktif_LHI_HARI_8';
        insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
        values('SYSTEM',v_staff.staff_id,'REACTIVATE_LHI_STAFF_DAY_9',null,'Status petugas diaktifkan kembali sesuai tahapan hari ke-9; blokir global mengambil alih.','status','Nonaktif_LHI_HARI_8','Aktif');
      end if;

      if not exists(select 1 from public.lhi_discipline_incidents where status='GRACE') then
        insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
        values('LHI_GLOBAL_BLOCK','AKTIF',now(),'SYSTEM','SYSTEM')
        on conflict(key) do update set value='AKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
        insert into public.lhi_discipline_incidents(started_at,deadline_at,status,started_by_staff_id,started_by_name)
        values(now(),now()+interval '12 hours','LOCKED','SYSTEM','SYSTEM')
        returning incident_id into v_incident;

        -- Snapshot every missing daily LHI obligation in the rolling 9-day incident window.
        insert into public.lhi_discipline_obligations(incident_id,staff_id,required_date)
        select v_incident,s.staff_id,d.day::date
        from public.staff s
        cross join generate_series(v_today-8,v_today,interval '1 day') d(day)
        where coalesce(s.role,'') <> 'KA_IPSRS'
          and s.status in ('Aktif','Nonaktif_LHI_HARI_8')
          and not exists(
            select 1 from public.reports r
            where r.staff_id=s.staff_id and r.tanggal=d.day::date and r.deleted_at is null
          )
        on conflict(incident_id,staff_id,required_date) do nothing;

        insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
        values('SYSTEM',v_staff.staff_id,'ACTIVATE_LHI_GLOBAL_BLOCK_DAY_9',null,
          'Mode Blok Aplikasi global diaktifkan karena '||v_staff.nama||' mencapai 9 hari kalender tanpa LHI. Snapshot kewajiban dibuat dengan tenggat kelonggaran 12 jam.',
          'LHI_GLOBAL_BLOCK','NONAKTIF','AKTIF');

        insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
        select 'INCIDENT:'||v_incident||':GLOBAL_LOCK',s.staff_id,'Mode Blok Aplikasi aktif',
          'Mode Blok Aplikasi aktif karena '||v_staff.nama||' tidak mengisi LHI selama 9 hari kalender berturut-turut. Hanya KA IPSRS yang dapat masuk melalui Reset.'
        from public.staff s
        where s.status='Aktif' or s.role='KA_IPSRS'
        on conflict(event_key,recipient_staff_id) do nothing;
      end if;
    end if;
  end loop;

  -- Mark snapshot duties completed as reports arrive.
  update public.lhi_discipline_obligations o
  set completed_at=now()
  where o.completed_at is null
    and exists(select 1 from public.reports r
      where r.staff_id=o.staff_id and r.tanggal=o.required_date and r.deleted_at is null);

  -- If a grace window is open, release early only when every snapshot duty is complete.
  select incident_id into v_active_grace
  from public.lhi_discipline_incidents where status='GRACE'
  order by incident_id desc limit 1;
  if v_active_grace is not null then
    select count(*) into v_pending from public.lhi_discipline_obligations
    where incident_id=v_active_grace and completed_at is null;
    if v_pending=0 then
      update public.lhi_discipline_incidents set status='COMPLETED',completed_at=now()
      where incident_id=v_active_grace and status='GRACE';
      insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
      values('LHI_GLOBAL_BLOCK','NONAKTIF',now(),'SYSTEM','SYSTEM')
      on conflict(key) do update set value='NONAKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM','SYSTEM','LHI_GLOBAL_BLOCK_COMPLETED',null,'Semua kewajiban LHI pada snapshot insiden telah dipenuhi.','LHI_GLOBAL_BLOCK','AKTIF','NONAKTIF');
    end if;
  end if;

  return jsonb_build_object('ok',true,'date_wib',v_today,'processed',true);
end;
$$;

revoke all on function public.run_lhi_discipline_scheduler() from public, anon, authenticated;
grant execute on function public.run_lhi_discipline_scheduler() to service_role;
