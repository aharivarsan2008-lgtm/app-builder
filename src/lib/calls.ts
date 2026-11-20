/**
 * CareCall calling rule — the heart of the app.
 * Exactly 3 calls: scheduled time, +7 minutes, +14 minutes.
 * Only pressing 1 confirms. Answering alone is not confirmation.
 */
export const RETRY_INTERVAL_MINUTES = 7;
export const MAX_CALLS = 3;

export type CallOutcome = "pressed_1" | "answered_no_press" | "no_answer";
export type CallStatus = "scheduled" | "in_progress" | "completed" | "not_confirmed";

export interface CallAttempt {
  number: number; // 1..3
  at: string; // ISO time the call was placed
  outcome: CallOutcome;
}

export interface CallState {
  status: CallStatus;
  attempts: CallAttempt[];
}

export type PlannedCallState = "confirmed" | "unconfirmed" | "upcoming" | "cancelled" | "stopped";

export interface PlannedCall {
  number: number;
  at: Date;
  state: PlannedCallState;
  outcome?: CallOutcome;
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
        state: attempt.outcome === "pressed_1" ? "confirmed" : "unconfirmed",
      };
    }
    if (state.status === "completed") return { number: i + 1, at, state: "cancelled" };
    if (state.status === "not_confirmed") return { number: i + 1, at, state: "stopped" };
    return { number: i + 1, at, state: "upcoming" };
  });
}
