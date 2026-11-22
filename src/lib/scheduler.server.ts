/**
 * The automatic three-call scheduler. Decisions (when to call, when to stop) come only from
 * calls.ts; this file reads/writes the database. Safe to run concurrently: every write is
 * conditional on the state it read, and the database rejects duplicate or 4th call attempts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { applySchedulerStep, confirmCall, schedulerStep, shouldStartReminder, type AttemptResult, type CallState, type CallStatus } from "./calls";
import { addDays, dateKeyInZone, DEFAULT_TIMEZONE, occursOn, zonedTime } from "./schedule";

type Db = SupabaseClient<Database>;

export interface SchedulerSummary {
  started: number;
  callsPlaced: number;
  markedNotConfirmed: number;
  errors: number;
}

const toDbStatus = (s: CallStatus) => (s === "in_progress" ? "calling" : s);
const fromDbStatus = (s: string): CallStatus =>
  s === "calling" ? "in_progress" : s === "completed" ? "completed" : s === "scheduled" ? "scheduled" : "not_confirmed";
const fromDbResult = (r: string): AttemptResult =>
  r === "confirmed" ? "pressed_1" : r === "answered" ? "answered_no_press" : r === "initiated" ? "ringing" : "no_answer";

const OPEN = ["scheduled", "calling"];

/** Run one scheduler pass. With `userId`, only that user's reminders are touched. */
export async function processDueReminders(db: Db, now: Date, userId?: string): Promise<SchedulerSummary> {
  const summary: SchedulerSummary = { started: 0, callsPlaced: 0, markedNotConfirmed: 0, errors: 0 };

  // 1. Start reminders whose set time (on the user's clock, Asia/Kolkata by default) has arrived.
  let profilesQ = db.from("profiles").select("id, timezone");
  if (userId) profilesQ = profilesQ.eq("id", userId);
  let remindersQ = db
    .from("reminders")
    .select("id, user_id, start_date, reminder_time, repeat_type, selected_days, end_date")
    .eq("is_active", true);
  if (userId) remindersQ = remindersQ.eq("user_id", userId);
  const [profiles, reminders] = await Promise.all([profilesQ, remindersQ]);
  if (profiles.error || reminders.error) throw profiles.error ?? reminders.error;
  const tzOf = new Map(profiles.data.map((p) => [p.id, p.timezone || DEFAULT_TIMEZONE]));

  const toStart: { reminder_id: string; scheduled_at: string; next_call_at: string }[] = [];
  for (const r of reminders.data) {
    const tz = tzOf.get(r.user_id) ?? DEFAULT_TIMEZONE;
    const today = dateKeyInZone(now, tz);
    const sched = {
      startDate: r.start_date,
      repeat: r.repeat_type === "selected_days" ? ("days" as const) : (r.repeat_type as "once" | "daily"),
      days: r.selected_days ?? [],
      endMode: "date" as const,
      ...(r.end_date ? { endDate: r.end_date } : {}),
    };
    // Yesterday too, so a reminder set just before midnight still starts.
    for (const day of [addDays(today, -1), today]) {
      if (!occursOn(sched, day)) continue;
      const at = zonedTime(day, r.reminder_time.slice(0, 5), tz);
      if (shouldStartReminder(at, now)) toStart.push({ reminder_id: r.id, scheduled_at: at.toISOString(), next_call_at: at.toISOString() });
    }
  }
  if (toStart.length) {
    const ins = await db
      .from("reminder_occurrences")
      .upsert(toStart, { onConflict: "reminder_id,scheduled_at", ignoreDuplicates: true })
      .select("id");
    if (ins.error) {
      console.error("scheduler: start failed", ins.error);
      summary.errors++;
    } else summary.started = ins.data.length;
  }

  // 2. Advance every open reminder whose next step is due.
  const since = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();
  let openQ = db
    .from("reminder_occurrences")
    .select("id, scheduled_at, status, call_count, reminders!inner(user_id), call_attempts(attempt_number, initiated_at, result)")
    .in("status", OPEN)
    .gte("scheduled_at", since)
    .lte("scheduled_at", now.toISOString());
  if (userId) openQ = openQ.eq("reminders.user_id", userId);
  const open = await openQ;
  if (open.error) throw open.error;

  for (const o of open.data) {
    const attempts = [...(o.call_attempts ?? [])]
      .sort((a, b) => a.attempt_number - b.attempt_number)
      .map((a) => ({ number: a.attempt_number, at: a.initiated_at, outcome: fromDbResult(a.result) }));
    const state: CallState = { status: fromDbStatus(o.status), attempts };
    const scheduledAt = new Date(o.scheduled_at);
    const step = schedulerStep(state, scheduledAt, now);
    if (step.kind === "wait") continue;
    const next = applySchedulerStep(state, step, now);
    const placed = state.attempts.length;

    // Claim the step: only succeeds if nobody else (another run, or key 1) changed this reminder meanwhile.
    const claim = await db
      .from("reminder_occurrences")
      .update({
        status: toDbStatus(next.status),
        call_count: next.attempts.length,
        next_call_at: step.kind === "place_call" ? (step.nextCallAt?.toISOString() ?? null) : null,
      })
      .eq("id", o.id)
      .eq("call_count", placed)
      .in("status", OPEN)
      .select("id");
    if (claim.error) {
      console.error("scheduler: claim failed", claim.error);
      summary.errors++;
      continue;
    }
    if (!claim.data.length) continue;

    // The previous call ended without key 1.
    const prevClose = await db
      .from("call_attempts")
      .update({ result: "no_answer", ended_at: now.toISOString() })
      .eq("occurrence_id", o.id)
      .eq("result", "initiated");
    if (prevClose.error) summary.errors++;

    if (step.kind === "place_call") {
      // Real phone calls are not connected yet: the call is "placed" as a record the call screen rings for.
      const a = await db
        .from("call_attempts")
        .insert({ occurrence_id: o.id, attempt_number: step.number, initiated_at: now.toISOString(), result: "initiated" });
      if (a.error) {
        if (a.error.code !== "23505") {
          console.error("scheduler: call insert failed", a.error);
          summary.errors++;
        }
        continue;
      }
      summary.callsPlaced++;
    } else summary.markedNotConfirmed++;
  }
  return summary;
}

