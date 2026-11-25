<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (CareCall India)

- The live 3-call timing runs in the database (`public.cc_process_due_reminders`, run by pg_cron each minute plus a delayed pass for the final key-1 window); `src/lib/calls.ts` mirrors the same rule for screens and unit tests — change both together, so calls fire even when the app is closed or unpublished.
- `call_attempts`, `reminder_occurrences`, `stock_history`, and `medicines.current_stock` are read-only for `authenticated` at both GRANT and RLS level; server-side scheduler and future Exotel webhook write via `service_role` (`cc_*` functions), refills/manual corrections go through `apply_stock_change()`, and on-screen pre-Exotel test actions go through `src/lib/scheduler.ts` — prevents client tampering with call logs or stock.
- App data lives in Lovable Cloud and is read through one react-query query in `src/lib/store.ts` (`useAppState`); screens render after it loads — one shared, cacheable state.
- All UI text goes through `src/lib/i18n.ts` (`useT()`); every key must exist for en, hi and ta — the app is used in all three languages.
