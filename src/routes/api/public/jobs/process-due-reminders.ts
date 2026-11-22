import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Called every minute by the managed schedule. Places due reminder calls (simulated for now).
export const Route = createFileRoute("/api/public/jobs/process-due-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { processDueReminders } = await import("@/lib/scheduler.server");
        try {
          const summary = await processDueReminders(supabaseAdmin, new Date());
          return Response.json({ ok: true, ...summary });
        } catch (e) {
          console.error("process-due-reminders failed", e);
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});