/** Key 1 pressed on the latest call. Returns false when the reminder is already finished or has no call yet. */
export async function confirmOccurrence(db: Db, occurrenceId: string, now: Date): Promise<boolean> {
  const { data: o, error } = await db
    .from("reminder_occurrences")
    .select("id, status, call_count, call_attempts(attempt_number, initiated_at, result)")
    .eq("id", occurrenceId)
    .maybeSingle();
  if (error) throw error;
  if (!o) return false;
  const state: CallState = {
    status: fromDbStatus(o.status),
    attempts: [...(o.call_attempts ?? [])]
      .sort((a, b) => a.attempt_number - b.attempt_number)
      .map((a) => ({ number: a.attempt_number, at: a.initiated_at, outcome: fromDbResult(a.result) })),
  };
  const next = confirmCall(state);
  if (next === state) return false;
  const confirmed = next.attempts[next.attempts.length - 1]!;

  // Completing the reminder first makes the stock drop exactly once (database trigger on the status change).
  const upd = await db
    .from("reminder_occurrences")
    .update({ status: "completed", next_call_at: null, completed_at: now.toISOString() })
    .eq("id", o.id)
    .eq("call_count", state.attempts.length)
    .in("status", OPEN)
    .select("id");
  if (upd.error) throw upd.error;
  if (!upd.data.length) return false;

  const a = await db
    .from("call_attempts")
    .update({ result: "confirmed", ended_at: now.toISOString() })
    .eq("occurrence_id", o.id)
    .eq("attempt_number", confirmed.number);
  if (a.error) throw a.error;
  return true;
}

/** The ringing call ended without key 1. The next call still comes from the scheduler. */
export async function endRingingCall(db: Db, occurrenceId: string, outcome: "answered" | "no_answer", now: Date) {
  const { error } = await db
    .from("call_attempts")
    .update({ result: outcome, ended_at: now.toISOString() })
    .eq("occurrence_id", occurrenceId)
    .eq("result", "initiated");
  if (error) throw error;
}
