## Current state (one line)
Combat OS `main` at `7ae872c`: timer/audio work W42–W45 merged and checked on the developer's
phone; W46 ("Rest Timer" → "Timer") open as PR #118. `CombatOS-Onboarding` unpushed-commits
status not re-checked since 2026-09-29.

## Pending
- [ ] **Merge PR #118** (W46 rename + roadmap ticks).
- [ ] **Timer speed work (plan first, it touches DBProvider).** The single big context makes
      everything that uses `useDB` redraw on each stopwatch tick (10 ms) and each rounds tick
      (100 ms). Split the timer state into its own context and update the display about every
      250 ms. Same PR: stopping the stopwatch calls `releaseWakeLock` while only `!cdRunning` is
      checked, so a running rounds timer loses the wake lock.
- [ ] **W37** before the next client is onboarded.
- [ ] **Carried from 2026-09-29, not re-verified:**
      - `VITE_DEV_PASSWORD` refresh.
      - On-device sign-out check (`scope: 'local'`).
      - W32: `current_password` is snake_case only; test recovery with "require current
        password" ON.
      - Track B: push local `main`, `AUTOMATION_API_KEY` match, `/api/admin/*` rate limit,
        Cloudflare Access deferred.
      - Housekeeping: rotate the Supabase dev password, remove `Fight-Camp-kimi-trial`.
- [ ] Optional: rebalance or replace the interim bell (−14.8 dB RMS, now well under the main
      bell). Not approved.

## Known auth behaviour (measured 2026-09-29 — do not re-derive)
- A **password change revokes every other session** (8 → 1 in a controlled test). A developer
  cannot reset their own password without signing in again on their phone; test resets on a spare
  account.
- **Sign-out is device-local** (`scope: 'local'`); Supabase's default is `global`.
- The reset screen **never reveals whether an address has an account**, by design — so "no email
  arrived" and "no such account" are indistinguishable. Check Authentication → Users when stuck.
- Five accounts exist, all with passwords set and confirmed.
