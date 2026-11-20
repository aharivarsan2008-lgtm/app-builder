import { useSyncExternalStore } from "react";
import { initialCallState, recordCall, type CallOutcome, type CallState } from "./calls";
import { addDays, atTime, occursOn, toDateKey, type EndMode, type RepeatMode } from "./schedule";
import { addRefill, applyConfirmedDose } from "./stock";
import type { Lang } from "./i18n";

export type Category = "task" | "medicine" | "insulin" | "appointment";
export type Voice = "female" | "male" | "slow";

export interface Reminder {
  id: string;
  title: string;
  category: Category;
  message: string;
  startDate: string;
  time: string; // HH:mm
  repeat: RepeatMode;
  days: number[];
  endMode: EndMode;
  endDate?: string;
  dayCount?: number;
  language: Lang;
  voice: Voice;
  phone: string;
  medicineId?: string;
}

export interface Medicine {
  id: string;
  name: string;
  stock: number;
  perDose: number;
  lowThreshold: number;
  unit: string;
}

export interface CallLog extends CallState {
  id: string; // reminderId:date
  reminderId: string;
  date: string;
  scheduledAt: string;
}

export interface Profile {
  name: string;
  phone: string;
  language: Lang;
  onboarded: boolean;
}

export interface AppState {
  profile: Profile;
  reminders: Reminder[];
  medicines: Medicine[];
  logs: CallLog[];
}

const KEY = "carecall-india-v1";

/** Sample reminder wording per language, applied when the language is first chosen. */
const SAMPLE_TEXT: Record<Lang, Record<string, { title: string; message: string }>> = {
  en: {},
  hi: {
    "r-tablet": { title: "सुबह की गोली", message: "सुप्रभात। डॉक्टर की सलाह के अनुसार सुबह की गोली का समय हो गया है। लेने के बाद 1 दबाएँ।" },
    "r-insulin": { title: "शाम का इंसुलिन", message: "शुभ संध्या। डॉक्टर की सलाह के अनुसार इंसुलिन इंजेक्शन का समय हो गया है। हो जाने पर 1 दबाएँ।" },
    "r-appt": { title: "डॉक्टर अपॉइंटमेंट", message: "आज सुबह 10:30 बजे डॉक्टर से मिलना है। अपनी रिपोर्ट तैयार रखें। पुष्टि के लिए 1 दबाएँ।" },
  },
  ta: {
    "r-tablet": { title: "காலை மாத்திரை", message: "காலை வணக்கம். மருத்துவர் சொன்னபடி காலை மாத்திரை நேரம். எடுத்த பிறகு 1 அழுத்தவும்." },
    "r-insulin": { title: "மாலை இன்சுலின்", message: "மாலை வணக்கம். மருத்துவர் சொன்னபடி இன்சுலின் ஊசி நேரம். முடிந்ததும் 1 அழுத்தவும்." },
    "r-appt": { title: "மருத்துவர் சந்திப்பு", message: "இன்று காலை 10:30 மணிக்கு மருத்துவர் சந்திப்பு. அறிக்கைகளைத் தயாராக வைக்கவும். உறுதிசெய்ய 1 அழுத்தவும்." },
  },
};

function nextWeekday(from: string, weekday: number): string {
  for (let i = 0; i < 7; i++) {
    const k = addDays(from, i);
    const [y, m, d] = k.split("-").map(Number);
    if (new Date(y!, m! - 1, d!).getDay() === weekday) return k;
  }
  return from;
}

function sampleState(): AppState {
  const today = toDateKey(new Date());
  const start = addDays(today, -6);
  const phone = "+91 98765 43210";
  const reminders: Reminder[] = [
    {
      id: "r-tablet",
      title: "Morning tablet",
      category: "medicine",
      message: "Good morning. It is time for your morning tablet, as your doctor advised. Press 1 after you take it.",
      startDate: start,
      time: "08:00",
      repeat: "daily",
      days: [],
      endMode: "count",
      language: "en",
      voice: "female",
      phone,
      medicineId: "m-tablet",
    },
    {
      id: "r-insulin",
      title: "Evening insulin",
      category: "insulin",
      message: "Good evening. It is time for your insulin injection, as your doctor advised. Press 1 when it is done.",
      startDate: start,
      time: "20:00",
      repeat: "daily",
      days: [],
      endMode: "count",
      language: "en",
      voice: "female",
      phone,
      medicineId: "m-insulin",
    },
    {
      id: "r-appt",
      title: "Doctor appointment",
      category: "appointment",
      message: "You have a doctor appointment today at 10:30 AM. Please keep your reports ready. Press 1 to confirm.",
      startDate: nextWeekday(today, 5),
      time: "08:30",
      repeat: "once",
      days: [5],
      endMode: "count",
      language: "en",
      voice: "female",
      phone,
    },
  ];
  const medicines: Medicine[] = [
    { id: "m-tablet", name: "Morning tablet", stock: 18, perDose: 1, lowThreshold: 7, unit: "tablets" },
    { id: "m-insulin", name: "Insulin pen", stock: 6, perDose: 1, lowThreshold: 5, unit: "units of use" },
  ];
  const logs: CallLog[] = [];
  const mk = (r: Reminder, date: string, outcomes: CallOutcome[]) => {
    const sched = atTime(date, r.time);
    let s: CallState = initialCallState();
    outcomes.forEach((o, i) => {
      s = recordCall(s, o, new Date(sched.getTime() + i * 7 * 60_000));
    });
    logs.push({ ...s, id: `${r.id}:${date}`, reminderId: r.id, date, scheduledAt: sched.toISOString() });
  };
  const [tab, ins] = reminders as [Reminder, Reminder];
  const y1 = addDays(today, -1);
  const y2 = addDays(today, -2);
  mk(tab, y2, ["pressed_1"]);
  mk(ins, y2, ["no_answer", "answered_no_press", "no_answer"]);
  mk(tab, y1, ["answered_no_press", "pressed_1"]);
  mk(ins, y1, ["pressed_1"]);
  return {
    profile: { name: "", phone: "", language: "en", onboarded: false },
    reminders,
    medicines,
    logs,
  };
}

