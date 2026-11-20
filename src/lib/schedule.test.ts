import { describe, expect, it } from "vitest";
import { occursOn } from "./schedule";

const base = { startDate: "2026-11-16", days: [], endMode: "count" as const };

describe("reminder repeat", () => {
  it("once only on the start date", () => {
    const r = { ...base, repeat: "once" as const };
    expect(occursOn(r, "2026-11-16")).toBe(true);
    expect(occursOn(r, "2026-11-17")).toBe(false);
  });
  it("daily stops after the number of days", () => {
    const r = { ...base, repeat: "daily" as const, dayCount: 3 };
    expect(occursOn(r, "2026-11-18")).toBe(true);
    expect(occursOn(r, "2026-11-19")).toBe(false);
  });
  it("selected days only on those weekdays and until the end date", () => {
    // 2026-11-20 is a Friday
    const r = { ...base, repeat: "days" as const, days: [5], endMode: "date" as const, endDate: "2026-11-27" };
    expect(occursOn(r, "2026-11-20")).toBe(true);
    expect(occursOn(r, "2026-11-19")).toBe(false);
    expect(occursOn(r, "2026-12-04")).toBe(false);
  });
});

import { dateKeyInZone, zonedTime } from "./schedule";

describe("India time zone", () => {
  it("8:00 AM in Asia/Kolkata is 02:30 UTC", () => {
    expect(zonedTime("2026-11-20", "08:00", "Asia/Kolkata").toISOString()).toBe("2026-11-20T02:30:00.000Z");
  });
  it("uses the India date, not the device date", () => {
    // 20:00 UTC on the 20th is already 01:30 on the 21st in India
    expect(dateKeyInZone(new Date("2026-11-20T20:00:00Z"), "Asia/Kolkata")).toBe("2026-11-21");
  });
});
