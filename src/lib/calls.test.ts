import { describe, expect, it } from "vitest";
import { callPlan, callTimes, initialCallState, nextCallAt, recordCall } from "./calls";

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