let state: AppState | null = null;
const listeners = new Set<() => void>();

function load(): AppState {
  if (state) return state;
  try {
    const raw = window.localStorage.getItem(KEY);
    state = raw ? (JSON.parse(raw) as AppState) : sampleState();
  } catch {
    state = sampleState();
  }
  return state;
}

function set(next: AppState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked */
  }
  listeners.forEach((l) => l());
}

function update(fn: (s: AppState) => AppState) {
  set(fn(load()));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Returns null until the browser has loaded saved data. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, load, () => null);
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const actions = {
  saveProfile(p: Partial<Profile>) {
    update((s) => {
      const profile = { ...s.profile, ...p };
      // New phone number flows into reminders still using the sample number.
      const reminders = p.phone
        ? s.reminders.map((r) => (r.phone === "+91 98765 43210" ? { ...r, phone: p.phone! } : r))
        : s.reminders;
      const lang = p.language;
      return {
        ...s,
        profile,
        reminders:
          lang && !s.profile.onboarded
            ? reminders.map((r) => ({ ...r, language: lang, ...(SAMPLE_TEXT[lang][r.id] ?? {}) }))
            : reminders,
      };
    });
  },
  addReminder(r: Omit<Reminder, "id">) {
    const id = uid();
    update((s) => ({ ...s, reminders: [...s.reminders, { ...r, id }] }));
    return id;
  },
  deleteReminder(id: string) {
    update((s) => ({
      ...s,
      reminders: s.reminders.filter((r) => r.id !== id),
      logs: s.logs.filter((l) => l.reminderId !== id),
    }));
  },
  /** Record one call outcome for a reminder on a date. Confirmed doses reduce linked stock. */
  recordCall(reminderId: string, date: string, outcome: CallOutcome) {
    update((s) => {
      const r = s.reminders.find((x) => x.id === reminderId);
      if (!r) return s;
      const id = `${reminderId}:${date}`;
      const existing = s.logs.find((l) => l.id === id);
      const sched = atTime(date, r.time);
      const base: CallLog = existing ?? {
        ...initialCallState(),
        id,
        reminderId,
        date,
        scheduledAt: sched.toISOString(),
      };
      const callAt = new Date(sched.getTime() + base.attempts.length * 7 * 60_000);
      const next = { ...base, ...recordCall(base, outcome, callAt) };
      const justCompleted = base.status !== "completed" && next.status === "completed";
      const medicines =
        justCompleted && r.medicineId
          ? s.medicines.map((m) => (m.id === r.medicineId ? applyConfirmedDose(m) : m))
          : s.medicines;
      const logs = existing ? s.logs.map((l) => (l.id === id ? next : l)) : [...s.logs, next];
      return { ...s, logs, medicines };
    });
  },
  resetLog(reminderId: string, date: string) {
    update((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== `${reminderId}:${date}`) }));
  },
  addMedicine(m: Omit<Medicine, "id">) {
    const id = uid();
    update((s) => ({ ...s, medicines: [...s.medicines, { ...m, id }] }));
    return id;
  },
  updateMedicine(id: string, patch: Partial<Medicine>) {
    update((s) => ({ ...s, medicines: s.medicines.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
  },
  refill(id: string, qty: number) {
    update((s) => ({ ...s, medicines: s.medicines.map((m) => (m.id === id ? addRefill(m, qty) : m)) }));
  },
  deleteMedicine(id: string) {
    update((s) => ({
      ...s,
      medicines: s.medicines.filter((m) => m.id !== id),
      reminders: s.reminders.map((r) => {
        if (r.medicineId !== id) return r;
        const { medicineId: _drop, ...rest } = r;
        return rest;
      }),
    }));
  },
};

export function todaysReminders(s: AppState, today = toDateKey(new Date())) {
  return s.reminders
    .filter((r) => occursOn(r, today))
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((r) => ({ reminder: r, log: s.logs.find((l) => l.id === `${r.id}:${today}`) }));
}

export function resetDemo() {
  const keepProfile = load().profile;
  set({ ...sampleState(), profile: keepProfile });
}
