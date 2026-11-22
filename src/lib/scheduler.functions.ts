import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const occurrenceInput = (input: { occurrenceId: string }) => {
  if (!input || typeof input.occurrenceId !== "string" || !UUID.test(input.occurrenceId)) throw new Error("Invalid reminder");
  return { occurrenceId: input.occurrenceId };
};

/** Developer tool: run the scheduler now, only for the signed-in user's own reminders. */
export const runSchedulerNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { processDueReminders } = await import("./scheduler.server");
    return processDueReminders(context.supabase, new Date(), context.userId);
  });

/** Key 1 pressed on the call that is ringing now. */
export const confirmReminderCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(occurrenceInput)
  .handler(async ({ data, context }) => {
    const { confirmOccurrence } = await import("./scheduler.server");
    return { confirmed: await confirmOccurrence(context.supabase, data.occurrenceId, new Date()) };
  });

/** The ringing call ended without key 1 (simulation). The next call still comes from the scheduler. */
export const endReminderCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { occurrenceId: string; outcome: "answered" | "no_answer" }) => {
    const base = occurrenceInput(input);
    if (input.outcome !== "answered" && input.outcome !== "no_answer") throw new Error("Invalid outcome");
    return { ...base, outcome: input.outcome };
  })
  .handler(async ({ data, context }) => {
    const { endRingingCall } = await import("./scheduler.server");
    await endRingingCall(context.supabase, data.occurrenceId, data.outcome, new Date());
    return { ok: true };
  });
