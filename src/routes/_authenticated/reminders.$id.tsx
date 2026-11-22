import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CalendarDays, Languages, Mic, Phone, PhoneCall, Pill, Trash2, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/carecall/app-shell";
import { CallPlanList } from "@/components/carecall/call-plan";
import { Card, CategoryIcon, SectionTitle, StatusBadge } from "@/components/carecall/bits";
import { useT } from "@/components/carecall/use-t";
import { DevSchedulerButton } from "@/components/carecall/dev-scheduler";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { callPlan, initialCallState } from "@/lib/calls";
import { LANGS } from "@/lib/i18n";
import { lastDate, nextOccurrence, occursOn, zonedTime } from "@/lib/schedule";
import { speak } from "@/lib/speech";
import { findLog, todayKey, useActions, useAppState } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/reminders/$id")({
  head: () => ({
    meta: [
      { title: "Reminder details — CareCall India" },
      { name: "description", content: "Reminder schedule, spoken message and today's call plan." },
      { property: "og:title", content: "Reminder details — CareCall India" },
      { property: "og:description", content: "See when CareCall will call and what it will say." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReminderDetails,
});

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-3">
      <span className="mt-0.5 text-primary [&_svg]:size-7" aria-hidden>
        {icon}
      </span>
      <div>
        <p className="text-base text-muted-foreground">{label}</p>
        <div className="text-lg font-bold">{children}</div>
      </div>
    </div>
  );
}

function ReminderDetails() {
  const { id } = Route.useParams();
  const state = useAppState(30_000);
  const navigate = useNavigate();
  const { t, fmtHm, fmtDateKey, weekdayShort } = useT();
  const actions = useActions();
  if (!state) return <AppShell title={t("details")} back>{null}</AppShell>;
  const r = state.reminders.find((x) => x.id === id);
  if (!r) {
    return (
      <AppShell title={t("details")} back>
        <p className="mt-10 text-center text-xl">—</p>
        <Button asChild size="lg" className="mt-6">
          <Link to="/home">{t("home")}</Link>
        </Button>
      </AppShell>
    );
  }
  const today = todayKey(state);
  const isToday = occursOn(r, today);
  const log = findLog(state, r.id, today);
  const nextDate = nextOccurrence(r, today);
  const end = lastDate(r);
  const med = state.medicines.find((m) => m.id === r.medicineId);
  const longDate = (k: string) => fmtDateKey(k);

  const repeatText =
    r.repeat === "once"
      ? `${t("rep_once")} · ${longDate(r.startDate)}`
      : r.repeat === "daily"
        ? t("everyDay")
        : r.days.map((d) => weekdayShort(d)).join(", ");

  return (
    <AppShell title={t("details")} back>
      <div className="flex items-start gap-4 pt-2">
        <CategoryIcon category={r.category} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-primary">{t(`cat_${r.category}`)}</p>
          <h2 className="text-3xl font-bold leading-tight">{r.title}</h2>
          <p className="mt-1 text-3xl font-bold tabular-nums">{fmtHm(r.time)}</p>
        </div>
      </div>

      <Card className="mt-6 border-l-8 border-l-primary">
        <p className="text-base text-muted-foreground">{t("message")}</p>
        <p className="mt-1 text-xl leading-snug">“{r.message}”</p>
        <Button variant="soft" className="mt-4" onClick={() => speak(r.message, r.language, r.voice)}>
          <Volume2 aria-hidden /> {t("playMessage")}
        </Button>
      </Card>

      {isToday && (
        <>
          <SectionTitle>
            {t("today")} · {t("callPlan")}
          </SectionTitle>
          <Card>
            <div className="mb-4">
              <StatusBadge status={log?.status ?? "scheduled"} />
            </div>
            <CallPlanList plan={callPlan(log ?? initialCallState(), zonedTime(today, r.time, state.profile.timezone))} />
            <Button asChild size="lg" className="mt-5">
              <Link to="/call" search={{ reminderId: r.id, record: true }}>
                <PhoneCall aria-hidden /> {t("simulateToday")}
              </Link>
            </Button>
            <DevSchedulerButton className="mt-4" />
          </Card>
        </>
      )}

      <SectionTitle>{t("details")}</SectionTitle>
      <Card className="divide-y py-2">
        <Row icon={<CalendarDays />} label={t("repeat")}>
          {repeatText}
          {r.repeat !== "once" && (
            <span className="block text-base font-normal text-muted-foreground">
              {longDate(r.startDate)}
              {end ? ` → ${longDate(end)}` : " →"}
            </span>
          )}
          {nextDate && nextDate !== today && (
            <span className="block text-base font-normal text-muted-foreground">
              {t("nextCallAt")}: {longDate(nextDate)}
            </span>
          )}
        </Row>
        <Row icon={<Phone />} label={t("phoneNumber")}>
          <span className="tracking-wide">{r.phone}</span>
        </Row>
        <Row icon={<Languages />} label={t("language")}>
          {LANGS.find((l) => l.code === r.language)?.native}
        </Row>
        <Row icon={<Mic />} label={t("voice")}>
          {t(`voice_${r.voice}`)}
        </Row>
        {med && (
          <Row icon={<Pill />} label={t("medicineStock")}>
            <Link to="/medicine" className="underline underline-offset-4">
              {med.name} · {med.stock} {med.unit}
            </Link>
          </Row>
        )}
      </Card>

      <div className="mt-6 grid gap-3">
        <Button asChild variant="soft" size="lg">
          <Link to="/call" search={{ reminderId: r.id }}>
            <PhoneCall aria-hidden /> {t("testCall")}
          </Link>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="lg" className="border-2 border-destructive text-destructive">
              <Trash2 aria-hidden /> {t("deleteReminder")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-3xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl">{t("deleteReminder")}?</AlertDialogTitle>
            </AlertDialogHeader>
            <p className="text-lg">{r.title}</p>
            <AlertDialogFooter className="gap-3">
              <AlertDialogCancel className="min-h-13 rounded-full text-lg">{t("back")}</AlertDialogCancel>
              <AlertDialogAction
                className="min-h-13 rounded-full bg-destructive text-lg text-destructive-foreground"
                onClick={async () => {
                  const ok = await actions.deleteReminder(r.id);
                  if (ok === null) return;
                  toast.success(t("deleted"));
                  navigate({ to: "/home" });
                }}
              >
                {t("deleteReminder")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppShell>
  );
}
