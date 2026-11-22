import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Wrench } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { runSchedulerNow } from "@/lib/scheduler.functions";
import { APP_QUERY_KEY } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useT } from "./use-t";

/** Developer-only: runs the automatic scheduler now for your own reminders. Hidden in the published app. */
export function DevSchedulerButton({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const { t } = useT();
  const qc = useQueryClient();
  const run = useServerFn(runSchedulerNow);
  const [busy, setBusy] = useState(false);
  if (!import.meta.env.DEV) return null;

  const onClick = async () => {
    setBusy(true);
    try {
      const r = await run();
      toast.success(t("schedulerDone", { n: r.callsPlaced }));
    } catch (e) {
      console.error(e);
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
      await qc.invalidateQueries({ queryKey: APP_QUERY_KEY });
    }
  };

  return (
    <div
      className={cn(
        "rounded-2xl border-2 border-dashed p-3",
        tone === "dark" ? "border-call-foreground/30" : "border-border",
        className,
      )}
    >
      <p className={cn("mb-2 text-sm font-bold", tone === "dark" ? "text-call-muted" : "text-muted-foreground")}>{t("devOnly")}</p>
      <Button variant={tone === "dark" ? "callGhost" : "soft"} size="sm" className="w-full" disabled={busy} onClick={onClick}>
        <Wrench aria-hidden /> {t("runScheduler")}
      </Button>
    </div>
  );
}
