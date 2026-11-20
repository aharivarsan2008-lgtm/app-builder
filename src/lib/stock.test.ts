import { describe, expect, it } from "vitest";
import { addRefill, applyConfirmedDose, isLowStock, remainingDays, remainingDoses } from "./stock";

const m = { stock: 10, perDose: 2, lowThreshold: 4 };

describe("medicine stock", () => {
  it("subtracts the quantity used per confirmed dose", () => {
    expect(applyConfirmedDose(m).stock).toBe(8);
  });
  it("never goes below zero", () => {
    expect(applyConfirmedDose({ ...m, stock: 1 }).stock).toBe(0);
  });
  it("is low when stock is at or below the threshold", () => {
    expect(isLowStock({ ...m, stock: 4 })).toBe(true);
    expect(isLowStock({ ...m, stock: 5 })).toBe(false);
  });
  it("estimates remaining doses and days", () => {
    expect(remainingDoses(m)).toBe(5);
    expect(remainingDays(m, 2)).toBe(2);
  });
  it("adds a refill", () => {
    expect(addRefill(m, 30).stock).toBe(40);
  });
});
