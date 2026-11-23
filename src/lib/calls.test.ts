import { describe, expect, it } from "vitest";
import {
  applySchedulerStep,
  callPlan,
  callTimes,
  confirmCall,
  endCallWithoutConfirm,
  initialCallState,
  nextCallAt,
  recordCall,
  schedulerStep,
  shouldStartReminder,
  type CallState,
} from "./calls";

const at8 = new Date(2026, 10, 20, 8, 0, 0);
const mins = (d: Date) => (d.getTime() - at8.getTime()) / 60_000;

describe("CareCall 3-call rule", () => {
  it("plans exactly 3 calls at scheduled time, +7 and +14 minutes", () => {
    expect(callTimes(at8).map(mins)).toEqual([0, 7, 14]);
  });

  it("pressing 1 on the first call completes it and cancels the 2 remaining calls", () => {
    const s = recordCall(initialCallState(), "pressed_1", at8);
    expect(s.status).toBe("completed");
    expect(nextCallAt(s, at8)).toBeNull();
    expect(callPlan(s, at8).map((c) => c.state)).toEqual(["confirmed", "cancelled", "cancelled"]);
  });

  it("answering without pressing 1 is not confirmation and retries after 7 minutes", () => {
    const s = recordCall(initialCallState(), "answered_no_press", at8);
    expect(s.status).toBe("in_progress");
    expect(mins(nextCallAt(s, at8)!)).toBe(7);
  });

  it("pressing 1 on the second call completes it and cancels the third", () => {
    let s = recordCall(initialCallState(), "no_answer", at8);
    s = recordCall(s, "pressed_1", at8);
    expect(s.status).toBe("completed");
    expect(callPlan(s, at8).map((c) => c.state)).toEqual(["unconfirmed", "confirmed", "cancelled"]);
  });

  it("after 3 unconfirmed calls it stops and is marked Not Confirmed", () => {
    let s = initialCallState();
    s = recordCall(s, "no_answer", at8);
    s = recordCall(s, "answered_no_press", at8);
    expect(mins(nextCallAt(s, at8)!)).toBe(14);
    s = recordCall(s, "no_answer", at8);
    expect(s.status).toBe("not_confirmed");
    expect(nextCallAt(s, at8)).toBeNull();
  });

  it("never places a 4th call", () => {
    let s = initialCallState();
    for (let i = 0; i < 5; i++) s = recordCall(s, "no_answer", at8);
    expect(s.attempts).toHaveLength(3);
    expect(recordCall(s, "pressed_1", at8).status).toBe("not_confirmed");
  });
});

const plus = (m: number) => new Date(at8.getTime() + m * 60_000);

/** Run the scheduler once at `minute` after the set time. */
const tick = (s: CallState, minute: number) => applySchedulerStep(s, schedulerStep(s, at8, plus(minute)), plus(minute));

describe("automatic scheduler", () => {
  it("places call 1 at the set time and sets the next call 7 minutes later", () => {
    const step = schedulerStep(initialCallState(), at8, at8);
    expect(step).toEqual({ kind: "place_call", number: 1, nextCallAt: plus(7) });
  });

  it("does nothing before the set time", () => {
    expect(schedulerStep(initialCallState(), at8, plus(-1)).kind).toBe("wait");
  });

  it("places call 2 at +7 and call 3 at +14 when key 1 is not pressed", () => {
    let s = tick(initialCallState(), 0);
    expect(schedulerStep(s, at8, plus(6)).kind).toBe("wait");
    s = tick(s, 7);
    expect(s.attempts.map((a) => a.number)).toEqual([1, 2]);
    expect(schedulerStep(s, at8, plus(13)).kind).toBe("wait");
    const step3 = schedulerStep(s, at8, plus(14));
    expect(step3).toEqual({ kind: "place_call", number: 3, nextCallAt: null });
  });

  it("call 3 waits only 20 seconds for key 1, then marks Not Confirmed and never makes a 4th call", () => {
    let s = initialCallState();
    for (const m of [0, 7, 14]) s = tick(s, m);
    expect(s.attempts).toHaveLength(3);
    expect(schedulerStep(s, at8, plus(14 + 19 / 60)).kind).toBe("wait");
    expect(schedulerStep(s, at8, plus(14 + 20 / 60)).kind).toBe("mark_not_confirmed");
    s = tick(s, 14 + 20 / 60);
    expect(s.status).toBe("not_confirmed");
    expect(s.attempts.map((a) => a.outcome)).toEqual(["no_answer", "no_answer", "no_answer"]);
    expect(schedulerStep(s, at8, plus(60)).kind).toBe("wait");
    expect(tick(s, 60).attempts).toHaveLength(3);
  });

  it("running twice in the same minute places only one call", () => {
    const once = tick(initialCallState(), 0);
    expect(tick(once, 0).attempts).toHaveLength(1);
  });

  it("key 1 on call 2 completes the reminder and cancels call 3", () => {
    let s = tick(tick(initialCallState(), 0), 7);
    s = confirmCall(s);
    expect(s.status).toBe("completed");
    expect(schedulerStep(s, at8, plus(14)).kind).toBe("wait");
    expect(callPlan(s, at8).map((c) => c.state)).toEqual(["unconfirmed", "confirmed", "cancelled"]);
  });

  it("key 1 before any call is placed does nothing", () => {
    expect(confirmCall(initialCallState()).status).toBe("scheduled");
  });

  it("hanging up without key 1 is not confirmation and does not change the call times", () => {
    let s = endCallWithoutConfirm(tick(initialCallState(), 0), "answered_no_press");
    expect(s.status).toBe("in_progress");
    expect(nextCallAt(s, at8)).toEqual(plus(7));
    s = tick(s, 7);
    expect(s.attempts).toHaveLength(2);
  });

  it("only starts a reminder from its set time until the second call is due", () => {
    expect(shouldStartReminder(at8, plus(-1))).toBe(false);
    expect(shouldStartReminder(at8, at8)).toBe(true);
    expect(shouldStartReminder(at8, plus(6))).toBe(true);
    expect(shouldStartReminder(at8, plus(7))).toBe(false);
  });
});
