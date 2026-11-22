import { Ban, Check, Clock, PhoneCall, PhoneMissed, Square } from "lucide-react";
import type { PlannedCall, PlannedCallState } from "@/lib/calls";
import { cn } from "@/lib/utils";
import { useT } from "./use-t";

const STYLE: Record<PlannedCallState, { icon: typeof Check; cls: string; key: "st_confirmed" | "st_unconfirmed" | "st_ringing" | "st_upcoming" | "st_cancelled" | "st_stopped" }> = {
  confirmed: { icon: Check, cls: "bg-success text-success-foreground", key: "st_confirmed" },
  unconfirmed: { icon: PhoneMissed, cls: "bg-destructive text-destructive-foreground", key: "st_unconfirmed" },
  ringing: { icon: PhoneCall, cls: "bg-accent text-accent-foreground", key: "st_ringing" },
  upcoming: { icon: Clock, cls: "bg-secondary text-secondary-foreground border-2 border-input", key: "st_upcoming" },
  cancelled: { icon: Ban, cls: "bg-muted text-muted-foreground border-2 border-border", key: "st_cancelled" },
  stopped: { icon: Square, cls: "bg-muted text-muted-foreground border-2 border-border", key: "st_stopped" },
};

export function CallPlanList({ plan, tone = "light" }: { plan: PlannedCall[]; tone?: "light" | "dark" }) {
  const { t, fmtTime } = useT();
  return (
    <ol className="space-y-3">
      {plan.map((c) => {
        const s = STYLE[c.state];
        const Icon = s.icon;
        return (
          <li
            key={c.number}
            className={cn(
              "flex items-center gap-4 rounded-2xl p-3",
              tone === "dark" ? "bg-call-foreground/10 text-call-foreground" : "bg-surface text-foreground",
            )}
          >
            <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full", s.cls)}>
              <Icon className="size-6" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold">
                {t("callN")} {c.number} · <span className="tabular-nums">{fmtTime(c.at)}</span>
                {c.number > 1 && (
                  <span className={cn("ml-1 text-base font-normal", tone === "dark" ? "text-call-muted" : "text-muted-foreground")}>
                    (+{(c.number - 1) * 7} {t("min")})
                  </span>
                )}
              </span>
              <span className={cn("block text-base", tone === "dark" ? "text-call-muted" : "text-muted-foreground", c.state === "cancelled" && "line-through")}>
                {t(s.key)}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
