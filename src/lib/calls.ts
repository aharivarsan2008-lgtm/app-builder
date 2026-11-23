/**
 * CareCall calling rule — the heart of the app.
 * Exactly 3 calls: scheduled time, +7 minutes, +14 minutes.
 * Only pressing 1 confirms. Answering alone is not confirmation.
 * The live scheduler runs in the database (public.cc_process_due_reminders) with this same rule;
 * keep both in sync. This file drives the screens and the unit tests.
 */
export const RETRY_INTERVAL_MINUTES = 7;
export const MAX_CALLS = 3;
/** How long the last call waits for key 1 before the reminder is marked Not Confirmed. */
export const FINAL_ANSWER_WINDOW_SECONDS = 20;

export type CallOutcome = "pressed_1" | "answered_no_press" | "no_answer";
/** A placed call is "ringing" until it is confirmed, hung up, or the next call replaces it. */
export type AttemptResult = CallOutcome | "ringing";
export type CallStatus = "scheduled" | "in_progress" | "completed" | "not_confirmed";

export interface CallAttempt {
  number: number; // 1..3
  at: string; // ISO time the call was placed
  outcome: AttemptResult;
}

export interface CallState {
  status: CallStatus;
  attempts: CallAttempt[];
}

export type PlannedCallState = "confirmed" | "unconfirmed" | "ringing" | "upcoming" | "cancelled" | "stopped";

export interface PlannedCall {
  number: number;
  at: Date;
  state: PlannedCallState;
  outcome?: AttemptResult;
}

export function initialCallState(): CallState {
  return { status: "scheduled", attempts: [] };
}

/** The 3 call times for a reminder: +0, +7, +14 minutes. */
export function callTimes(scheduledAt: Date): Date[] {
  return Array.from(
    { length: MAX_CALLS },
    (_, i) => new Date(scheduledAt.getTime() + i * RETRY_INTERVAL_MINUTES * 60_000),
  );
}

export function isFinished(state: CallState): boolean {
  return state.status === "completed" || state.status === "not_confirmed";
}

/** Record what happened on the next call. Finished reminders never change. */
export function recordCall(state: CallState, outcome: CallOutcome, at: Date): CallState {
  if (isFinished(state) || state.attempts.length >= MAX_CALLS) return state;
  const number = state.attempts.length + 1;
  const attempts = [...state.attempts, { number, at: at.toISOString(), outcome }];
  if (outcome === "pressed_1") return { status: "completed", attempts };
  if (number >= MAX_CALLS) return { status: "not_confirmed", attempts };
  return { status: "in_progress", attempts };
}

/** When the next call will be placed, or null if no more calls. */
export function nextCallAt(state: CallState, scheduledAt: Date): Date | null {
  if (isFinished(state)) return null;
  return callTimes(scheduledAt)[state.attempts.length] ?? null;
}

/** A full 3-row view of the call plan with each call's state. */
export function callPlan(state: CallState, scheduledAt: Date): PlannedCall[] {
  return callTimes(scheduledAt).map((at, i) => {
    const attempt = state.attempts[i];
    if (attempt) {
      return {
        number: i + 1,
        at,
        outcome: attempt.outcome,
        state:
          attempt.outcome === "pressed_1"
            ? "confirmed"
            : attempt.outcome === "ringing" && !isFinished(state)
              ? "ringing"
              : "unconfirmed",
      };
    }
    if (state.status === "completed") return { number: i + 1, at, state: "cancelled" };
    if (state.status === "not_confirmed") return { number: i + 1, at, state: "stopped" };
    return { number: i + 1, at, state: "upcoming" };
  });
}

/* ---------- automatic scheduler (server-side timing engine) ---------- */

const MIN = 60_000;

/** After the last call, the moment it stops waiting for key 1: 20 seconds after call 3 was placed. */
export function finalDeadline(scheduledAt: Date, lastCallAt?: string): Date {
  const placed = lastCallAt ? new Date(lastCallAt).getTime() : scheduledAt.getTime() + (MAX_CALLS - 1) * RETRY_INTERVAL_MINUTES * MIN;
  return new Date(placed + FINAL_ANSWER_WINDOW_SECONDS * 1000);
}

/**
 * Whether the scheduler should start today's reminder now: only from its set time until the
 * second call is due, so a reminder created after its time has passed does not ring late.
 */
export function shouldStartReminder(scheduledAt: Date, now: Date): boolean {
  const t = now.getTime() - scheduledAt.getTime();
  return t >= 0 && t < RETRY_INTERVAL_MINUTES * MIN;
}

export type SchedulerStep =
  | { kind: "place_call"; number: number; nextCallAt: Date | null }
  | { kind: "mark_not_confirmed" }
  | { kind: "wait" };

/** What the scheduler must do for one reminder right now. At most one call per step; never a 4th call. */
export function schedulerStep(state: CallState, scheduledAt: Date, now: Date): SchedulerStep {
  if (isFinished(state)) return { kind: "wait" };
  const placed = state.attempts.length;
  if (placed < MAX_CALLS) {
    const times = callTimes(scheduledAt);
    const due = times[placed]!;
    if (now.getTime() < due.getTime()) return { kind: "wait" };
    return { kind: "place_call", number: placed + 1, nextCallAt: times[placed + 1] ?? null };
  }
  const deadline = finalDeadline(scheduledAt, state.attempts[MAX_CALLS - 1]?.at);
  return now.getTime() >= deadline.getTime() ? { kind: "mark_not_confirmed" } : { kind: "wait" };
}

/** Apply a scheduler step to a reminder's state. The previous unanswered call counts as not confirmed. */
export function applySchedulerStep(state: CallState, step: SchedulerStep, now: Date): CallState {
  const closed = state.attempts.map((a) => (a.outcome === "ringing" ? { ...a, outcome: "no_answer" as const } : a));
  if (step.kind === "place_call") {
    if (isFinished(state) || state.attempts.length >= MAX_CALLS) return state;
    return { status: "in_progress", attempts: [...closed, { number: step.number, at: now.toISOString(), outcome: "ringing" }] };
  }
  if (step.kind === "mark_not_confirmed") return { status: "not_confirmed", attempts: closed };
  return state;
}

/** Key 1 pressed on the latest call. Only possible while a call has been placed and the reminder is open. */
export function confirmCall(state: CallState): CallState {
  const last = state.attempts[state.attempts.length - 1];
  if (isFinished(state) || !last) return state;
  return { status: "completed", attempts: [...state.attempts.slice(0, -1), { ...last, outcome: "pressed_1" }] };
}

/** The ringing call ended without key 1 (hung up or not answered). Timing is unchanged: the scheduler places the next call. */
export function endCallWithoutConfirm(state: CallState, outcome: "answered_no_press" | "no_answer"): CallState {
  const last = state.attempts[state.attempts.length - 1];
  if (isFinished(state) || !last || last.outcome !== "ringing") return state;
  return { ...state, attempts: [...state.attempts.slice(0, -1), { ...last, outcome }] };
}

/** The call currently ringing, if any. */
export function ringingCall(state: CallState): CallAttempt | null {
  const last = state.attempts[state.attempts.length - 1];
  return !isFinished(state) && last?.outcome === "ringing" ? last : null;
}
