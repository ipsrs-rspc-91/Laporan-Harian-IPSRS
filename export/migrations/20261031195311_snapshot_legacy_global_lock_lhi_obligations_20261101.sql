
insert into public.lhi_discipline_obligations(incident_id,staff_id,required_date)
select 1,s.staff_id,d.day::date
from public.staff s
cross join generate_series((now() at time zone 'Asia/Jakarta')::date-8,(now() at time zone 'Asia/Jakarta')::date,interval '1 day') d(day)
where coalesce(s.role,'') <> 'KA_IPSRS'
  and s.status='Aktif'
  and not exists(select 1 from public.reports r where r.staff_id=s.staff_id and r.tanggal=d.day::date and r.deleted_at is null)
on conflict(incident_id,staff_id,required_date) do nothing;
