DO $migration$
DECLARE
  src text := pg_get_functiondef('public.enforce_saletrening_session_limits()'::regprocedure);
BEGIN
  IF position('new.duration_seconds>600 THEN new.duration_seconds:=600;' in src)>0 THEN
    EXECUTE replace(src,'new.duration_seconds>600 THEN new.duration_seconds:=600;', 'new.duration_seconds>900 THEN new.duration_seconds:=900;');
  ELSIF position('new.duration_seconds>900 THEN new.duration_seconds:=900;' in src)=0 THEN
    RAISE EXCEPTION 'Session duration check changed';
  END IF;
END $migration$;

CREATE TEMP TABLE voice_limit_check(duration_seconds integer,voice_mode boolean,status text,completed_at timestamptz,transcript jsonb) ON COMMIT DROP;
CREATE TRIGGER check_voice_limit BEFORE INSERT ON voice_limit_check FOR EACH ROW EXECUTE FUNCTION public.enforce_saletrening_session_limits();
INSERT INTO voice_limit_check(duration_seconds,voice_mode,status) VALUES
(601,true,'started'),(899,true,'started'),(900,true,'started'),(901,true,'started'),(901,false,'started');
DO $test$
BEGIN
  IF (SELECT count(*) FROM voice_limit_check WHERE voice_mode AND duration_seconds IN (601,899,900) AND status='started')<>3
    OR NOT EXISTS (SELECT FROM voice_limit_check WHERE voice_mode AND duration_seconds=900 AND status='limit_exceeded')
    OR NOT EXISTS (SELECT FROM voice_limit_check WHERE NOT voice_mode AND duration_seconds=901 AND status='started')
  THEN RAISE EXCEPTION 'Unexpected session duration';
  END IF;
END $test$;
