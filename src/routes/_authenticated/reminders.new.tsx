import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Volume2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/carecall/app-shell";
import { CATEGORY_META } from "@/components/carecall/bits";
import { ChoiceGroup, Field, SelectInput, TextArea, TextInput } from "@/components/carecall/form";
import { useT } from "@/components/carecall/use-t";
import { Button } from "@/components/ui/button";
import { LANGS, type Lang } from "@/lib/i18n";
import { addDays, type EndMode, type RepeatMode } from "@/lib/schedule";
import { speak } from "@/lib/speech";
import { todayKey, useActions, useAppState, type Category, type Reminder, type Voice } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reminders/new")({
  head: () => ({
    meta: [
      { title: "Add reminder — CareCall India" },
      { name: "description", content: "Create a phone-call reminder for medicine, insulin, a task or an appointment." },
      { property: "og:title", content: "Add reminder — CareCall India" },
      { property: "og:description", content: "Set the time, message, language and voice for a reminder call." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AddReminder,
});

const CATS: Category[] = ["medicine", "insulin", "task", "appointment"];

function AddReminder() {
  const state = useAppState();
  if (!state) return <AppShell back nav={false}>{null}</AppShell>;
  return <AddReminderForm defaultPhone={state.profile.phone} defaultLang={state.profile.language} today={todayKey(state)} />;
}

function AddReminderForm({ defaultPhone, defaultLang, today }: { defaultPhone: string; defaultLang: Lang; today: string }) {
  const state = useAppState();
  const navigate = useNavigate();
  const { t, weekdayShort } = useT();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("medicine");
  const [message, setMessage] = useState("");
  const actions = useActions();
  const [saving, setSaving] = useState(false);
  const [startDate, setStartDate] = useState(today);
  const [time, setTime] = useState("08:00");
  const [repeat, setRepeat] = useState<RepeatMode>("daily");
  const [days, setDays] = useState<number[]>([]);
  const [endMode, setEndMode] = useState<EndMode>("count");
  const [endDate, setEndDate] = useState("");
  const [dayCount, setDayCount] = useState("");
  const [language, setLanguage] = useState<Lang>(defaultLang);
  const [voice, setVoice] = useState<Voice>("female");
  const [phone, setPhone] = useState(defaultPhone);
  const [medicineId, setMedicineId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggleDay = (d: number) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!title.trim()) errs["title"] = t("required");
    if (!message.trim()) errs["message"] = t("required");
    if (!time) errs["time"] = t("required");
    if (phone.replace(/\D/g, "").length < 10) errs["phone"] = t("required");
    if (repeat === "days" && days.length === 0) errs["days"] = t("required");
    if (repeat !== "once" && endMode === "date" && endDate && endDate < startDate) errs["endDate"] = t("required");
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error(t("required"));
      return;
    }
    const r: Omit<Reminder, "id"> = {
      title: title.trim(),
      category,
      message: message.trim(),
      startDate,
      time,
      repeat,
      days,
      endMode,
      language,
      voice,
      phone: phone.trim(),
      // "Number of days" is stored as the matching end date.
      ...(endMode === "date" && endDate ? { endDate } : {}),
      ...(endMode === "count" && Number(dayCount) > 0 ? { endDate: addDays(startDate, Number(dayCount) - 1) } : {}),
      ...((category === "medicine" || category === "insulin") && medicineId ? { medicineId } : {}),
    };
    setSaving(true);
    const id = await actions.addReminder(r);
    setSaving(false);
    if (!id) return;
    toast.success(t("saved"));
    navigate({ to: "/reminders/$id", params: { id }, replace: true });
  };

  return (
    <AppShell title={t("addReminder")} back nav={false}>
      <form onSubmit={submit} className="space-y-7" noValidate>
        <Field label={t("title")} error={errors["title"]}>
          {(id) => (
            <TextInput id={id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Morning tablet" aria-invalid={!!errors["title"]} />
          )}
        </Field>

        <ChoiceGroup
          legend={t("category")}
          name="category"
          value={category}
          onChange={setCategory}
          choices={CATS.map((c) => {
            const Icon = CATEGORY_META[c].icon;
            return { value: c, label: t(`cat_${c}`), icon: <Icon aria-hidden className="size-7 shrink-0" /> };
          })}
        />

        <Field label={t("message")} hint={t("messageHint")} error={errors["message"]}>
          {(id, d) => (
            <>
              <TextArea
                id={id}
                aria-describedby={d}
                aria-invalid={!!errors["message"]}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="It is time for your tablet, as your doctor advised. Press 1 when done."
              />
              <Button type="button" variant="soft" size="sm" disabled={!message.trim()} onClick={() => speak(message, language, voice)}>
                <Volume2 aria-hidden /> {t("playMessage")}
              </Button>
            </>
          )}
        </Field>

        <div className="grid gap-5">
          <Field label={t("startDate")}>
            {(id) => <TextInput id={id} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />}
          </Field>
          <Field label={t("time")} error={errors["time"]}>
            {(id) => <TextInput id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
          </Field>
        </div>

        <ChoiceGroup
          legend={t("repeat")}
          name="repeat"
          value={repeat}
          onChange={setRepeat}
          columns={1}
          choices={[
            { value: "once", label: t("rep_once") },
            { value: "daily", label: t("rep_daily") },
            { value: "days", label: t("rep_days") },
          ]}
        />

        {repeat === "days" && (
          <fieldset>
            <legend className="mb-2 text-lg font-bold">{t("rep_days")}</legend>
            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDay(d)}
                    className={cn(
                      "min-h-14 rounded-xl border-2 text-sm font-bold",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
                    )}
                  >
                    {weekdayShort(d)}
                  </button>
                );
              })}
            </div>
            {errors["days"] && <p role="alert" className="mt-2 font-bold text-destructive">{errors["days"]}</p>}
          </fieldset>
        )}

        {repeat !== "once" && (
          <div className="space-y-4 rounded-3xl bg-surface p-4">
            <ChoiceGroup
              legend={t("ends")}
              name="ends"
              value={endMode}
              onChange={setEndMode}
              columns={1}
              choices={[
                { value: "count", label: t("endByCount") },
                { value: "date", label: t("endByDate") },
              ]}
            />
            {endMode === "date" ? (
              <Field label={t("endDate")} hint={t("noEnd")} error={errors["endDate"]}>
                {(id, d) => (
                  <TextInput id={id} aria-describedby={d} type="date" min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                )}
              </Field>
            ) : (
              <Field label={t("numberOfDays")} hint={t("noEnd")}>
                {(id, d) => (
                  <TextInput id={id} aria-describedby={d} type="number" inputMode="numeric" min={1} value={dayCount} onChange={(e) => setDayCount(e.target.value)} placeholder="30" />
                )}
              </Field>
            )}
          </div>
        )}

        <ChoiceGroup
          legend={t("language")}
          name="language"
          value={language}
          onChange={setLanguage}
          columns={3}
          choices={LANGS.map((l) => ({ value: l.code, label: l.native }))}
        />

        <ChoiceGroup
          legend={t("voice")}
          name="voice"
          value={voice}
          onChange={setVoice}
          columns={1}
          choices={[
            { value: "female", label: t("voice_female") },
            { value: "male", label: t("voice_male") },
            { value: "slow", label: t("voice_slow") },
          ]}
        />

        <Field label={t("phoneNumber")} hint={t("phoneHint")} error={errors["phone"]}>
          {(id, d) => (
            <TextInput
              id={id}
              aria-describedby={d}
              aria-invalid={!!errors["phone"]}
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="text-xl tracking-wide"
            />
          )}
        </Field>

        {(category === "medicine" || category === "insulin") && state && state.medicines.length > 0 && (
          <Field label={t("linkMedicine")} hint={t("stockNote")}>
            {(id, d) => (
              <SelectInput id={id} aria-describedby={d} value={medicineId} onChange={(e) => setMedicineId(e.target.value)}>
                <option value="">{t("none")}</option>
                {state.medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
        )}

        <Button type="submit" size="lg" disabled={saving}>
          {t("save")}
        </Button>
      </form>
    </AppShell>
  );
}
