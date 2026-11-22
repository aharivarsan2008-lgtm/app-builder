# Roadmap

- [x] Lovable Cloud database: profiles, reminders, occurrences, call attempts, medicines, stock history + per-user access rules
- [x] Sample reminders + medicine stock created for every new account
- [x] Sign-in with email (no email confirmation); phone SMS code screen ready
- [x] Move app data from browser storage to the database, keep design unchanged
- [x] Full signed-in flow tested: sign-up, language, call confirm / not confirmed, stock, refill, history, new reminder, sign-out
- [ ] Phone SMS sign-in needs an SMS provider connected in Auth settings (user)
- [ ] Automatic 3-call scheduler running every minute (server-side timing, no duplicate calls)
- [ ] Today's call screen follows the scheduler; developer-only "Run scheduler now" button
- [ ] Test the scheduler end-to-end (confirm, not confirmed, stock once, no 4th call)
