
CREATE TABLE IF NOT EXISTS public.lhi_reset_attempts (
  ip_hash text PRIMARY KEY CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  attempt_count integer NOT NULL CHECK (attempt_count >= 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.lhi_recovery_challenges (
  nonce_hash text PRIMARY KEY CHECK (nonce_hash ~ '^[0-9a-f]{64}$'),
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  incident_id bigint NOT NULL REFERENCES public.lhi_discipline_incidents(incident_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
CREATE TABLE IF NOT EXISTS public.lhi_recovery_sessions (
  session_token_hash text PRIMARY KEY CHECK (session_token_hash ~ '^[0-9a-f]{64}$'),
  auth_user_id uuid NOT NULL,
  staff_id text NOT NULL REFERENCES public.staff(staff_id),
  staff_name text NOT NULL,
  role text NOT NULL CHECK (role = 'KA_IPSRS'),
  incident_id bigint NOT NULL REFERENCES public.lhi_discipline_incidents(incident_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
ALTER TABLE public.lhi_reset_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_recovery_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lhi_recovery_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lhi_reset_attempts, public.lhi_recovery_challenges, public.lhi_recovery_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lhi_reset_attempts, public.lhi_recovery_challenges, public.lhi_recovery_sessions TO service_role;

CREATE OR REPLACE FUNCTION public.register_lhi_reset_attempt(p_ip_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_count integer;
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN RETURN jsonb_build_object('allowed',false); END IF;
  INSERT INTO public.lhi_reset_attempts(ip_hash,window_started_at,attempt_count,updated_at)
  VALUES(p_ip_hash,now(),1,now())
  ON CONFLICT(ip_hash) DO UPDATE SET
    window_started_at=CASE WHEN public.lhi_reset_attempts.window_started_at < now()-interval '15 minutes' THEN now() ELSE public.lhi_reset_attempts.window_started_at END,
    attempt_count=CASE WHEN public.lhi_reset_attempts.window_started_at < now()-interval '15 minutes' THEN 1 ELSE public.lhi_reset_attempts.attempt_count+1 END,
    updated_at=now()
  RETURNING attempt_count INTO v_count;
  RETURN jsonb_build_object('allowed',v_count <= 8,'attempts_remaining',greatest(0,8-v_count));
END; $$;

CREATE OR REPLACE FUNCTION public.create_lhi_recovery_challenge(p_nonce_hash text,p_ip_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_incident public.lhi_discipline_incidents%ROWTYPE; v_lock text;
BEGIN
  IF p_nonce_hash IS NULL OR p_nonce_hash !~ '^[0-9a-f]{64}$' OR p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok',false);
  END IF;
  SELECT value INTO v_lock FROM public.access_settings WHERE key='LHI_GLOBAL_BLOCK';
  IF v_lock IS DISTINCT FROM 'AKTIF' THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT * INTO v_incident FROM public.lhi_discipline_incidents WHERE status='LOCKED' ORDER BY incident_id DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false); END IF;
  INSERT INTO public.lhi_recovery_challenges(nonce_hash,ip_hash,incident_id,expires_at)
  VALUES(p_nonce_hash,p_ip_hash,v_incident.incident_id,now()+interval '5 minutes');
  RETURN jsonb_build_object('ok',true,'expires_at',now()+interval '5 minutes');
END; $$;

CREATE OR REPLACE FUNCTION public.consume_lhi_recovery_challenge(p_nonce_hash text,p_auth_user_id uuid,p_session_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_challenge public.lhi_recovery_challenges%ROWTYPE; v_staff public.staff%ROWTYPE; v_lock text;
BEGIN
  SELECT * INTO v_challenge FROM public.lhi_recovery_challenges WHERE nonce_hash=p_nonce_hash FOR UPDATE;
  IF NOT FOUND OR v_challenge.consumed_at IS NOT NULL OR v_challenge.expires_at <= now() THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT value INTO v_lock FROM public.access_settings WHERE key='LHI_GLOBAL_BLOCK';
  IF v_lock IS DISTINCT FROM 'AKTIF' THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT * INTO v_staff FROM public.staff WHERE auth_user_id=p_auth_user_id AND role='KA_IPSRS' AND status='Aktif' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.lhi_discipline_incidents WHERE incident_id=v_challenge.incident_id AND status='LOCKED') THEN
    RETURN jsonb_build_object('ok',false);
  END IF;
  UPDATE public.lhi_recovery_challenges SET consumed_at=now() WHERE nonce_hash=p_nonce_hash;
  INSERT INTO public.lhi_recovery_sessions(session_token_hash,auth_user_id,staff_id,staff_name,role,incident_id,expires_at)
  VALUES(p_session_token_hash,p_auth_user_id,v_staff.staff_id,v_staff.nama,'KA_IPSRS',v_challenge.incident_id,now()+interval '10 minutes');
  RETURN jsonb_build_object('ok',true,'expires_at',now()+interval '10 minutes','staff_name',v_staff.nama,'role',v_staff.role,'incident_id',v_challenge.incident_id);
END; $$;

CREATE OR REPLACE FUNCTION public.validate_lhi_recovery_session(p_session_token_hash text,p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_session public.lhi_recovery_sessions%ROWTYPE; v_incident public.lhi_discipline_incidents%ROWTYPE; v_lock text;
BEGIN
  IF p_action NOT IN ('apiRecoveryStatus','apiStartLhiGrace') THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT * INTO v_session FROM public.lhi_recovery_sessions WHERE session_token_hash=p_session_token_hash FOR UPDATE;
  IF NOT FOUND OR v_session.revoked_at IS NOT NULL OR v_session.expires_at <= now() OR v_session.role <> 'KA_IPSRS' THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT * INTO v_incident FROM public.lhi_discipline_incidents WHERE incident_id=v_session.incident_id;
  IF NOT FOUND OR v_incident.status NOT IN ('LOCKED','GRACE') THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT value INTO v_lock FROM public.access_settings WHERE key='LHI_GLOBAL_BLOCK';
  IF (p_action='apiStartLhiGrace' AND v_lock IS DISTINCT FROM 'AKTIF' AND v_incident.status <> 'GRACE')
    OR (p_action='apiRecoveryStatus' AND v_lock NOT IN ('AKTIF','NONAKTIF')) THEN RETURN jsonb_build_object('ok',false); END IF;
  RETURN jsonb_build_object('ok',true,'incident_id',v_session.incident_id,'incident_status',v_incident.status,
    'started_at',v_incident.started_at,'deadline_at',v_incident.deadline_at,'staff_name',v_session.staff_name);
END; $$;

CREATE OR REPLACE FUNCTION public.get_lhi_grace_status_v2()
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
  WITH latest AS (
    SELECT * FROM public.lhi_discipline_incidents WHERE status IN ('LOCKED','GRACE') ORDER BY incident_id DESC LIMIT 1
  ), members AS (
    SELECT o.staff_id, s.nama, s.status AS employment_status,
      o.completed_at,
      CASE WHEN s.status <> 'Aktif' THEN 'EXCLUDED_INACTIVE'
           WHEN o.completed_at IS NOT NULL THEN 'COMPLETED' ELSE 'PENDING' END AS obligation_status
    FROM public.lhi_discipline_obligations o
    JOIN latest i ON i.incident_id=o.incident_id
    LEFT JOIN public.staff s ON s.staff_id=o.staff_id
  )
  SELECT jsonb_build_object(
    'incident_id',(SELECT incident_id FROM latest),
    'snapshot_total',(SELECT count(*) FROM members),
    'completed',(SELECT count(*) FROM members WHERE obligation_status='COMPLETED'),
    'pending',(SELECT count(*) FROM members WHERE obligation_status='PENDING'),
    'excluded',(SELECT count(*) FROM members WHERE obligation_status='EXCLUDED_INACTIVE'),
    'members',COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'staff_id',staff_id,'nama',nama,
      'current_employment_status',employment_status,
      'employment_status_at_snapshot',employment_status,
      'obligation_status',obligation_status,'completed_at',completed_at
    ) ORDER BY nama,staff_id) FROM members),'[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.open_lhi_global_grace_v2(p_recovery_session_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_auth jsonb; v_open jsonb;
BEGIN
  v_auth := public.validate_lhi_recovery_session(p_recovery_session_token_hash,'apiStartLhiGrace');
  IF COALESCE((v_auth->>'ok')::boolean,false) IS NOT TRUE THEN RETURN jsonb_build_object('ok',false); END IF;
  SELECT public.open_lhi_global_grace(
    (SELECT staff_id FROM public.lhi_recovery_sessions WHERE session_token_hash=p_recovery_session_token_hash),
    (SELECT staff_name FROM public.lhi_recovery_sessions WHERE session_token_hash=p_recovery_session_token_hash)
  ) INTO v_open;
  UPDATE public.lhi_recovery_sessions SET revoked_at=now() WHERE session_token_hash=p_recovery_session_token_hash;
  RETURN jsonb_build_object('ok',true,'incident_id',v_open->'incident_id','status',v_open->'status',
    'already_open',COALESCE((v_open->>'already_open')::boolean,false),
    'started_at',v_open->'started_at','deadline_at',v_open->'deadline_at',
    'snapshot_total',COALESCE(v_open->'total','0'::jsonb),
    'individual_access_unblocked',true);
END; $$;

REVOKE ALL ON FUNCTION public.register_lhi_reset_attempt(text),
  public.create_lhi_recovery_challenge(text,text),
  public.consume_lhi_recovery_challenge(text,uuid,text),
  public.validate_lhi_recovery_session(text,text),
  public.get_lhi_grace_status_v2(),
  public.open_lhi_global_grace_v2(text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_lhi_reset_attempt(text),
  public.create_lhi_recovery_challenge(text,text),
  public.consume_lhi_recovery_challenge(text,uuid,text),
  public.validate_lhi_recovery_session(text,text),
  public.get_lhi_grace_status_v2(),
  public.open_lhi_global_grace_v2(text)
TO service_role;
