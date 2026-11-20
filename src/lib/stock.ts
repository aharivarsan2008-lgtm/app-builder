export interface MedicineStock {
  stock: number;
  perDose: number; // quantity used per confirmed dose
  lowThreshold: number;
}

/** Stock only goes down when a dose is confirmed (user pressed 1). */
export function applyConfirmedDose<T extends MedicineStock>(m: T): T {
  return { ...m, stock: Math.max(0, m.stock - m.perDose) };
}

export function addRefill<T extends MedicineStock>(m: T, qty: number): T {
  if (!Number.isFinite(qty) || qty <= 0) return m;
  return { ...m, stock: m.stock + qty };
}

export function isLowStock(m: MedicineStock): boolean {
  return m.stock <= m.lowThreshold;
}

/** How many more confirmed reminders the current stock covers. */
export function remainingDoses(m: MedicineStock): number {
  if (m.perDose <= 0) return 0;
  return Math.floor(m.stock / m.perDose);
}

/** Estimated days left, given how many confirmed reminders use it per day. */
export function remainingDays(m: MedicineStock, remindersPerDay: number): number | null {
  if (remindersPerDay <= 0) return null;
  return Math.floor(remainingDoses(m) / remindersPerDay);
}
