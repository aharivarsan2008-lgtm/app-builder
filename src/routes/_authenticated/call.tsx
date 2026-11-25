import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, FastForward, PhoneOff, Phone, Volume2, BellOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CallPlanList } from "@/components/carecall/call-plan";
import { DevSchedulerButton } from "@/components/carecall/dev-scheduler";
import { useT } from "@/components/carecall/use-t";
import { Button } from "@/components/ui/button";
import {
  callPlan,
  initialCallState,
  nextCallAt,
  recordCall,
  ringingCall,
  shouldStartReminder,
  type CallOutcome,
  type CallState,
} from "@/lib/calls";
import { confirmRingingCall, endRingingCall } from "@/lib/scheduler";
import { zonedTime } from "@/lib/schedule";
import { speakCallScript, stopSpeaking } from "@/lib/speech";
import { APP_QUERY_KEY, findLog, todayKey, useAppState, type Reminder } from "@/lib/store";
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
      { title: "Reminder call — CareCall India" },
      { name: "description", content: "See exactly what a CareCall reminder call looks like, with retries at +7 and +14 minutes." },
      { property: "og:title", content: "Reminder call — CareCall India" },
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
  return record ? <LiveCall key={reminder.id} reminder={reminder} /> : <TestCall key={reminder.id} reminder={reminder} />;
}

/** Today's real reminder: calls are placed by the automatic scheduler; this screen follows it. */
function LiveCall({ reminder }: { reminder: Reminder }) {
  const app = useAppState(10_000);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { t, fmtTime } = useT();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => {
      clearInterval(id);
      stopSpeaking();
    };
  }, []);

  if (!app) return <div className="min-h-dvh bg-call" />;
  const today = todayKey(app);
  const log = findLog(app, reminder.id, today);
  const scheduledAt = log ? new Date(log.scheduledAt) : zonedTime(today, reminder.time, app.profile.timezone);
  const call: CallState = log ?? initialCallState();
  const plan = callPlan(call, scheduledAt);
  const next = nextCallAt(call, scheduledAt);
  const ringing = ringingCall(call);
  const missed = !log && now > scheduledAt && !shouldStartReminder(scheduledAt, now);

  const act = async (fn: () => Promise<unknown>) => {
    stopSpeaking();
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      console.error(e);
    } finally {
      await qc.invalidateQueries({ queryKey: APP_QUERY_KEY });
      setBusy(false);
    }
  };

  return (
    <CallFrame label={t("liveMode")}>
      {ringing && log ? (
        <RingingView
          reminder={reminder}
          callNumber={ringing.number}
          at={new Date(ringing.at)}
          busy={busy}
          onConfirm={() => act(() => confirmRingingCall(log.id))}
          onHangUp={() => act(() => endRingingCall(log.id, "answered"))}
          onNoAnswer={() => act(() => endRingingCall(log.id, "no_answer"))}
        />
      ) : (
        <>
          <Outcome call={call} />
          {(call.status === "in_progress" || call.status === "scheduled") && (
            <section aria-live="polite" className="mt-10 text-center">
              <h1 className="text-3xl font-bold">{call.status === "scheduled" ? reminder.title : t("waitingTitle")}</h1>
              {missed ? (
                <p className="mt-3 text-xl text-call-muted">{t("timePassed")}</p>
              ) : (
                next && (
                  <>
                    <p className="mt-3 text-2xl">
                      {t("nextCallAt")} <strong className="tabular-nums text-accent">{fmtTime(next)}</strong>
                    </p>
                    <p className="mt-3 text-lg text-call-muted">{t("autoCalls")}</p>
                  </>
                )
              )}
            </section>
          )}
          <div className="mt-8">
            <CallPlanList plan={plan} tone="dark" />
          </div>
          <div className="mt-auto grid gap-3 pt-8">
            {(call.status === "in_progress" || call.status === "scheduled") && <DevSchedulerButton tone="dark" />}
            <Button
              variant="accent"
              size="lg"
              onClick={() => navigate({ to: "/reminders/$id", params: { id: reminder.id } })}
            >
              {t("done")}
            </Button>
          </div>
        </>
      )}
    </CallFrame>
  );
}

