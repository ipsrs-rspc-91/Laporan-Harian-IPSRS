
CREATE INDEX IF NOT EXISTS lhi_recovery_challenges_incident_idx
  ON public.lhi_recovery_challenges(incident_id);
CREATE INDEX IF NOT EXISTS lhi_recovery_sessions_incident_idx
  ON public.lhi_recovery_sessions(incident_id);
CREATE INDEX IF NOT EXISTS lhi_recovery_sessions_staff_idx
  ON public.lhi_recovery_sessions(staff_id);

CREATE OR REPLACE FUNCTION public.get_lhi_grace_status_v2()
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
  WITH latest AS (
    SELECT * FROM public.lhi_discipline_incidents
    WHERE status IN ('LOCKED','GRACE')
    ORDER BY incident_id DESC LIMIT 1
  ), members AS (
    SELECT o.staff_id, max(s.nama) AS nama, max(s.status) AS employment_status,
      max(o.completed_at) AS completed_at,
      CASE WHEN max(s.status) IS DISTINCT FROM 'Aktif' THEN 'EXCLUDED_INACTIVE'
           WHEN bool_or(o.completed_at IS NOT NULL) THEN 'COMPLETED'
           ELSE 'PENDING' END AS obligation_status
    FROM public.lhi_discipline_obligations o
    JOIN latest i ON i.incident_id=o.incident_id
    LEFT JOIN public.staff s ON s.staff_id=o.staff_id
    GROUP BY o.staff_id
  )
  SELECT jsonb_build_object(
    'incident_id',(SELECT incident_id FROM latest),
    'snapshot_total',(SELECT count(*) FROM members),
    'completed',(SELECT count(*) FROM members WHERE obligation_status='COMPLETED'),
    'pending',(SELECT count(*) FROM members WHERE obligation_status='PENDING'),
    'excluded',(SELECT count(*) FROM members WHERE obligation_status='EXCLUDED_INACTIVE'),
    'members',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'staff_id',staff_id,'nama',nama,'current_employment_status',employment_status,
      'employment_status_at_snapshot',employment_status,'obligation_status',obligation_status,
      'completed_at',completed_at
    ) ORDER BY nama,staff_id) FROM members),'[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.open_lhi_global_grace_v2(p_recovery_session_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_auth jsonb;
BEGIN
  v_auth := public.validate_lhi_recovery_session(p_recovery_session_token_hash,'apiStartLhiGrace');
  IF COALESCE((v_auth->>'ok')::boolean,false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok',false,'reason','RECOVERY_SESSION_INVALID');
  END IF;
  RETURN jsonb_build_object('ok',false,'reason','SAFE_CUTOVER_REQUIRED',
    'message','Pembukaan blokir ditahan sampai snapshot v2 dan prosedur pemulihan produksi tervalidasi.');
END;
$$;
