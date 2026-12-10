
select cron.schedule(
  'lhi-discipline-scheduler-every-5-minutes',
  '*/5 * * * *',
  $$select public.run_lhi_discipline_scheduler();$$
);
