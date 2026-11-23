/**
 * Talks to the database scheduler. The timing itself runs inside the database every minute
 * (public.cc_process_due_reminders), whether or not the app is open or published.
 */
import { supabase } from "@/integrations/supabase/client";

export interface SchedulerSummary {
  started: number;
  callsPlaced: number;
  markedNotConfirmed: number;
}

/** Test tool: run the scheduler now, only for the signed-in user's own reminders. */
export async function runMySchedulerNow(): Promise<SchedulerSummary> {
  const { data, error } = await supabase.rpc("run_my_scheduler");
  if (error) throw error;
  const d = (data ?? {}) as Partial<SchedulerSummary>;
  return { started: d.started ?? 0, callsPlaced: d.callsPlaced ?? 0, markedNotConfirmed: d.markedNotConfirmed ?? 0 };
}

/** Key 1 pressed on the call that is ringing now. False when it is too late or already finished. */
export async function confirmRingingCall(occurrenceId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("confirm_reminder_call", { _occurrence_id: occurrenceId });
  if (error) throw error;
  return data === true;
}

/** The ringing call ended without key 1 (simulation). The next call still comes from the scheduler. */
export async function endRingingCall(occurrenceId: string, outcome: "answered" | "no_answer"): Promise<void> {
  const { error } = await supabase.rpc("end_reminder_call", { _occurrence_id: occurrenceId, _outcome: outcome });
  if (error) throw error;
}
