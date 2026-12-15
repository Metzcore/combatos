## Current state (one line)
Combat OS `main` at `fa699a4`: W46, W47, W48 and W37 merged (#118, #120–#122); no PRs open.
Production deploy not checked on the dashboard. `CombatOS-Onboarding` unpushed-commits status not
re-checked since 2026-09-29.

## Pending
- [ ] **Phone checks after merge:** W47 (run Custom Rounds and the Stopwatch, stop one, the screen
      stays awake), W48 (timers look and feel unchanged), W37 (the account with no programme shows
      "No program yet" on Today and Plan; use a separate device or browser profile, per D15).
- [ ] **Unused account:** delete it (developer action), after the W37 check if it's used for that.
- [ ] **Carried from 2026-09-29, not re-verified:**
      - `VITE_DEV_PASSWORD` refresh.
      - On-device sign-out check (`scope: 'local'`).
      - W32: `current_password` is snake_case only; test recovery with "require current
        password" ON.
      - Track B: push local `main`, `AUTOMATION_API_KEY` match, `/api/admin/*` rate limit,
        Cloudflare Access deferred.
      - Housekeeping: rotate the Supabase dev password, remove `Fight-Camp-kimi-trial`.
- [ ] Optional: rebalance or replace the interim bell (−14.8 dB RMS). Not approved.

## Known auth behaviour (measured 2026-09-29 — do not re-derive)
- A **password change revokes every other session** (8 → 1 in a controlled test). A developer
  cannot reset their own password without signing in again on their phone; test resets on a spare
  account.
- **Sign-out is device-local** (`scope: 'local'`); Supabase's default is `global`.
- The reset screen **never reveals whether an address has an account**, by design — so "no email
  arrived" and "no such account" are indistinguishable. Check Authentication → Users when stuck.
- Five accounts exist, all with passwords set and confirmed.
