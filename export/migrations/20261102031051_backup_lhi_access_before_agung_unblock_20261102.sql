create table public.lhi_access_settings_backup_20261102 as select now() as backed_up_at, * from public.access_settings;
create table public.lhi_staff_agung_backup_20261102 as select now() as backed_up_at, * from public.staff where staff_id = 'KASIE-ELEKTROMEDIK';
create table public.lhi_incidents_backup_20261102 as select now() as backed_up_at, * from public.lhi_discipline_incidents;
create table public.lhi_agung_obligations_backup_20261102 as select now() as backed_up_at, * from public.lhi_discipline_obligations where staff_id = 'KASIE-ELEKTROMEDIK';
create table public.lhi_cron_job_backup_20261102 as select now() as backed_up_at, jobid, schedule, command, nodename, nodeport, database, username, active, jobname from cron.job where command ilike '%run_lhi_discipline_scheduler%';
