CREATE OR REPLACE FUNCTION public.cc_safe_tz(_tz text)
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN _tz IS NOT NULL AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = _tz) THEN _tz ELSE 'Asia/Kolkata' END
$$;

-- The three-call timing engine. Call 1 at the set time, call 2 at +7 min, call 3 at +14 min,
-- then 20 seconds for key 1 before Not Confirmed. Never a 4th call. Safe to run concurrently.
CREATE OR REPLACE FUNCTION public.cc_process_due_reminders(_now timestamptz DEFAULT clock_timestamp(), _user uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _started int := 0; _placed int := 0; _nc int := 0; _n int;
  o record; _last timestamptz;
BEGIN
  INSERT INTO reminder_occurrences (reminder_id, scheduled_at, status, next_call_at)
  SELECT r.id, s.at, 'scheduled', s.at
  FROM reminders r
  JOIN profiles p ON p.id = r.user_id
  CROSS JOIN LATERAL (SELECT public.cc_safe_tz(p.timezone) AS tz) z
  CROSS JOIN LATERAL (
    SELECT d::date AS day, ((d::date + r.reminder_time) AT TIME ZONE z.tz) AS at
    FROM unnest(ARRAY[(_now AT TIME ZONE z.tz)::date - 1, (_now AT TIME ZONE z.tz)::date]) d
  ) s
  WHERE r.is_active
    AND (_user IS NULL OR r.user_id = _user)
    AND s.day >= r.start_date
    AND (r.end_date IS NULL OR s.day <= r.end_date)
    AND (CASE r.repeat_type
           WHEN 'once' THEN s.day = r.start_date
           WHEN 'daily' THEN true
           ELSE extract(dow FROM s.day)::smallint = ANY (r.selected_days) END)
    AND _now >= s.at AND _now < s.at + interval '7 minutes'
  ON CONFLICT (reminder_id, scheduled_at) DO NOTHING;
  GET DIAGNOSTICS _started = ROW_COUNT;

  FOR o IN
    SELECT ro.id, ro.scheduled_at, ro.call_count
    FROM reminder_occurrences ro JOIN reminders r ON r.id = ro.reminder_id
    WHERE ro.status IN ('scheduled', 'calling')
      AND ro.scheduled_at <= _now AND ro.scheduled_at > _now - interval '1 day'
      AND (_user IS NULL OR r.user_id = _user)
    FOR UPDATE OF ro SKIP LOCKED
  LOOP
    IF o.call_count < 3 THEN
      CONTINUE WHEN _now < o.scheduled_at + o.call_count * interval '7 minutes';
      UPDATE call_attempts SET result = 'no_answer', ended_at = _now WHERE occurrence_id = o.id AND result = 'initiated';
      INSERT INTO call_attempts (occurrence_id, attempt_number, initiated_at, result)
      VALUES (o.id, o.call_count + 1, _now, 'initiated')
      ON CONFLICT (occurrence_id, attempt_number) DO NOTHING;
      GET DIAGNOSTICS _n = ROW_COUNT;
      CONTINUE WHEN _n = 0;
      UPDATE reminder_occurrences
      SET status = 'calling', call_count = o.call_count + 1,
          next_call_at = CASE WHEN o.call_count + 1 < 3 THEN o.scheduled_at + (o.call_count + 1) * interval '7 minutes' END
      WHERE id = o.id;
      _placed := _placed + 1;
    ELSE
      SELECT initiated_at INTO _last FROM call_attempts WHERE occurrence_id = o.id AND attempt_number = 3;
      CONTINUE WHEN _last IS NOT NULL AND _now < _last + interval '20 seconds';
      UPDATE call_attempts SET result = 'no_answer', ended_at = _now WHERE occurrence_id = o.id AND result = 'initiated';
      UPDATE reminder_occurrences SET status = 'not_confirmed', next_call_at = NULL WHERE id = o.id;
      _nc := _nc + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('started', _started, 'callsPlaced', _placed, 'markedNotConfirmed', _nc);
END;
$$;

-- Second pass each minute, 22 seconds in, so call 3's 20-second window closes on time.
CREATE OR REPLACE FUNCTION public.cc_process_due_reminders_delayed(_delay_seconds int DEFAULT 22)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_sleep(least(greatest(_delay_seconds, 0), 50));
  RETURN public.cc_process_due_reminders(clock_timestamp(), NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.cc_confirm_call(_occurrence_id uuid, _user uuid, _now timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o record; a record;
BEGIN
  SELECT ro.id, ro.status INTO o
  FROM reminder_occurrences ro JOIN reminders r ON r.id = ro.reminder_id
  WHERE ro.id = _occurrence_id AND r.user_id = _user
  FOR UPDATE OF ro;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reminder not found'; END IF;
  IF o.status <> 'calling' THEN RETURN false; END IF;
  SELECT id, attempt_number, initiated_at, result INTO a
  FROM call_attempts WHERE occurrence_id = o.id ORDER BY attempt_number DESC LIMIT 1;
  IF NOT FOUND OR a.result <> 'initiated' THEN RETURN false; END IF;
  IF a.attempt_number >= 3 AND _now > a.initiated_at + interval '20 seconds' THEN RETURN false; END IF;
  -- Completing first makes the stock drop exactly once (trigger on the status change).
  UPDATE reminder_occurrences SET status = 'completed', completed_at = _now, next_call_at = NULL WHERE id = o.id;
  UPDATE call_attempts SET result = 'confirmed', ended_at = _now WHERE id = a.id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.cc_end_call(_occurrence_id uuid, _user uuid, _outcome text, _now timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n int;
BEGIN
  IF _outcome NOT IN ('answered', 'no_answer') THEN RAISE EXCEPTION 'Invalid outcome'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM reminder_occurrences ro JOIN reminders r ON r.id = ro.reminder_id
    WHERE ro.id = _occurrence_id AND r.user_id = _user
  ) THEN RAISE EXCEPTION 'Reminder not found'; END IF;
  UPDATE call_attempts SET result = _outcome, ended_at = _now
  WHERE occurrence_id = _occurrence_id AND result = 'initiated';
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n > 0;
END;
$$;

-- What signed-in people may call: only for themselves.
CREATE OR REPLACE FUNCTION public.run_my_scheduler()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  RETURN public.cc_process_due_reminders(clock_timestamp(), auth.uid());
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_reminder_call(_occurrence_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  RETURN public.cc_confirm_call(_occurrence_id, auth.uid(), clock_timestamp());
END;
$$;

CREATE OR REPLACE FUNCTION public.end_reminder_call(_occurrence_id uuid, _outcome text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  RETURN public.cc_end_call(_occurrence_id, auth.uid(), _outcome, clock_timestamp());
END;
$$;

REVOKE ALL ON FUNCTION public.cc_process_due_reminders(timestamptz, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_process_due_reminders_delayed(int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_confirm_call(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_end_call(uuid, uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cc_process_due_reminders(timestamptz, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.cc_process_due_reminders_delayed(int) TO service_role;

REVOKE ALL ON FUNCTION public.run_my_scheduler() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.confirm_reminder_call(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.end_reminder_call(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_my_scheduler() TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_reminder_call(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_reminder_call(uuid, text) TO authenticated;