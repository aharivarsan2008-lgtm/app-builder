import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { callTimes, nextCallAt, recordCall, type CallAttempt, type CallOutcome, type CallState, type CallStatus } from "./calls";
import { translate, type Lang } from "./i18n";
import { dateKeyInZone, DEFAULT_TIMEZONE, occursOn, zonedTime, type EndMode, type RepeatMode } from "./schedule";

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
  id: string;
  reminderId: string;
  date: string; // calendar date in the user's time zone
  scheduledAt: string;
}

export interface Profile {
  name: string;
  phone: string;
  language: Lang;
  voice: Voice;
  timezone: string;
  onboarded: boolean;
}

export interface AppState {
  userId: string;
  profile: Profile;
  reminders: Reminder[];
  medicines: Medicine[];
  logs: CallLog[];
}

export const APP_QUERY_KEY = ["app-state"] as const;

/* ---------- mapping between database rows and app shapes ---------- */

const DB_STATUS: Record<CallStatus, string> = {
  scheduled: "scheduled",
  in_progress: "calling",
  completed: "completed",
  not_confirmed: "not_confirmed",
};
const fromDbStatus = (s: string): CallStatus =>
  s === "calling" ? "in_progress" : s === "completed" ? "completed" : s === "scheduled" ? "scheduled" : "not_confirmed";

const DB_RESULT: Record<CallOutcome, string> = { pressed_1: "confirmed", answered_no_press: "answered", no_answer: "no_answer" };
const fromDbResult = (r: string): CallOutcome =>
  r === "confirmed" ? "pressed_1" : r === "answered" ? "answered_no_press" : "no_answer";

type OccurrenceRow = {
  id: string;
  reminder_id: string;
  scheduled_at: string;
  status: string;
  call_attempts: { attempt_number: number; initiated_at: string; result: string }[] | null;
};

function toCallState(o: OccurrenceRow): CallState {
  const attempts: CallAttempt[] = [...(o.call_attempts ?? [])]
    .sort((a, b) => a.attempt_number - b.attempt_number)
    .map((a) => ({ number: a.attempt_number, at: a.initiated_at, outcome: fromDbResult(a.result) }));
  return { status: fromDbStatus(o.status), attempts };
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

async function fetchAppState(): Promise<AppState | null> {
  const uid = await currentUserId();
  if (!uid) return null;
  const [p, r, m, o] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
    supabase.from("reminders").select("*").eq("is_active", true).order("reminder_time"),
    supabase.from("medicines").select("*").order("created_at"),
    supabase
      .from("reminder_occurrences")
      .select("id, reminder_id, scheduled_at, status, call_attempts(attempt_number, initiated_at, result)")
      .order("scheduled_at", { ascending: false })
      .limit(500),
  ]);
  const err = p.error ?? r.error ?? m.error ?? o.error;
  if (err) throw err;
  if (!p.data) throw new Error("Profile not found");
  const tz = p.data.timezone || DEFAULT_TIMEZONE;

  return {
    userId: uid,
    profile: {
      name: p.data.full_name,
      phone: p.data.phone_number,
      language: (p.data.preferred_language as Lang | null) ?? "en",
      voice: p.data.preferred_voice as Voice,
      timezone: tz,
      onboarded: p.data.preferred_language != null,
    },
    reminders: (r.data ?? []).map((x) => ({
      id: x.id,
      title: x.title,
      category: x.category as Category,
      message: x.spoken_message,
      startDate: x.start_date,
      time: x.reminder_time.slice(0, 5),
      repeat: x.repeat_type === "selected_days" ? "days" : (x.repeat_type as RepeatMode),
      days: x.selected_days ?? [],
      endMode: x.end_date ? "date" : "count",
      ...(x.end_date ? { endDate: x.end_date } : {}),
      language: x.language as Lang,
      voice: x.voice as Voice,
      phone: x.phone_number,
      ...(x.medicine_id ? { medicineId: x.medicine_id } : {}),
    })),
    medicines: (m.data ?? []).map((x) => ({
      id: x.id,
      name: x.name,
      stock: Number(x.current_stock),
      perDose: Number(x.quantity_per_confirmed_dose),
      lowThreshold: Number(x.low_stock_threshold),
      unit: x.unit_label,
    })),
    logs: ((o.data ?? []) as OccurrenceRow[]).map((x) => ({
      ...toCallState(x),
      id: x.id,
      reminderId: x.reminder_id,
      scheduledAt: x.scheduled_at,
      date: dateKeyInZone(new Date(x.scheduled_at), tz),
    })),
  };
}

export function useAppQuery() {
  return useQuery({ queryKey: APP_QUERY_KEY, queryFn: fetchAppState, staleTime: 30_000 });
}

