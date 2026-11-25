# Roadmap

- [x] Lovable Cloud database: profiles, reminders, occurrences, call attempts, medicines, stock history + per-user access rules
- [x] Sample reminders + medicine stock created for every new account
- [x] Sign-in with email (no email confirmation); phone SMS code screen ready
- [x] Move app data from browser storage to the database, keep design unchanged
- [x] Full signed-in flow tested: sign-up, language, call confirm / not confirmed, stock, refill, history, new reminder, sign-out
- [ ] Phone SMS sign-in needs an SMS provider connected in Auth settings (user)
- [x] Automatic 3-call scheduler inside the database (every minute + 20 s final window), runs without the app open or published
- [x] Today's call screen follows the scheduler; preview-only "Run scheduler now" button with clear messages
- [x] Tested: confirm on call 1, confirm on call 2, Not Confirmed after 3, stock once, no duplicates
- [x] Secured call records and stock permissions (users can only read own call attempts, occurrences, stock history; no direct writes to call records or stock counts)
- [ ] Real phone calls (Exotel) — not started, on hold by request
