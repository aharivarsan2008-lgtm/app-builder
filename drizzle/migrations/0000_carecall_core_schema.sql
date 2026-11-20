-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone_number text NOT NULL DEFAULT '',
  preferred_language text CHECK (preferred_language IN ('en','hi','ta')),
  preferred_voice text NOT NULL DEFAULT 'female' CHECK (preferred_voice IN ('female','male','slow')),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- MEDICINES
CREATE TABLE public.medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  current_stock numeric NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  quantity_per_confirmed_dose numeric NOT NULL DEFAULT 1 CHECK (quantity_per_confirmed_dose > 0),
  low_stock_threshold numeric NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  unit_label text NOT NULL DEFAULT 'tablets',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX medicines_user_id_idx ON public.medicines(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medicines TO authenticated;
GRANT ALL ON public.medicines TO service_role;
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own medicines" ON public.medicines FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users add own medicines" ON public.medicines FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users edit own medicines" ON public.medicines FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own medicines" ON public.medicines FOR DELETE TO authenticated USING (user_id = auth.uid());

-- REMINDERS
CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(btrim(title)) > 0),
  category text NOT NULL CHECK (category IN ('task','medicine','insulin','appointment')),
  spoken_message text NOT NULL CHECK (length(btrim(spoken_message)) > 0),
  phone_number text NOT NULL DEFAULT '',
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en','hi','ta')),
  voice text NOT NULL DEFAULT 'female' CHECK (voice IN ('female','male','slow')),
  start_date date NOT NULL DEFAULT current_date,
  reminder_time time NOT NULL,
  repeat_type text NOT NULL DEFAULT 'once' CHECK (repeat_type IN ('once','daily','selected_days')),
  selected_days smallint[] NOT NULL DEFAULT '{}' CHECK (selected_days <@ ARRAY[0,1,2,3,4,5,6]::smallint[]),
  end_date date,
  medicine_id uuid REFERENCES public.medicines(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX reminders_user_id_idx ON public.reminders(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminders TO authenticated;
GRANT ALL ON public.reminders TO service_role;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own reminders" ON public.reminders FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users add own reminders" ON public.reminders FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (medicine_id IS NULL OR EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = medicine_id AND m.user_id = auth.uid())));
CREATE POLICY "Users edit own reminders" ON public.reminders FOR UPDATE TO authenticated USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND (medicine_id IS NULL OR EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = medicine_id AND m.user_id = auth.uid())));
CREATE POLICY "Users delete own reminders" ON public.reminders FOR DELETE TO authenticated USING (user_id = auth.uid());

-- REMINDER OCCURRENCES
CREATE TABLE public.reminder_occurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_id uuid NOT NULL REFERENCES public.reminders(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','calling','completed','not_confirmed','call_failed')),
  completed_at timestamptz,
  call_count integer NOT NULL DEFAULT 0 CHECK (call_count BETWEEN 0 AND 3),
  next_call_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reminder_id, scheduled_at)
);
CREATE INDEX reminder_occurrences_scheduled_idx ON public.reminder_occurrences(scheduled_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminder_occurrences TO authenticated;
GRANT ALL ON public.reminder_occurrences TO service_role;
ALTER TABLE public.reminder_occurrences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own occurrences" ON public.reminder_occurrences FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()));
CREATE POLICY "Users add own occurrences" ON public.reminder_occurrences FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()));
CREATE POLICY "Users edit own occurrences" ON public.reminder_occurrences FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()));
CREATE POLICY "Users delete own occurrences" ON public.reminder_occurrences FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.reminders r WHERE r.id = reminder_id AND r.user_id = auth.uid()));

-- CALL ATTEMPTS
CREATE TABLE public.call_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurrence_id uuid NOT NULL REFERENCES public.reminder_occurrences(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
  initiated_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  provider_call_id text,
  result text NOT NULL DEFAULT 'initiated' CHECK (result IN ('initiated','answered','no_answer','busy','failed','confirmed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (occurrence_id, attempt_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.call_attempts TO authenticated;
GRANT ALL ON public.call_attempts TO service_role;
ALTER TABLE public.call_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own call attempts" ON public.call_attempts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.reminder_occurrences o JOIN public.reminders r ON r.id = o.reminder_id WHERE o.id = occurrence_id AND r.user_id = auth.uid()));
CREATE POLICY "Users add own call attempts" ON public.call_attempts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.reminder_occurrences o JOIN public.reminders r ON r.id = o.reminder_id WHERE o.id = occurrence_id AND r.user_id = auth.uid()));
CREATE POLICY "Users edit own call attempts" ON public.call_attempts FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.reminder_occurrences o JOIN public.reminders r ON r.id = o.reminder_id WHERE o.id = occurrence_id AND r.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.reminder_occurrences o JOIN public.reminders r ON r.id = o.reminder_id WHERE o.id = occurrence_id AND r.user_id = auth.uid()));
CREATE POLICY "Users delete own call attempts" ON public.call_attempts FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.reminder_occurrences o JOIN public.reminders r ON r.id = o.reminder_id WHERE o.id = occurrence_id AND r.user_id = auth.uid()));

