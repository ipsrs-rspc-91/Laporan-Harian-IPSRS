-- Jadwal pg_cron
-- Diekspor otomatis dari produksi Supabase (tcrmlhfsroyhaxdfwyll) oleh scripts/export-production-schema.mjs.
-- Referensi struktur; perubahan tetap dibuat melalui supabase/migrations.

-- lhi-discipline-scheduler-every-5-minutes (active=true)
select cron.schedule('lhi-discipline-scheduler-every-5-minutes', '*/5 * * * *', $cron$select public.run_lhi_discipline_scheduler();$cron$);
