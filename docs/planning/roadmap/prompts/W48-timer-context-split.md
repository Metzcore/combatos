# W48 — Timer State Out of the Big DB Context · Tier: IMPL
_Written 2026-12-12. Plan approved by the developer the same day. Do this after W47 (one owner for
the screen wake lock) has merged: W48 moves that owner, it does not redesign it._

**Instructions for the User:** paste everything below the dashed line into a fresh session.
Diagnostic-first.

--------------------------------------------------------------------------------

You are working in the **Combat OS (Fight-Camp)** repo. Read repo-root `AGENTS.md` first and obey
its hard rules. Task: move timer state out of `DBProvider` so timer ticks stop redrawing the whole
app. Performance only: **nothing a user can see changes.** Nothing else.

## FACTS (verified 2026-12-12 — re-check each one before relying on it)
- `app/src/db/index.jsx`: `DBProvider` holds `swTime/swRunning/cdTime/cdRunning/alertState`, the
  stopwatch interval (`setSwTime` every **10 ms**), the rest countdown (250 ms tick, sets state
  only when the shown second changes), the bells, the wake-lock keeper, and calls
  `useRoundsTimer()` (`setTimeRemaining` every **100 ms**). The context `value` is an object
  literal, new on every render, so every tick redraws every `useDB()` user.
- 16 files call `useDB()`. Only **three** read timer fields: `AppShell.jsx` (passes
  `swRunning/swTime/cdRunning/cdTime/roundsTimer.status` to `isWorkoutActive` for the update
  banner), `BasicTimer.jsx` and `RoundsTimer.jsx`. Re-run the grep.
- `BasicTimer` shows the stopwatch as `mm:ss.cc` (hundredths). `RoundsTimer` shows `mm:ss` via
  `Math.floor`, and `timeToNextInterim` via `Math.ceil`. Nothing else reads `timeRemaining`.
- `BasicTimer.test.jsx` and `RoundsTimer.test.jsx` render with `react-dom/server` against
  `vi.mock('../db/index.jsx', () => ({ useDB: () => mockDB }))`. D14 (component-test
  infrastructure) is **OPEN**: do not add jsdom, Testing Library or other new test infrastructure.

## THE DECIDED SCOPE (developer rulings, 2026-12-12)
1. **`TimerProvider`**, rendered inside `DBProvider` around `{children}`, owns all timer state,
   intervals, bells, `alertState`, the rounds hook, saved rounds setups, Basic block order and the
   W47 wake-lock owner. It provides **two contexts**:
   - **Controls**: running flags, actions, `alertState`, rounds status/phase/round/config and
     actions, saved setups, block order, and a derived `anyTimerActive`. Changes only when
     something starts, stops or changes state. Memoise the value.
   - **Clock**: `swTime`, `cdTime`, rounds `timeRemaining` / `nextInterimTarget`.
2. **`useTimer()`**, exported from `db/index.jsx`, returns both with **the same field names as
   today** (`roundsTimer` keeps its shape). The timer fields **leave `useDB()`**. The three readers
   switch to `useTimer()` in the same PR. `AppShell` must read **Controls only** (add a
   `useTimerControls()` or equivalent) so it stops redrawing on ticks; keep `isWorkoutActive`'s
   signature and tests working.
3. **Update display state only when the shown value changes.** Rounds: keep the 100 ms tick so the
   bells stay on time, but set `timeRemaining` only when the displayed second changes, and always
   on phase changes. Countdown: already does this; keep it.
4. **Stopwatch hundredths stay.** The digits move into a small `StopwatchReadout` component, the
   only thing subscribed to the stopwatch clock, updating about every **50 ms**. The rest of
   `BasicTimer` reads Controls.

## DO NOT TOUCH
Service-worker registration, `registerType`, the W40 update flow, `vite.config.js`;
`wakeLockKeeper.js` internals; `restCountdown.js` maths; bell files and `bellAudio.js`; payloads
and schemas; the Guide (no visible change, so say so in the PR description).

## PHASE 1 — DIAGNOSTIC (report, then stop for approval)
Re-verify the facts above. Measure redraws before the change: the React Profiler on the PR's
Cloudflare preview, or a temporary `<Profiler>` count that you remove. Local dev sign-in may still
be broken (`VITE_DEV_PASSWORD`). Report which components redraw per second with the stopwatch
running, then with Custom Rounds running. List every file you will touch.

## PHASE 2 — IMPLEMENT
Pure helpers (the "shown second changed?" check, `anyTimerActive`) go in `utils/` with unit tests.
Update the two test mocks to provide `useTimer` (and any Controls hook). `npm test` and
`npm run build` green. Measure redraws again: `AppShell` and the non-timer `useDB()` users should
no longer redraw on ticks.

## DONE MEANS
One PR, W48 only. Before/after redraw numbers in the description. The developer checks on their
phone: the stopwatch reads smoothly, rounds bells land on time, the update banner still waits while
a timer runs, and the screen stays awake.
