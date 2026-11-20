export type RepeatMode = "once" | "daily" | "days";
export type EndMode = "date" | "count";

export interface Schedulable {
  startDate: string; // yyyy-mm-dd
  repeat: RepeatMode;
  days: number[]; // 0 = Sunday .. 6 = Saturday
  endMode: EndMode;
  endDate?: string;
  dayCount?: number;
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: string, n: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

/** Last date (inclusive) a reminder may run, or null when it runs forever. */
export function lastDate(r: Schedulable): string | null {
  if (r.repeat === "once") return r.startDate;
  if (r.endMode === "date") return r.endDate || null;
  if (r.dayCount && r.dayCount > 0) return addDays(r.startDate, r.dayCount - 1);
  return null;
}

export function occursOn(r: Schedulable, dateKey: string): boolean {
  if (dateKey < r.startDate) return false;
  const end = lastDate(r);
  if (end && dateKey > end) return false;
  if (r.repeat === "once") return dateKey === r.startDate;
  if (r.repeat === "daily") return true;
  return r.days.includes(fromDateKey(dateKey).getDay());
}

export function atTime(dateKey: string, time: string): Date {
  const d = fromDateKey(dateKey);
  const [h, m] = time.split(":").map(Number);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d;
}

/** Next date on/after `from` (within 14 days) the reminder occurs. */
export function nextOccurrence(r: Schedulable, from: string): string | null {
  for (let i = 0; i < 400; i++) {
    const k = addDays(from, i);
    const end = lastDate(r);
    if (end && k > end) return null;
    if (occursOn(r, k)) return k;
  }
  return null;
}

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

function zoneParts(d: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** The calendar date (yyyy-mm-dd) of an instant in the given time zone. */
export function dateKeyInZone(d: Date, timeZone: string): string {
  const p = zoneParts(d, timeZone);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** The instant when the wall clock in `timeZone` shows `dateKey` at `time` (HH:mm). */
export function zonedTime(dateKey: string, time: string, timeZone: string): Date {
  const [y, mo, d] = dateKey.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wall = Date.UTC(y ?? 1970, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = zoneParts(new Date(guess), timeZone);
    const shown = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
    guess += wall - shown;
  }
  return new Date(guess);
}
