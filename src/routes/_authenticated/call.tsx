import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, CircleAlert, FastForward, PhoneOff, Phone, Volume2, BellOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CallPlanList } from "@/components/carecall/call-plan";
import { useT } from "@/components/carecall/use-t";
import { Button } from "@/components/ui/button";
import { callPlan, initialCallState, nextCallAt, recordCall, type CallOutcome, type CallState } from "@/lib/calls";
import { zonedTime } from "@/lib/schedule";
import { speak, stopSpeaking } from "@/lib/speech";
import { findLog, todayKey, useActions, useAppState, type Reminder } from "@/lib/store";
import { cn } from "@/lib/utils";

interface CallSearch {
  reminderId?: string;
  record?: boolean;
}

export const Route = createFileRoute("/_authenticated/call")({
  validateSearch: (s: Record<string, unknown>): CallSearch => {
    const out: CallSearch = {};
    if (typeof s["reminderId"] === "string") out.reminderId = s["reminderId"];
    if (s["record"] === true || s["record"] === "true") out.record = true;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Test call — CareCall India" },
      { name: "description", content: "See exactly what a CareCall reminder call looks like, with retries at +7 and +14 minutes." },
      { property: "og:title", content: "Test call — CareCall India" },
      { property: "og:description", content: "Press 1 to confirm. Without it, we call again at +7 and +14 minutes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CallPage,
});

function CallPage() {
  const state = useAppState();
  const { reminderId, record } = Route.useSearch();
  if (!state) return <div className="min-h-dvh bg-call" />;
  const reminder = state.reminders.find((r) => r.id === reminderId) ?? state.reminders[0];
  if (!reminder) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 bg-call p-6 text-call-foreground">
        <p className="text-xl">No reminders yet.</p>
        <Button asChild variant="accent" size="lg">
          <Link to="/reminders/new">Add reminder</Link>
        </Button>
      </div>
    );
  }
  return <CallSimulator key={`${reminder.id}-${record ? 1 : 0}`} reminder={reminder} record={!!record} />;
}

