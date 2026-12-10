
-- Stage 1: close direct client access to LHI recovery backups.
ALTER TABLE public.lhi_access_settings_backup_20261102 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_agung_obligations_backup_20261102 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_cron_job_backup_20261102 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_discipline_scheduler_backup_20261102 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_incidents_backup_20261102 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_staff_agung_backup_20261102 ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.lhi_access_settings_backup_20261102,
  public.lhi_agung_obligations_backup_20261102,
  public.lhi_cron_job_backup_20261102,
  public.lhi_discipline_scheduler_backup_20261102,
  public.lhi_incidents_backup_20261102,
  public.lhi_staff_agung_backup_20261102
FROM PUBLIC, anon, authenticated, service_role;

-- Recovery snapshots are read-only to the server role. The postgres owner retains
-- full administrative access for controlled restoration.
GRANT SELECT ON TABLE
  public.lhi_access_settings_backup_20261102,
  public.lhi_agung_obligations_backup_20261102,
  public.lhi_cron_job_backup_20261102,
  public.lhi_discipline_scheduler_backup_20261102,
  public.lhi_incidents_backup_20261102,
  public.lhi_staff_agung_backup_20261102
TO service_role;

-- Keep the reset hash inaccessible to all authenticated application users,
-- including KA IPSRS. The reset-verification Edge Function uses service_role,
-- which bypasses RLS and continues to read the hash server-side.
DROP POLICY IF EXISTS access_settings_read_ka ON public.access_settings;
CREATE POLICY access_settings_read_ka
ON public.access_settings
FOR SELECT
TO authenticated
USING (
  (SELECT private.current_staff_role()) = 'KA_IPSRS'
  AND key <> 'LHI_RESET_CODE_HASH'
);

DROP POLICY IF EXISTS access_settings_insert_ka ON public.access_settings;
CREATE POLICY access_settings_insert_ka
ON public.access_settings
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.current_staff_role()) = 'KA_IPSRS'
  AND key <> 'LHI_RESET_CODE_HASH'
);

DROP POLICY IF EXISTS access_settings_update_ka ON public.access_settings;
CREATE POLICY access_settings_update_ka
ON public.access_settings
FOR UPDATE
TO authenticated
USING (
  (SELECT private.current_staff_role()) = 'KA_IPSRS'
  AND key <> 'LHI_RESET_CODE_HASH'
)
WITH CHECK (
  (SELECT private.current_staff_role()) = 'KA_IPSRS'
  AND key <> 'LHI_RESET_CODE_HASH'
);

DROP POLICY IF EXISTS access_settings_delete_ka ON public.access_settings;
CREATE POLICY access_settings_delete_ka
ON public.access_settings
FOR DELETE
TO authenticated
USING (
  (SELECT private.current_staff_role()) = 'KA_IPSRS'
  AND key <> 'LHI_RESET_CODE_HASH'
);