/** Practice call: nothing is saved; "Skip ahead" stands in for waiting 7 minutes. */
function TestCall({ reminder }: { reminder: Reminder }) {
  const navigate = useNavigate();
  const { t } = useT();
  const scheduledAt = useMemo(() => {
    const d = new Date();
    d.setSeconds(0, 0);
    return d;
  }, []);
  const [call, setCall] = useState<CallState>(initialCallState());
  const [ringing, setRinging] = useState(true);
  const plan = callPlan(call, scheduledAt);
  const next = nextCallAt(call, scheduledAt);
  const callNumber = call.attempts.length + 1;

  useEffect(() => () => stopSpeaking(), []);

  const outcome = (o: CallOutcome) => {
    stopSpeaking();
    setCall((s) => recordCall(s, o, plan[s.attempts.length]?.at ?? new Date()));
    setRinging(false);
  };

  return (
    <CallFrame label={t("testMode")}>
      {ringing ? (
        <RingingView
          reminder={reminder}
          callNumber={callNumber}
          at={plan[callNumber - 1]?.at ?? scheduledAt}
          busy={false}
          onConfirm={() => outcome("pressed_1")}
          onHangUp={() => outcome("answered_no_press")}
          onNoAnswer={() => outcome("no_answer")}
        />
      ) : (
        <>
          <Outcome call={call} />
          {call.status === "in_progress" && <WaitingTitle next={next} />}
          <div className="mt-8">
            <CallPlanList plan={plan} tone="dark" />
          </div>
          <div className="mt-auto grid gap-3 pt-8">
            {next && (
              <Button variant="accent" size="lg" onClick={() => setRinging(true)}>
                <FastForward aria-hidden /> {t("simulateNext")}
              </Button>
            )}
            {!next && (
              <Button
                variant="callGhost"
                size="lg"
                onClick={() => {
                  setCall(initialCallState());
                  setRinging(true);
                }}
              >
                {t("tryAgain")}
              </Button>
            )}
            <Button variant={next ? "callGhost" : "accent"} size="lg" onClick={() => navigate({ to: "/home" })}>
              {t("done")}
            </Button>
          </div>
        </>
      )}
    </CallFrame>
  );
}

function CallFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-call text-call-foreground">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-5">
        <p className="rounded-full bg-call-foreground/10 px-4 py-2 text-center text-base text-call-muted">{label}</p>
        {children}
      </main>
    </div>
  );
}

function WaitingTitle({ next }: { next: Date | null }) {
  const { t, fmtTime } = useT();
  return (
    <section aria-live="polite" className="mt-10 text-center">
      <h1 className="text-3xl font-bold">{t("waitingTitle")}</h1>
      {next && (
        <p className="mt-3 text-2xl">
          {t("nextCallAt")} <strong className="tabular-nums text-accent">{fmtTime(next)}</strong>
        </p>
      )}
    </section>
  );
}

function RingingView(props: {
  reminder: Reminder;
  callNumber: number;
  at: Date;
  busy: boolean;
  onConfirm: () => void;
  onHangUp: () => void;
  onNoAnswer: () => void;
}) {
  const { reminder, callNumber, at, busy } = props;
  const { t, fmtTime } = useT();

  // Read the reminder aloud as soon as the call starts ringing.
  useEffect(() => {
    speakCallScript(reminder.message, reminder.language, reminder.voice);
  }, [reminder.message, reminder.language, reminder.voice]);

  return (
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
          {t("callOf", { n: callNumber })} · {fmtTime(at)}
        </p>
      </div>

      <div className="mt-5 rounded-3xl bg-call-foreground/10 p-4">
        <p className="text-lg font-bold text-accent">{reminder.title}</p>
        <p className="mt-1 text-xl leading-snug">“{reminder.message}”</p>
        <Button
          variant="callGhost"
          size="sm"
          className="mt-3"
          onClick={() => speakCallScript(reminder.message, reminder.language, reminder.voice)}
        >
          <Volume2 aria-hidden /> {t("replayVoice")}
        </Button>
      </div>

      <p className="mt-5 text-center text-lg font-bold">{t("pressToConfirm")}</p>
      <Button variant="confirm" size="xl" className="mt-3" disabled={busy} onClick={props.onConfirm}>
        {t("confirmBtn")}
      </Button>
      <p className="mt-3 text-center text-base text-call-muted">{t("answeringNote")}</p>

      <div className="mt-auto grid gap-3 pt-6">
        <Button variant="callGhost" size="lg" disabled={busy} onClick={props.onHangUp}>
          <PhoneOff aria-hidden /> {t("hangUp")}
        </Button>
        <Button variant="callGhost" size="lg" disabled={busy} onClick={props.onNoAnswer}>
          <BellOff aria-hidden /> {t("noAnswer")}
        </Button>
      </div>
    </section>
  );
}

function Outcome({ call }: { call: CallState }) {
  const { t } = useT();
  if (call.status === "completed")
    return (
      <Result
        icon={<CheckCircle2 className="size-16" aria-hidden />}
        iconCls="bg-success text-success-foreground"
        title={t("completedTitle")}
        body={t("completedBody")}
      />
    );
  if (call.status === "not_confirmed")
    return (
      <Result
        icon={<CircleAlert className="size-16" aria-hidden />}
        iconCls="bg-destructive text-destructive-foreground"
        title={t("notConfirmedTitle")}
        body={t("notConfirmedBody")}
      />
    );
  return null;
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
