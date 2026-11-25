-- 1. Lock down call_attempts: signed-in users may only read their own rows.
DROP POLICY IF EXISTS "Users add own call attempts" ON public.call_attempts;
DROP POLICY IF EXISTS "Users edit own call attempts" ON public.call_attempts;
DROP POLICY IF EXISTS "Users delete own call attempts" ON public.call_attempts;
REVOKE ALL ON public.call_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.call_attempts TO authenticated;
GRANT ALL ON public.call_attempts TO service_role;

-- 2. Lock down reminder_occurrences: signed-in users may only read their own rows.
DROP POLICY IF EXISTS "Users add own occurrences" ON public.reminder_occurrences;
DROP POLICY IF EXISTS "Users edit own occurrences" ON public.reminder_occurrences;
DROP POLICY IF EXISTS "Users delete own occurrences" ON public.reminder_occurrences;
REVOKE ALL ON public.reminder_occurrences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.reminder_occurrences TO authenticated;
GRANT ALL ON public.reminder_occurrences TO service_role;

-- 3. Lock down stock_history: signed-in users may only read their own rows.
REVOKE ALL ON public.stock_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stock_history TO authenticated;
GRANT ALL ON public.stock_history TO service_role;

-- 4. Lock down medicines.current_stock from direct edits; users still create/delete/edit details
--    and use apply_stock_change() for audited refills and manual corrections.
REVOKE ALL ON public.medicines FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.medicines TO authenticated;
GRANT UPDATE (name, quantity_per_confirmed_dose, low_stock_threshold, unit_label) ON public.medicines TO authenticated;
GRANT ALL ON public.medicines TO service_role;

-- 5. Tighten table grants on profiles and reminders (remove anon/public access; keep own-row user access).
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

REVOKE ALL ON public.reminders FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reminders TO authenticated;
GRANT ALL ON public.reminders TO service_role;

-- 6. Ensure server-side scheduler and future Exotel webhook functions are executable only by service_role.
REVOKE ALL ON FUNCTION public.cc_process_due_reminders(timestamptz, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_process_due_reminders_delayed(int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_confirm_call(uuid, uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cc_end_call(uuid, uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_finished_occurrence() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cc_process_due_reminders(timestamptz, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.cc_process_due_reminders_delayed(int) TO service_role;
GRANT EXECUTE ON FUNCTION public.cc_confirm_call(uuid, uuid, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.cc_end_call(uuid, uuid, text, timestamptz) TO service_role;