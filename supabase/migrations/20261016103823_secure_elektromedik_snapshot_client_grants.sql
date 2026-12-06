-- Restrict the historical elektromedik report snapshot to backend/admin access only.
-- Preserve all snapshot rows and keep service_role privileges unchanged.
ALTER TABLE public.report_elektromedik_snapshot_20261012 ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.report_elektromedik_snapshot_20261012 FROM anon, authenticated;