/** Signed-in user's data, or null while loading / signed out. */
export function useAppState(): AppState | null {
  return useAppQuery().data ?? null;
}

export function todayKey(s: AppState) {
  return dateKeyInZone(new Date(), s.profile.timezone);
}

export function findLog(s: AppState, reminderId: string, date: string) {
  return s.logs.find((l) => l.reminderId === reminderId && l.date === date);
}

export function todaysReminders(s: AppState, today = todayKey(s)) {
  return s.reminders
    .filter((r) => occursOn(r, today))
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((r) => ({ reminder: r, log: findLog(s, r.id, today) }));
}

/* ---------- sample reminder wording, applied when a language is first chosen ---------- */

const SAMPLE_EN = {
  tablet: "Morning tablet",
  insulin: "Evening insulin",
  appt: "Doctor appointment",
} as const;

const SAMPLE_TEXT: Record<Exclude<Lang, "en">, Record<keyof typeof SAMPLE_EN, { title: string; message: string }>> = {
  hi: {
    tablet: { title: "सुबह की गोली", message: "सुप्रभात। डॉक्टर की सलाह के अनुसार सुबह की गोली का समय हो गया है। लेने के बाद 1 दबाएँ।" },
    insulin: { title: "शाम का इंसुलिन", message: "शुभ संध्या। डॉक्टर की सलाह के अनुसार इंसुलिन इंजेक्शन का समय हो गया है। हो जाने पर 1 दबाएँ।" },
    appt: { title: "डॉक्टर अपॉइंटमेंट", message: "आज सुबह 10:30 बजे डॉक्टर से मिलना है। अपनी रिपोर्ट तैयार रखें। पुष्टि के लिए 1 दबाएँ।" },
  },
  ta: {
    tablet: { title: "காலை மாத்திரை", message: "காலை வணக்கம். மருத்துவர் சொன்னபடி காலை மாத்திரை நேரம். எடுத்த பிறகு 1 அழுத்தவும்." },
    insulin: { title: "மாலை இன்சுலின்", message: "மாலை வணக்கம். மருத்துவர் சொன்னபடி இன்சுலின் ஊசி நேரம். முடிந்ததும் 1 அழுத்தவும்." },
    appt: { title: "மருத்துவர் சந்திப்பு", message: "இன்று காலை 10:30 மணிக்கு மருத்துவர் சந்திப்பு. அறிக்கைகளைத் தயாராக வைக்கவும். உறுதிசெய்ய 1 அழுத்தவும்." },
  },
};

/* ---------- writes ---------- */

function fail(error: unknown): never {
  throw error instanceof Error ? error : new Error(String((error as { message?: string })?.message ?? error));
}

async function saveProfile(p: { name?: string; phone?: string; language?: Lang }) {
  const uid = await currentUserId();
  if (!uid) fail("Not signed in");
  const { data: before, error: readErr } = await supabase.from("profiles").select("*").eq("id", uid).single();
  if (readErr) fail(readErr);

  const patch: { full_name?: string; phone_number?: string; preferred_language?: Lang } = {};
  if (p.name !== undefined) patch.full_name = p.name;
  if (p.phone !== undefined) patch.phone_number = p.phone;
  if (p.language !== undefined) patch.preferred_language = p.language;
  const { error } = await supabase.from("profiles").update(patch).eq("id", uid);
  if (error) fail(error);

  // A new phone number flows into reminders that had none or used the old number.
  if (p.phone && p.phone !== before.phone_number) {
    const { error: e } = await supabase
      .from("reminders")
      .update({ phone_number: p.phone })
      .in("phone_number", ["", before.phone_number]);
    if (e) fail(e);
  }

  // First language choice: switch sample reminders to that language.
  if (p.language && before.preferred_language == null) {
    const { error: e } = await supabase.from("reminders").update({ language: p.language }).eq("user_id", uid);
    if (e) fail(e);
    if (p.language !== "en") {
      const texts = SAMPLE_TEXT[p.language];
      for (const key of Object.keys(SAMPLE_EN) as (keyof typeof SAMPLE_EN)[]) {
        const tx = texts[key];
        const { error: e2 } = await supabase
          .from("reminders")
          .update({ title: tx.title, spoken_message: tx.message })
          .eq("user_id", uid)
          .eq("title", SAMPLE_EN[key]);
        if (e2) fail(e2);
      }
      for (const [en, local] of [["Morning tablet", texts.tablet.title], ["Insulin pen", p.language === "hi" ? "इंसुलिन पेन" : "இன்சுலின் பேனா"]] as const) {
        await supabase.from("medicines").update({ name: local }).eq("user_id", uid).eq("name", en);
      }
    }
  }
}

