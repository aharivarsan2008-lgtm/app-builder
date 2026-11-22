import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/carecall/app-shell";
import { Card, CategoryIcon, StatusBadge } from "@/components/carecall/bits";
import { useT } from "@/components/carecall/use-t";
import { MAX_CALLS } from "@/lib/calls";
import { useAppState, type CallLog } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Call history — CareCall India" },
      { name: "description", content: "Every reminder call, how many calls were made and whether 1 was pressed." },
      { property: "og:title", content: "Call history — CareCall India" },
      { property: "og:description", content: "Completed and not-confirmed reminder calls, day by day." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const state = useAppState();
  const { t, fmtDateKey, fmtTime } = useT();
  if (!state) return <AppShell title={t("callHistory")}>{null}</AppShell>;
  const logs = state.logs
    .filter((l) => l.attempts.length > 0)
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  const byDate = new Map<string, CallLog[]>();
  for (const l of logs) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l]);

  return (
    <AppShell title={t("callHistory")}>
      {logs.length === 0 && (
        <Card>
          <p className="text-lg text-muted-foreground">{t("noHistory")}</p>
        </Card>
      )}
      {[...byDate.entries()].map(([date, items]) => (
        <section key={date} className="mb-8">
          <h2 className="mb-3 text-xl font-bold text-primary">{fmtDateKey(date)}</h2>
          <ul className="space-y-3">
            {items.map((l) => {
              const r = state.reminders.find((x) => x.id === l.reminderId);
              if (!r) return null;
              return (
                <li key={l.id}>
                  <Link to="/reminders/$id" params={{ id: r.id }} className="block rounded-3xl border bg-card p-4 shadow-card">
                    <div className="flex items-center gap-4">
                      <CategoryIcon category={r.category} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xl font-bold">{r.title}</p>
                        <p className="text-base text-muted-foreground tabular-nums">
                          {fmtTime(new Date(l.scheduledAt))} · {l.attempts.length}/{MAX_CALLS} {t("attempts")}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <StatusBadge status={l.status} />
                      <span className="flex gap-1.5" aria-hidden>
                        {Array.from({ length: MAX_CALLS }, (_, i) => {
                          const a = l.attempts[i];
                          return (
                            <span
                              key={i}
                              className={cn(
                                "size-4 rounded-full border-2",
                                !a && "border-border bg-transparent",
                                a?.outcome === "pressed_1" && "border-success bg-success",
                                a?.outcome === "ringing" && l.status === "in_progress" && "border-accent bg-accent",
                                a && a.outcome !== "pressed_1" && !(a.outcome === "ringing" && l.status === "in_progress") && "border-destructive bg-destructive",
                              )}
                            />
                          );
                        })}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </AppShell>
  );
}
