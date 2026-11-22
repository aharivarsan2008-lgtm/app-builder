import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ChevronRight, PhoneCall, Plus, TriangleAlert } from "lucide-react";
import { AppShell } from "@/components/carecall/app-shell";
import { Card, CategoryIcon, SectionTitle, StatusBadge } from "@/components/carecall/bits";
import { useT } from "@/components/carecall/use-t";
import { Button } from "@/components/ui/button";
import { isLowStock } from "@/lib/stock";
import { todaysReminders, useAppState } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Today — CareCall India" },
      { name: "description", content: "Today's medicine, insulin, task and appointment reminder calls." },
      { property: "og:title", content: "Today — CareCall India" },
      { property: "og:description", content: "See today's reminder calls and what's been confirmed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const state = useAppState(30_000);
  const { t, fmtHm, fmtDate } = useT();
  const navigate = useNavigate();
  const needsLanguage = state ? !state.profile.onboarded : false;
  useEffect(() => {
    if (needsLanguage) navigate({ to: "/language", replace: true });
  }, [needsLanguage, navigate]);
  if (!state) return <AppShell>{null}</AppShell>;
  const items = todaysReminders(state);
  const low = state.medicines.filter(isLowStock);
  const done = items.filter((i) => i.log?.status === "completed").length;

  return (
    <AppShell>
      <div className="pt-4">
        <p className="text-lg font-bold text-primary">{fmtDate(new Date())}</p>
        <h1 className="mt-1 text-4xl font-bold">
          {t("goodMorning")}
          {state.profile.name ? `, ${state.profile.name}` : ""}
        </h1>
        {items.length > 0 && (
          <p className="mt-2 text-xl text-muted-foreground">
            {done} / {items.length} {t("status_completed").toLowerCase()}
          </p>
        )}
      </div>

      {low.length > 0 && (
        <Link
          to="/medicine"
          className="mt-6 flex items-center gap-4 rounded-3xl border-2 border-warning bg-warning-soft p-4 text-foreground"
        >
          <TriangleAlert className="size-8 shrink-0 text-warning" aria-hidden />
          <span className="flex-1">
            <span className="block text-lg font-bold">{t("lowStock")}</span>
            <span className="block text-base">{low.map((m) => m.name).join(", ")}</span>
          </span>
          <ChevronRight className="size-7" aria-hidden />
        </Link>
      )}

      <SectionTitle>{t("todaysReminders")}</SectionTitle>
      {items.length === 0 ? (
        <Card>
          <p className="text-lg text-muted-foreground">{t("noneToday")}</p>
        </Card>
      ) : (
        <ul className="space-y-4">
          {items.map(({ reminder: r, log }) => (
            <li key={r.id}>
              <Link
                to="/reminders/$id"
                params={{ id: r.id }}
                className="flex items-center gap-4 rounded-3xl border bg-card p-4 shadow-card transition-colors hover:border-primary"
              >
                <CategoryIcon category={r.category} />
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl font-bold tabular-nums">{fmtHm(r.time)}</span>
                  <span className="block truncate text-lg">{r.title}</span>
                  <span className="mt-2 block">
                    <StatusBadge status={log?.status ?? "scheduled"} />
                  </span>
                </span>
                <ChevronRight className="size-7 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>{t("howItWorks")}</SectionTitle>
      <Card className="bg-primary-soft">
        <ol className="space-y-3 text-lg">
          {(["rule1", "rule2", "rule3", "rule4"] as const).map((k, i) => (
            <li key={k} className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                {i + 1}
              </span>
              <span className="pt-0.5">{t(k)}</span>
            </li>
          ))}
        </ol>
        <Button asChild variant="default" className="mt-5 w-full">
          <Link to="/call" search={{}}>
            <PhoneCall aria-hidden /> {t("testCall")}
          </Link>
        </Button>
      </Card>

      <Link
        to="/reminders/new"
        className="fixed bottom-26 right-[max(1.25rem,calc(50vw-14rem+1.25rem))] z-40 inline-flex min-h-16 items-center gap-2 rounded-2xl bg-accent px-6 text-lg font-bold text-accent-foreground shadow-fab"
      >
        <Plus className="size-7" aria-hidden />
        {t("addReminder")}
      </Link>
    </AppShell>
  );
}