-- STOCK HISTORY (read-only for users; written by functions/triggers)
CREATE TABLE public.stock_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medicine_id uuid NOT NULL REFERENCES public.medicines(id) ON DELETE CASCADE,
  change_amount numeric NOT NULL,
  reason text NOT NULL CHECK (reason IN ('initial_stock','confirmed_dose','refill','manual_correction')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_history_medicine_idx ON public.stock_history(medicine_id, created_at DESC);
GRANT SELECT ON public.stock_history TO authenticated;
GRANT ALL ON public.stock_history TO service_role;
ALTER TABLE public.stock_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own stock history" ON public.stock_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = medicine_id AND m.user_id = auth.uid()));

-- Refill / manual correction, recorded in stock history
CREATE OR REPLACE FUNCTION public.apply_stock_change(_medicine_id uuid, _amount numeric, _reason text)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _old numeric;
  _new numeric;
BEGIN
  IF _reason NOT IN ('refill','manual_correction') THEN
    RAISE EXCEPTION 'Unsupported stock change reason';
  END IF;
  IF _reason = 'refill' AND (_amount IS NULL OR _amount <= 0) THEN
    RAISE EXCEPTION 'Refill amount must be positive';
  END IF;
  SELECT current_stock INTO _old FROM public.medicines
    WHERE id = _medicine_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Medicine not found';
  END IF;
  _new := greatest(0, _old + _amount);
  UPDATE public.medicines SET current_stock = _new WHERE id = _medicine_id;
  INSERT INTO public.stock_history (medicine_id, change_amount, reason) VALUES (_medicine_id, _new - _old, _reason);
  RETURN _new;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_stock_change(uuid, numeric, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_stock_change(uuid, numeric, text) TO authenticated;

-- Initial stock entry when a medicine is added
CREATE OR REPLACE FUNCTION public.log_initial_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.current_stock > 0 THEN
    INSERT INTO public.stock_history (medicine_id, change_amount, reason) VALUES (NEW.id, NEW.current_stock, 'initial_stock');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER medicines_initial_stock AFTER INSERT ON public.medicines
  FOR EACH ROW EXECUTE FUNCTION public.log_initial_stock();

-- Finished reminders can never be reopened
CREATE OR REPLACE FUNCTION public.guard_finished_occurrence()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status IN ('completed','not_confirmed') AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'This reminder is already finished';
  END IF;
  IF NEW.call_count < OLD.call_count THEN
    RAISE EXCEPTION 'Call count cannot go down';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reminder_occurrences_guard BEFORE UPDATE ON public.reminder_occurrences
  FOR EACH ROW EXECUTE FUNCTION public.guard_finished_occurrence();

-- Confirmed dose reduces linked medicine stock
CREATE OR REPLACE FUNCTION public.apply_confirmed_dose()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _med uuid;
  _qty numeric;
  _old numeric;
  _new numeric;
BEGIN
  IF NEW.status <> 'completed' OR (TG_OP = 'UPDATE' AND OLD.status = 'completed') THEN
    RETURN NEW;
  END IF;
  SELECT r.medicine_id INTO _med FROM public.reminders r WHERE r.id = NEW.reminder_id;
  IF _med IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT current_stock, quantity_per_confirmed_dose INTO _old, _qty FROM public.medicines WHERE id = _med FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  _new := greatest(0, _old - _qty);
  UPDATE public.medicines SET current_stock = _new WHERE id = _med;
  IF _new <> _old THEN
    INSERT INTO public.stock_history (medicine_id, change_amount, reason) VALUES (_med, _new - _old, 'confirmed_dose');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reminder_occurrences_confirmed_dose AFTER INSERT OR UPDATE OF status ON public.reminder_occurrences
  FOR EACH ROW EXECUTE FUNCTION public.apply_confirmed_dose();

-- New account: profile + sample reminders and medicine stock
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  _friday date;
  _phone text := coalesce(NEW.raw_user_meta_data->>'phone_number', '');
  _tablet uuid;
  _insulin uuid;
BEGIN
  _friday := _today + ((5 - extract(dow FROM _today)::int + 7) % 7);

  INSERT INTO public.profiles (id, full_name, phone_number)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), _phone);

  INSERT INTO public.medicines (user_id, name, current_stock, quantity_per_confirmed_dose, low_stock_threshold, unit_label)
  VALUES (NEW.id, 'Morning tablet', 18, 1, 7, 'tablets') RETURNING id INTO _tablet;
  INSERT INTO public.medicines (user_id, name, current_stock, quantity_per_confirmed_dose, low_stock_threshold, unit_label)
  VALUES (NEW.id, 'Insulin pen', 6, 1, 5, 'units of use') RETURNING id INTO _insulin;

  INSERT INTO public.reminders (user_id, title, category, spoken_message, phone_number, language, voice, start_date, reminder_time, repeat_type, selected_days, medicine_id)
  VALUES
    (NEW.id, 'Morning tablet', 'medicine',
     'Good morning. It is time for your morning tablet, as your doctor advised. Press 1 after you take it.',
     _phone, 'en', 'female', _today, '08:00', 'daily', '{}', _tablet),
    (NEW.id, 'Evening insulin', 'insulin',
     'Good evening. It is time for your insulin injection, as your doctor advised. Press 1 when it is done.',
     _phone, 'en', 'female', _today, '20:00', 'daily', '{}', _insulin),
    (NEW.id, 'Doctor appointment', 'appointment',
     'You have a doctor appointment today at 10:30 AM. Please keep your reports ready. Press 1 to confirm.',
     _phone, 'en', 'female', _friday, '08:30', 'once', '{5}', NULL);

  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE ALL ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_initial_stock() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_confirmed_dose() FROM public, anon, authenticated;