function CallSimulator({ reminder, record }: { reminder: Reminder; record: boolean }) {
  const app = useAppState();
  const navigate = useNavigate();
  const { t, fmtTime } = useT();
  const actions = useActions();
  const timezone = app?.profile.timezone ?? "Asia/Kolkata";
  const today = app ? todayKey(app) : "";
  const savedLog = record && app ? findLog(app, reminder.id, today) : undefined;
  const [busy, setBusy] = useState(false);

  const scheduledAt = useMemo(() => {
    if (record) return zonedTime(today, reminder.time, timezone);
    const d = new Date();
    d.setSeconds(0, 0);
    return d;
  }, [record, today, reminder.time, timezone]);

  const [local, setLocal] = useState<CallState>(initialCallState());
  const call: CallState = record ? (savedLog ?? initialCallState()) : local;
  // "ringing" while a call is live; "between" after an unconfirmed call while waiting for the retry.
  const [ringing, setRinging] = useState(call.status !== "completed" && call.status !== "not_confirmed" && call.attempts.length === 0);

  const plan = callPlan(call, scheduledAt);
  const next = nextCallAt(call, scheduledAt);
  const callNumber = call.attempts.length + 1;

  useEffect(() => () => stopSpeaking(), []);

  const outcome = async (o: CallOutcome) => {
    stopSpeaking();
    if (record) {
      setBusy(true);
      const ok = await actions.recordCallOutcome(reminder, today, o, timezone);
      setBusy(false);
      if (ok === null) return;
    } else setLocal((s) => recordCall(s, o, new Date(scheduledAt.getTime() + s.attempts.length * 7 * 60_000)));
    setRinging(false);
  };

  const goBack = () =>
    record ? navigate({ to: "/reminders/$id", params: { id: reminder.id } }) : navigate({ to: "/home" });

  return (
    <div className="min-h-dvh bg-call text-call-foreground">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-5">
        <p className="rounded-full bg-call-foreground/10 px-4 py-2 text-center text-base text-call-muted">
          {record ? t("liveMode") : t("testMode")}
        </p>

        {ringing && (
          <section aria-live="assertive" className="flex flex-1 flex-col">
            <div className="mt-6 flex flex-col items-center text-center">
              <div className="relative flex size-20 items-center justify-center">
                <span aria-hidden className="absolute inset-0 rounded-full bg-accent animate-ring-pulse" />
                <span className="relative flex size-20 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Phone className="size-10 animate-ring-shake" aria-hidden />
                </span>
              </div>
              <h1 className="mt-4 text-2xl font-bold leading-tight">{t("isCalling")}</h1>
              <p className="mt-2 text-xl text-call-muted">
                {t("callOf", { n: callNumber })} · {fmtTime(plan[callNumber - 1]?.at ?? scheduledAt)}
              </p>
            </div>

            <div className="mt-5 rounded-3xl bg-call-foreground/10 p-4">
              <p className="text-lg font-bold text-accent">{reminder.title}</p>
              <p className="mt-1 text-xl leading-snug">“{reminder.message}”</p>
              <Button
                variant="callGhost"
                size="sm"
                className="mt-3"
                onClick={() => speak(reminder.message, reminder.language, reminder.voice)}
              >
                <Volume2 aria-hidden /> {t("playMessage")}
              </Button>
            </div>

            <p className="mt-5 text-center text-lg font-bold">{t("pressToConfirm")}</p>
            <Button variant="confirm" size="xl" className="mt-3" disabled={busy} onClick={() => outcome("pressed_1")}>
              {t("confirmBtn")}
            </Button>
            <p className="mt-3 text-center text-base text-call-muted">{t("answeringNote")}</p>

            <div className="mt-auto grid gap-3 pt-6">
              <Button variant="callGhost" size="lg" disabled={busy} onClick={() => outcome("answered_no_press")}>
                <PhoneOff aria-hidden /> {t("hangUp")}
              </Button>
              <Button variant="callGhost" size="lg" disabled={busy} onClick={() => outcome("no_answer")}>
                <BellOff aria-hidden /> {t("noAnswer")}
              </Button>
            </div>
          </section>
        )}

        {!ringing && call.status === "completed" && (
          <Result
            icon={<CheckCircle2 className="size-16" aria-hidden />}
            iconCls="bg-success text-success-foreground"
            title={t("completedTitle")}
            body={t("completedBody")}
          />
        )}
        {!ringing && call.status === "not_confirmed" && (
          <Result
            icon={<CircleAlert className="size-16" aria-hidden />}
            iconCls="bg-destructive text-destructive-foreground"
            title={t("notConfirmedTitle")}
            body={t("notConfirmedBody")}
          />
        )}
        {!ringing && (call.status === "in_progress" || call.status === "scheduled") && (
          <section aria-live="polite" className="mt-10 text-center">
            <h1 className="text-3xl font-bold">{call.status === "scheduled" ? reminder.title : t("waitingTitle")}</h1>
            {next && (
              <p className="mt-3 text-2xl">
                {t("nextCallAt")} <strong className="tabular-nums text-accent">{fmtTime(next)}</strong>
              </p>
            )}
          </section>
        )}

        {!ringing && (
          <>
            <div className="mt-8">
              <CallPlanList plan={plan} tone="dark" />
            </div>
            <div className="mt-auto grid gap-3 pt-8">
              {next && (
                <Button variant="accent" size="lg" onClick={() => setRinging(true)}>
                  <FastForward aria-hidden /> {call.status === "scheduled" ? t("startTestCall") : t("simulateNext")}
                </Button>
              )}
              {!next && !record && (
                <Button
                  variant="callGhost"
                  size="lg"
                  onClick={() => {
                    setLocal(initialCallState());
                    setRinging(true);
                  }}
                >
                  {t("tryAgain")}
                </Button>
              )}
              <Button variant={next ? "callGhost" : "accent"} size="lg" onClick={goBack}>
                {t("done")}
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Result({ icon, iconCls, title, body }: { icon: React.ReactNode; iconCls: string; title: string; body: string }) {
  return (
    <section aria-live="assertive" className="mt-10 flex flex-col items-center text-center">
      <span className={cn("flex size-28 items-center justify-center rounded-full", iconCls)}>{icon}</span>
      <h1 className="mt-6 text-4xl font-bold">{title}</h1>
      <p className="mt-3 text-xl text-call-muted">{body}</p>
    </section>
  );
}
