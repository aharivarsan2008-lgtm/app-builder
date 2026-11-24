import { useQueryClient } from "@tanstack/react-query";
import { Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { runMySchedulerNow } from "@/lib/scheduler";
import { APP_QUERY_KEY } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useT } from "./use-t";

/** True in the editor preview and local development; false on the published site. */
function isPreviewHost(host: string): boolean {
  return host === "localhost" || host === "127.0.0.1" || host.startsWith("id-preview--") || host.endsWith("-dev.lovable.app");
}

/** Test tool: runs the database scheduler now for your own reminders only. Hidden in the published app. */
export function DevSchedulerButton({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const { t } = useT();
  const qc = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setVisible(import.meta.env.DEV || isPreviewHost(window.location.hostname));
  }, []);
  if (!visible) return null;

  const onClick = async () => {
    setBusy(true);
    try {
      const r = await runMySchedulerNow();
      if (r.callsPlaced === 0 && r.markedNotConfirmed === 0) toast.info(t("schedulerNothing"));
      else toast.success(t("schedulerDone", { n: r.callsPlaced, m: r.markedNotConfirmed }));
    } catch (e) {
      console.error("Run scheduler now failed", e);
      toast.error(t("schedulerFailed"));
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