async function addReminder(r: Omit<Reminder, "id">): Promise<string> {
  const { data, error } = await supabase
    .from("reminders")
    .insert({
      title: r.title,
      category: r.category,
      spoken_message: r.message,
      phone_number: r.phone,
      language: r.language,
      voice: r.voice,
      start_date: r.startDate,
      reminder_time: r.time,
      repeat_type: r.repeat === "days" ? "selected_days" : r.repeat,
      selected_days: r.repeat === "days" ? r.days : [],
      end_date: r.repeat === "once" ? null : (r.endDate ?? null),
      medicine_id: r.medicineId ?? null,
    })
    .select("id")
    .single();
  if (error) fail(error);
  return data.id;
}

async function deleteReminder(id: string) {
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) fail(error);
}

/**
 * Record one call outcome for a reminder on a date. The 3-call rule comes from calls.ts;
 * the database blocks a 4th call and reopening a finished reminder, and lowers linked stock on completion.
 */
async function recordCallOutcome(reminder: Reminder, date: string, outcome: CallOutcome, timezone: string) {
  const sched = zonedTime(date, reminder.time, timezone);
  const select = "id, reminder_id, scheduled_at, status, call_attempts(attempt_number, initiated_at, result)";
  const load = () =>
    supabase.from("reminder_occurrences").select(select).eq("reminder_id", reminder.id).eq("scheduled_at", sched.toISOString()).maybeSingle();

  let { data: occ, error } = await load();
  if (error) fail(error);
  if (!occ) {
    const ins = await supabase
      .from("reminder_occurrences")
      .insert({ reminder_id: reminder.id, scheduled_at: sched.toISOString(), next_call_at: sched.toISOString() })
      .select(select)
      .single();
    if (ins.error && ins.error.code !== "23505") fail(ins.error);
    occ = ins.data ?? (await load()).data;
    if (!occ) fail("Could not start the reminder");
  }

  const state = toCallState(occ as OccurrenceRow);
  const callAt = callTimes(sched)[state.attempts.length] ?? new Date();
  const next = recordCall(state, outcome, callAt);
  if (next === state) return; // finished already: nothing changes

  const attempt = next.attempts[next.attempts.length - 1]!;
  const a = await supabase.from("call_attempts").insert({
    occurrence_id: occ.id,
    attempt_number: attempt.number,
    initiated_at: attempt.at,
    ended_at: attempt.at,
    result: DB_RESULT[outcome],
  });
  if (a.error) fail(a.error);

  const upd = await supabase
    .from("reminder_occurrences")
    .update({
      status: DB_STATUS[next.status],
      call_count: next.attempts.length,
      next_call_at: nextCallAt(next, sched)?.toISOString() ?? null,
      completed_at: next.status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", occ.id);
  if (upd.error) fail(upd.error);
}

async function addMedicine(m: Omit<Medicine, "id">) {
  const { error } = await supabase.from("medicines").insert({
    name: m.name,
    current_stock: m.stock,
    quantity_per_confirmed_dose: m.perDose,
    low_stock_threshold: m.lowThreshold,
    unit_label: m.unit,
  });
  if (error) fail(error);
}

async function refill(id: string, qty: number) {
  const { error } = await supabase.rpc("apply_stock_change", { _medicine_id: id, _amount: qty, _reason: "refill" });
  if (error) fail(error);
}

const WRITES = { saveProfile, addReminder, deleteReminder, recordCallOutcome, addMedicine, refill };

type Writes = typeof WRITES;
export type Actions = {
  [K in keyof Writes]: (...args: Parameters<Writes[K]>) => Promise<Awaited<ReturnType<Writes[K]>> | null>;
};

/** Database writes that refresh the screen afterwards. On failure they show a message and return null. */
export function useActions(): Actions {
  const qc = useQueryClient();
  const lang = (qc.getQueryData(APP_QUERY_KEY) as AppState | null | undefined)?.profile.language ?? "en";
  return useMemo(() => {
    const wrapped = {} as Record<string, unknown>;
    for (const [name, fn] of Object.entries(WRITES)) {
      wrapped[name] = async (...args: unknown[]) => {
        try {
          const result = await (fn as (...a: unknown[]) => Promise<unknown>)(...args);
          await qc.invalidateQueries({ queryKey: APP_QUERY_KEY });
          return result ?? true;
        } catch (e) {
          console.error(e);
          toast.error(translate(lang, "saveFailed"));
          await qc.invalidateQueries({ queryKey: APP_QUERY_KEY });
          return null;
        }
      };
    }
    return wrapped as Actions;
  }, [qc, lang]);
}
