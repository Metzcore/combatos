# Decision Log

---

## 2026-12-15 · Timer context split, one wake-lock owner, and no-programme accounts (W46–W48, W37)

**Context:** The timer speed work planned on 2026-12-12, then W37 ahead of the next client.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | **One owner for the screen wake lock:** a single effect holds it exactly while `timerWantsWakeLock()` says any timer runs | Each timer released the lock on stop while checking only some of the others |
| 2 | **Timer state lives in `TimerProvider`, not `DBProvider`;** read through `useTimerControls` / `useTimerClock` / `useTimer`, never `useDB()` | `DBProvider`'s value changed on every tick, so every `useDB` user redrew. Measured 800 redraws/s → 0 |
| 3 | **The legacy HUD is never an idle fallback.** It mounts only to resume a live legacy draft. No programme assigned → "No program yet" on Today and Plan | It ran the developer's own original programme for any new account (Track B's test account, 2026-08-10) |
| 4 | **Programmes assigned but unknown to this build → "update required" on Today**, the same as Library | It also fell through to the HUD before |

**Verified:** `main` at `fa699a4`; 1,439 tests and the build pass; CI green on #122. Read-only
production check: 5 accounts, 1 with no programme and 0 sessions, so nobody was affected by W37.

**Not done / deferred:** phone checks of W47, W48 and W37; the production deploy was not checked
on the dashboard. No browser check of the W37 panel (local sign-in broken, and the developer's
account has a programme).

**Next:** the phone checks, then `VITE_DEV_PASSWORD` and W32.

---

## 2026-12-12 · Timer/audio polish: colour means run state; bell assets are versioned

**Context:** The developer reported other apps' music turning down whenever Combat OS opened. That
led to six timer/audio PRs (#112–#117) plus W46 (#118, open).

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | **On Timer › Basic, colour shows run state, never purpose.** Grey = ready, solid red = running, amber = paused, for both cards. Custom Rounds keeps its work/rest/prep phase colours | Developer ruling: the "rest" timer often times boxing rounds, so purpose colours (green = rest) would mislead. Reverses W15.1's deliberately subtle running state. State text stays as the cue for colour-blind users |
| 2 | **"Rest Timer" is renamed "Timer"** (label and aria-label). Internal ids (`rest`, `cdTime`, `restCountdown`) stay | Same reasoning as #1. Renaming the internals would be churn with no change for users |
| 3 | **A changed audio asset gets a new URL (`?v=N`), and the app prunes old copies itself** (`pruneBellCache`) | The `bell-audio` route is cache-first, so the same URL never refreshes on installed phones. Workbox `ExpirationPlugin` was measured: it does **not** evict entries cached before it existed |
| 4 | **Bells are cached by a runtime route with `rangeRequests`, never precached**, and warmed with one full fetch | Safari's `<audio>` needs 206 range responses, which the precache can't serve. Range responses from the network are never cached, hence the warm fetch |
| 5 | **The first-tap audio unlock plays muted**, so it opens no audio session | A paused, part-played element held Android/iOS audio focus and turned down other apps' music until the next bell finished |
| 6 | **Accepted platform limits for a web app:** no sound while the app is in the background (a missed bell rings on return), and no Android status-bar timer chip | Both need a native app. Timers are clock-based (`endAt`), so the time shown is always right on return |

**Verified:** `main` at `7ae872c`. 1,422 tests and the build pass. The service-worker upgrade path
and pruning were checked in the production preview. The running colour was checked by rendering the
real `BasicTimer` in all three states at 375 px. The developer confirmed W44/W45 on a phone after
merging.

**Not done / deferred:** the timer speed refactor and the wake-lock bug (planned next), and
interim-bell rebalancing. The Cloudflare deploy was confirmed only through the developer's phone,
not the dashboard. PR creation through the GitHub connector needs one Submit click from the
developer per PR.

**Next:** merge #118, then plan the timer speed work, unless a client onboarding brings W37 forward.

---

## 2026-09-29 · Password auth verified on a real account; two defects the tests could not catch

**Context:** W31/W33 had merged but nothing had been proven end to end. The developer ran the first
real reset, which worked as far as the email and then failed — surfacing a defect CI had no way to
catch, plus a second, older one found while measuring multi-device behaviour.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | **A Supabase auth event fired during client initialisation can never be the only signal.** Read the intent from the URL at module scope instead | GoTrue initialises inside its own constructor, at import time, and emits `PASSWORD_RECOVERY` from a `setTimeout(…, 0)` — both before React mounts. The subscriber does not exist yet, so the event is missed on the first load, which for a recovery link is the only load there is |
| 2 | **The offline cartridge fallback is suppressed on a recovery-link load** | Otherwise a dead link (expired, reused, rejected) hands the device a cached `user`, renders the app, and disguises failure as success for the one person who definitely has no working password |
| 3 | **`signOut()` must always pass `scope: 'local'`** | Supabase's default is `global`, which terminated sessions on every device while ProfileScreen said "Sign out on this device?" — and the SIGNED_OUT handler then discards the workout draft and clears cartridge access on that other device |
| 4 | **A password change revokes every other session, and that is accepted, not worked around** | Measured: a reset took one account from 8 live sessions to 1. It is the correct outcome for a credential change. The operational consequence is written into `OPERATIONS.md`: test resets on a spare account, never a daily driver |
| 5 | **D14 gains concrete evidence.** The recovery race was caught by a human on a real device and could not have been caught by this suite | 1213 tests passed with the bug present, because nothing renders a component and nothing exercises a page load. That is D14 biting for the fourth time. Still not ruled — recorded as evidence, not silently defaulted |

**Verified against live state, not inferred:** `main` at `856ed1a`; 63 test files / 1213 tests pass;
PRs #94–#99 merged with no unmerged branches; custom SMTP delivered a real reset email through Zoho;
five accounts exist, all with passwords set and confirmed; the first client is provisioned with
exactly one cartridge, available and active.

**Not done / deferred:** the Cloudflare production deployment of #98/#99 was **not verified this
session** — merged is not deployed. On-device sign-out confirmation, `VITE_DEV_PASSWORD` refresh,
and W32 all outstanding. One unused account (no workouts, no weights, no cartridges, an onboarding
case abandoned at `intake_pending` with zero responses) is to be deleted by the developer.

**Next:** scope the developer's new improvement requests.

---

## 2026-09-23 (later) · Self-service password recovery; email becomes recovery-only

**Context:** W31 shipped password sign-in but left the sign-in screen saying "contact your coach"
for a forgotten password. That is untenable in practice — a client at the gym needs in while the
developer is away from a computer, and the Supabase dashboard cannot set a password on an existing
user. Three routes were compared; the cheapest one was the item the original brief had excluded.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | **Custom SMTP, not an admin reset button.** Supabase's built-in sender is replaced by the existing Zoho mailbox on `metzcore.com` | It is dashboard-only work with no DNS change (SPF already authorises `zohomail.eu`, Zoho signs DKIM, DMARC is `p=none`), it needs no cross-repo boundary amendment, and it is the only option that removes the developer from the loop rather than making them faster in it |
| 2 | **D16 is narrowed, not reversed.** A password-reset link goes on the sign-in screen; magic link still does not | A reset link is used once and ends at a screen that forces a durable credential. A magic link makes email a permanent dependency of *every* sign-in — the exact failure this work exists to escape. Password stays primary; email is recovery only |
| 3 | The reset request **ignores its own result** and always shows the same "if that address has an account…" copy | Supabase returns success whether or not the user exists, specifically to prevent enumeration. Surfacing a failure would hand back the signal that design protects. Same property W31 established for sign-in errors |
| 4 | `PASSWORD_RECOVERY` is intercepted in `AuthProvider` and gates `AuthGate` ahead of the app | A Supabase recovery link yields a **real session**. The existing handler set the session for every event, so a recovery link would have signed the user straight into the HUD without ever asking for a password — i.e. it would have behaved as the magic link that #2 just declined to ship |
| 5 | No `current_password` on the recovery save | The emailed link is the proof of identity. The user is there precisely because they do not know the old password |
| 6 | Minimum 8, **no character-class rules**, never trimmed | NIST SP 800-63B sets the floor at 8 and advises against composition rules, which yield `Password1!` rather than entropy. Trimming would store something other than what the user typed, and they would then fail to sign in with the password they chose |

**Verified, not inferred:** `PASSWORD_RECOVERY` is a real `AuthChangeEvent` in the installed
`@supabase/auth-js` 2.110.7 and is emitted from the redirect path (`GoTrueClient.js:1604, 2021`).
`metzcore.com` resolves to Cloudflare nameservers (`jule`/`charles.ns.cloudflare.com`) with Zoho EU
on MX, SPF `v=spf1 include:zohomail.eu include:dc-…._spfm.metzcore.com ~all`, and DMARC `p=none`.
62 test files / 1207 tests pass; production build succeeds; the recovery screen's validation states
were exercised in a 375px browser.

**Two traps recorded for W32, which must verify rather than assume:** the installed library accepts
**`current_password` (snake_case) only** — Supabase's own docs show a camelCase `currentPassword`
in one guide, which does not exist in 2.110.7 and would be silently dropped, leaving the check
unenforced. And it is **not documented** whether a recovery session is exempt from the
"Require current password when changing password" project setting; the library's type comment
implies it is, but W32 must test a full recovery with that setting ON before leaving it on — if
recovery is not exempt, enabling it destroys the only self-service recovery path.

**Not done / deferred:** custom SMTP itself is a developer dashboard step and is **a hard
prerequisite of merging W33**, not a follow-up — shipping "Forgotten your password?" on the
built-in sender routes users back into the original failure, and the screen deliberately cannot
tell them the email never went out. W32 (change password while signed in) is unstarted.

**Next:** W32 — self-service change password in More › Profile.

---

## 2026-09-23 · Password sign-in replaces magic link as the production path

**Context:** The app shipped magic-link-only. Supabase's built-in email sender is rate-limited and
sends from a spam-prone shared domain; a real client entered his email twice and never received a
link. `signInWithPassword` has existed in `AuthProvider` since the 2026-07-22 dev auth-bypass work
but was gated behind `import.meta.env.DEV`, so `vite build` stripped it from production. This
session designed promoting it to the production path and ruled the questions that come with it.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Email + password becomes the only sign-in path visible in production. `signInWithMagicLink` / `signInWithOtp` stay in the code, unused by the UI | Surfacing a known-unreliable option reproduces the exact failure this work exists to fix. It can return once W33's SMTP lands |
| 2 | **D16 ruled: no magic-link escape hatch in the sign-in UI.** Instead a hard prerequisite — every existing account is issued a password *before* deploy | The alternative (a de-emphasised "email me a link" fallback) still depends on the broken channel. Issuing passwords ahead of deploy removes the lockout risk without offering a button that fails |
| 3 | No forced password change on first login | An enterprise-IT pattern, not a consumer one. NIST SP 800-63B also recommends against arbitrary rotation |
| 4 | **Minimum length 8, no required character classes** | NIST SP 800-63B sets the floor at 8 and explicitly advises against composition rules, which push users toward predictable patterns like `Password1!` |
| 5 | **Leaked-password protection is ruled out permanently, not deferred** | It is Pro-plan-only and the developer has ruled out upgrading. This supersedes the 2026-07-31 (late) entry's "relevant once pilot users choose passwords": it is not a pending task |
| 6 | No CAPTCHA and no client-side attempt counter | `/auth/v1/token` allows 1800 req/hr per IP, so a client-side counter is UX, not security, and a real attacker calls the API directly. At a handful of invite-only users the return does not justify the machinery. Revisit at ~20 users, or if the app ever takes payments |
| 7 | No auto-generated passwords | The developer sets the first password by hand, and sets a user-chosen one on request. This makes W32 load-bearing: the developer necessarily knows the password, so the user must be able to change it to something private |
| 8 | The dev bypass (the `import.meta.env.DEV` block in `SignIn.jsx`) **stays** | It is how coding agents drive the app in a browser without an email round-trip. `vite build` strips it, so it carries no production risk |
| 9 | **W33 (custom SMTP) is approved and in scope**, reversing the original brief's exclusion | The developer surfaced a new requirement: resetting a client's password while away from a computer. SMTP solves it for roughly thirty minutes of dashboard work and removes the developer from the loop entirely |
| 10 | **A password-reset button in Track B's coach dashboard is rejected** | It needs `/auth/v1/admin`, which Track B's `scripts/isolation-test.mjs` fails the build on, and which Track B's 2026-08-05 entry already considered and rejected. Lifting it means amending `SHARED-SUPABASE-BOUNDARY.md` in both repos, and `/api/admin/*` currently has no rate limit and no edge auth |
| 11 | A Telegram/n8n reset bot is rejected | It inherits the same Admin API ban, and Track B's automation credential is deliberately read-only. A bot that can set passwords is account-takeover by chat message, against an identity pool shared with every client's training history |

**Doc corrections made this session (stale-doc bugs, per AI-WORKFLOW §1):**
`docs/fix-duplicate-w14-entry` is **already merged** — STATUS.md and handoff.md both still listed it
as pending. `main` moved from `a2b81fc` to `1604607`. Track B's Cloudflare Access was **deferred** on
2026-08-06 because Cloudflare Zero Trust requires a payment method on file, not merely left undone,
and its WAF rate-limit rule on `/api/onboard/verify` is live — Track A's continuity files described
both as still open. D9's heading in `OPEN-DECISIONS.md` and its line in `ICEBOX.md` still read
"open, unruled" while its own body and the status index say RULED 2026-07-31.

**Verified against live state, not inferred:** `origin/main` = `1604607`, with no unmerged remote
branches in Track A; Track B's local `main` (`09eb2e9`) is 5 commits ahead of its `origin/main`
(`b7bd58d`); `metzcore.com` resolves to Cloudflare nameservers with Zoho EU on MX and an existing
SPF record; Supabase advisors report the five expected findings plus
`auth_leaked_password_protection`; `@supabase/auth-js` 2.110.7 already accepts `current_password`,
so W32 needs no dependency change.

**Not done / deferred:** no app code changed yet — W31–W33 are planned, not built. This file's entry
order has drifted (a cluster of 2026-07-31 entries sits at the bottom from a past merge); this entry
follows the dominant newest-first convention at the top rather than reordering the file.

**Next:** W31 — production password sign-in, branched from `1604607`.

---

## 2026-07-31 (late) · Pilot-readiness: live schema applied, account scoping ruled

**Context:** W29/W30 shipped across nine PRs. Before handing the app to a first external pilot
user, the three non-credential items on the pre-pilot list were closed. The Supabase developer
password rotation remains outstanding and is the developer's to do.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | `body_metrics` + `coach_athletes` **applied to production** (`pckokypnxrimayjmjgcl`) and verified against the live database, not inferred from the migration file | Weight stays local-only until the schema exists; the migration is purely additive (two new tables, two functions, no ALTER/DROP), so applying it ahead of the app PRs carries no risk to existing data |
| 2 | **D15 ruled: one account per device**, stated as a product constraint rather than fixed in code | Most Dexie tables carry no owner column. Claiming multi-account isolation the local schema does not provide is worse than stating the limit; `workoutDrafts` and `bodyWeight` keep the owner keys they already have |
| 3 | The two new Supabase security advisories are **expected and must not be "fixed"** | `coach_athletes` having RLS with no policies IS the lockdown (unreachable by any client); and `is_coach_of`'s EXECUTE grant to `authenticated` is REQUIRED — the coach-read policy evaluates it in the caller's context, so revoking it breaks every coach read |

**Verified against the live database (not the files):** all five pre-existing migrations applied;
RLS enabled on `profiles`/`user_cartridges`/`body_metrics`/`coach_athletes`; `authenticated` holds
column-limited `UPDATE (assigned_cartridge)` on `profiles` — **no path to `role`**, closing out the
privilege-escalation question raised and then refuted earlier in the day — and column-limited
`UPDATE (kg, client_id)` on `body_metrics`; `coach_athletes` has zero grants for
`authenticated`/`anon`.

**Why `is_coach_of` is safe to expose:** it answers *"am I a coach of this athlete?"* for the
caller only, reveals nothing about third-party relationships, and returns `false` identically for
"not your athlete" and "no such user" — so it is not a user-enumeration oracle.

**Also this session:** a real regression was found by the visual-pass worker and fixed —
`BackupScreen` used `db` after it was dropped from the import during the redaction PR, so "Remove
Last Logged Day" threw a ReferenceError. 1145 tests passed with that bug present, because nothing
renders a component. **That is D14 biting for the third time**, and a lint rule would have caught
it instantly — this repo still has no ESLint config at all.

**Not done / deferred:** Supabase developer-password rotation · enabling Auth leaked-password
protection (a project setting, relevant once pilot users choose passwords) · D14 · ESLint · the
`Overview.jsx` UTC-vs-local "today" bug · the §1–§5 behavioural RLS checks in
`README-body-metrics-verification.md`, which need two real accounts.

**Next:** merge the three open PRs, then the onboarding simulation — a burner email on a
**separate device or browser profile** (per D15), gym-photo cartridge authoring in its own
worktree, then back here to integrate the cartridge and provision the user.

---

## 2026-07-31 (later) · Log hub rebuilt; scope, evidence and colour rulings

**Context:** The Log tab's Stats view still surfaced hip score, Day 1–7 coverage and Phase N —
legacy-only fields cartridge sessions never populate, so they could only ever read empty. The
never-run W26 research brief (2026-07-19) was superseded by a fresh plan written against current
reality, then implemented across four merged PRs (#65–#68).

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Checklist/Notes data never feeds the Log hub, in either direction | Checklist is a general-purpose tool each user bends to their own ends; folding it into a fitness-adherence view assumes everyone uses it as the developer does. Also removes D13 and the two-day-axis reconciliation from this surface entirely |
| 2 | D9 (off-programme logging) is solved by the existing custom-day mechanism; no new machinery | D10 already made cartridge days a flexible pool loggable on any date, with a category picker on custom days. The one true remaining gap — activity matching no day template at all — is narrow and needs a logging-path change, so it is deferred, not built |
| 3 | No personal weekly target | The evidence for self-monitoring is strong; for vague distal goals it is weak. The heatmap already delivers the behavioural function through visual continuity, without creating a number to fail against |
| 4 | Inside the calendar, colour means what was trained; neutral white means a UI marker about the cell (today, selected, multi-session), told apart by shape | `--accent` on today's ring read as the same amber as `--warn` on the "Other" category, so users inferred a training type from a UI state. Bucket colours could not move — they mirror the History tab's badges |
| 5 | The math layer stays with the architect; the frontend builder consumes it and never patches it | Aggregation bugs render as plausible numbers and survive visual review. The boundary held twice — a per-cell breakdown field was added by the architect on request rather than recomputed in the component |
| 6 | Small, well-scoped fixes go to a dispatched agent, not to Kimi | Developer ruling: Kimi is reserved for large frontend work and tasks needing a stateless model. Applied this session for the colour-vocabulary fix |

**Also fixed:** a live timezone bug in the History list — `new Date('YYYY-MM-DD').toLocaleDateString()`
parses as UTC midnight then renders local, showing every row a day early for any user west of UTC
(invisible at UTC+1, wrong for a US client). Now uses the same string-based formatting as
`weeklyStats.js`. The hub title dropped "Fight Log" for "Log" — not every cartridge trains a fighter.

**Not done / deferred:** W26 is not yet checked off in `ROADMAP.md` and its entry still describes the
superseded research scope; D9's ruling is not yet in `OPEN-DECISIONS.md`; `docs/fix-duplicate-w14-entry`
is pushed but unmerged, so `ROADMAP.md` still lists W14 twice. No Cloudflare production deployment was
observed. Off-programme logging (the narrow D9 remainder) and the Log hub integration test are unbuilt.

**Next:** merge the W14 fix, truth-up W26/D9, then add the integration test and manual QA checklist.

---

## 2026-07-31 · Roadmap truth-up + W12/A12 ruled out

**Context:** Sunshine verification against the repo (not the continuity files) found two roadmap
checkboxes had gone stale since the last close, and the developer ruled out two open candidates
during the same session while picking the next item to work.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | W27 (phase logging integrity) corrected from `[ ]`/"PR open" to `[x]` | `a327d68` (PR #37) is a confirmed ancestor of current `main` — it already shipped; the roadmap just wasn't updated after merge |
| 2 | W14 (phase lock/unlock signaling) corrected from `[ ]` to `[x]` | W27's implementation absorbed W14's entire scope verbatim (confirmed via an explicit "W14" comment left in `HUD.jsx`); no separate work exists to do |
| 3 | W12 (reusable exercise picker) **ruled out** | Free-text notes are sufficient for weights days and avoid new Dexie schema cost; for fight days the right approach is cartridge-dependent, a consideration not previously raised — worth revisiting once a second fight-day cartridge exists to compare against, not before |
| 4 | A12 (Academy / Exercise Guides IA) **ruled out** | A11's Plan-tab demo buttons + direct-open URL system already solve the underlying "find the reference for this exercise" problem; a dedicated guides surface would be redundant |

**Not done / deferred:** The W12 fight-day/cartridge-dependent question is not a ruling, only a flag
— no `OPEN-DECISIONS.md` entry was added since there's nothing to decide until a second fight-day
cartridge exists to compare against.

**Next:** Logs/Stats tab review — the developer has flagged that `WeeklyStats.jsx` (the Log tab's
Stats view, W9) shows deprecated fields referring to a pre-cartridge-rebuild Train tab structure
that no longer exists. Diagnostic first, in a fresh session.

---

## 2026-07-24 · Cross-provider AI workflow codified + doc-state truth-up

**Context:** A cross-provider review (GPT-5.6 Sol High auditing a Claude A6.5 diagnostic)
surfaced both real gaps in the diagnostic and a spread of stale documentation. Rather than
carry the workflow only as habit, it was written down, and the stale authoritative docs were
corrected. Documentation-only; no app code, schema, or tests changed.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | The cross-provider workflow is codified in `docs/engineering/AI-WORKFLOW.md`; `AGENTS.md` stays the hard-rule authority and links to it | The repo is built by multiple AI providers across cold sessions — the collaboration rules needed a durable home, not just precedent in past decision-log entries |
| 2 | Authority is split into two axes: **normative** (AGENTS.md hard rules → approved task → ruled decisions/plans) and **factual** (observed code/git/db/CI → reference docs → continuity files → chat). The axes don't cross: code describing current behaviour never overrides an AGENTS.md safety rule | Conflating "what is true" with "what is allowed" is how a code fact gets mistaken for a permission; separating them keeps safety rules supreme while still trusting the repo over stale docs |
| 3 | Evidence discipline is a rule: no PR/CI/build/merge/deploy claim without observing it this session, and the five status verbs are not interchangeable (deploy = successful production deployment) | The audit found stale status claims; "implemented" quietly becoming "deployed" is how false handoffs start |
| 4 | AGENTS.md rule 3 reworded: the shipped universal Apex *cartridge* is permitted; only Apex-specific *UI/features* are forbidden | The blanket prohibition contradicted the intentionally shipped `apex-protocol-phase1.json`; a wrong hard rule can freeze a future agent mid-task |
| 5 | Sunshine verifies repo state from local evidence before orienting (remote refresh only when needed and authorized) and may continue when the task is already clear; Goodnight records evidence, uses precise verbs, and emits a self-contained task packet with an honest base (branch+SHA+PR when not yet merged) | Closes the gaps the audit hit — "clean tree" asserted with `.claude/` untracked, "merged" claimed from a continuity file, and a redundant confirmation turn when the task was unambiguous |

**Also corrected (this PR):** stale `docs/planning/CHECKLIST.md` paths → `archive/CHECKLIST.md`;
"all decisions ruled" → D9 open; Supabase "future migration" → live, in the live authoritative
docs (AGENTS.md, CLAUDE.md, the two skills). Historical records (W06 report, prior decision-log
entries, priming prompts) were deliberately left unchanged.

**Not done / deferred:** PR2 (ROADMAP / OPEN-DECISIONS status index / README / ARCHITECTURE
reconciliation) is the separate factual-cleanup PR. On A6.5: **neither existing diagnostic is
approved** — the Claude diagnostic and Sol High's review still need reconciling into one plan,
which happens after PR2, then goes to the developer for approval before any code.

**Next:** land PR1, then PR2, then reconcile the A6.5 diagnostic into an approved plan.

---

## 2026-07-23 · A9/A10 published and Train IA completed

**Context:** A9’s assigned-only Library and A10’s Today / Plan / Library information architecture
were verified, phone-approved and merged through PRs #51 and #52.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Train’s stable three-tab contract is Today / Plan / Library inside the existing five-button main navigation | Separates workout execution, active-programme understanding and programme choice without navigation growth |
| 2 | The A9 Library hierarchy is the quality baseline shared by Plan; Library itself stays unchanged after approval | One calm, consistent presentation contract avoids Plan and Library drifting into parallel renderers |
| 3 | User-facing day summaries say “training sections”; “block” remains internal cartridge/coaching terminology | The internal term is technically correct but ambiguous to users because blocks also describe multi-week programme structure |
| 4 | Exercise demonstrations and a future Academy/Exercise Guides surface are separate diagnostic-first roadmap candidates, not additions to A10 | They need stable exercise identity, content ownership and layered-IA decisions; they must not create a sixth main-navigation button or leak URLs into account-assignment data |

**Implemented:** A9 merged in PR #51. A10 merged in PR #52 at `229b574`: Today / Plan / Library,
shared read-only programme presentation, explicit loading/offline states, narrow-phone navigation
fixes and the final “training sections” wording. Verification: 369 tests, production PWA build,
GitHub Build Check, Cloudflare deployment and phone review passed.

**Not done / deferred:** Today is not yet cartridge-driven. No Dexie/Supabase schema, permanent
logging payload, webhook, Sheets, service worker, exercise-media catalogue or Academy surface was
changed.

**Next:** run A6.5 diagnostic in a fresh task. Rotate the developer Supabase password. Lock the
permanent payload before A7.

---

## 2026-07-23 · A9d phone review and final visual standard

**Context:** Two Android portrait reviews exposed hierarchy and copy problems that desktop
verification could not prove. The developer approved both refinements and the final result.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Keep the existing dark/green/amber identity; improve hierarchy by assigning colours roles rather than adding more colours | The palette was not the problem—primary and supporting information lacked separation |
| 2 | One training block is one quiet visual group; exercises remain lightweight rows inside it | Separates workout structure without producing nested-card clutter |
| 3 | Primary names and content use off-white; muted colour carries metadata; green marks structure; amber marks active or meaningful emphasis | Produces faster three-second scanning and preserves colour meaning |
| 4 | Runtime cartridge descriptions are optional member-facing guidance: two or three short paragraphs covering purpose, use and progression | A styled wall of developer notes can never become good athlete UX |
| 5 | Source files, schema decisions, internal IDs, unsupported-feature notes and author instructions stay outside runtime cartridges | Future LLM-authored programmes remain portable without exposing implementation details to users |

**Implemented:** readable equipment/focus sections, improved programme-week and exercise hierarchy,
paragraph-based “How this program works” rendering, member-facing descriptions for all three
cartridges, validator coverage, and updated model-agnostic authoring guidance. Cartridge versions
advanced to 1.0.1 because presentation content changed.

**Not changed:** exercises, prescriptions, programme structure, Supabase access/assignment,
activation behaviour, workout logging, PWA caching, or navigation.

**Verification:** 363 tests passed, production PWA build passed, localhost returned HTTP 200, and
the final Android portrait review was approved.

**Next:** publish/merge A9, then begin A10 as a fresh diagnostic task.

---

## 2026-07-22 (cont'd) · A9d assigned-only Library built

**Context:** The A9c access provider was complete and the developer approved the diagnostic boundary
for the first UI that consumes it. The previous variable-width selector pills conflated viewing with
activation and exposed every bundled program.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Library is an equal-width vertical list with one whole-card tap target; active program sorts first | Fixes unstable geometry and the metadata/action collision while staying usable with one thumb |
| 2 | Previewing is local navigation only; activation remains a separate, confirmed BottomSheet action | A user can inspect another plan without silently changing what the account marks active |
| 3 | Detail order is summary → outcomes → equipment → tags → optional long notes → collapsed week | Leads with honest user benefit and gym fit instead of a raw author paragraph or a wall of exercises |
| 4 | Ordinary day rows are neutral; amber marks active/important state rather than filling every header | Preserves Combat OS identity while making the week calmer and easier to scan |
| 5 | Cached preview works offline; activation is disabled offline; missing IDs, empty assignment, refresh/cache failure and activation failure are explicit states | Keeps offline use honest and prevents any fallback to an unassigned or first bundled program |

**Implemented:** account-scoped Library list/detail, activation confirmation/error handling, universal
v3 metadata rendering, optional cycle-block display, collapsed read-only day renderer, responsive
token-only CSS, and pure state/order tests. Full suite: 362 tests; production PWA build passed; local
runtime returned HTTP 200. Android portrait review remains before merge. No Supabase migration,
cartridge content, HUD/Playbook/logging, service worker, or main/top-navigation rename. Live
read-only Supabase check remained consistent: 6 availability rows, 3 active profiles, 0 invalid
active pointers.

---

## 2026-07-22 (cont'd) · A9c cartridge access loader and offline cache complete

**Context:** The A9a database rules and A9b metadata contract were already verified. The developer
approved the A9c data layer plus a controlled answer to the expired-session/offline reopening case.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Cache only one complete, validated, server-confirmed access snapshot in the existing Dexie `settings` store | Gives instant/offline reads without a schema bump or partial-cache states |
| 2 | Preserve and report unknown server cartridge IDs; never substitute the first bundled program | A stale app must fail visibly instead of silently loading the wrong training plan |
| 3 | Activation is online-only and updates local active state only after Supabase confirms the exact ID | Avoids a second mutation queue and keeps server/cache/UI agreement deterministic |
| 4 | If Auth cannot refresh solely because of a retryable network failure, a previously confirmed device may enter in read-only offline mode; normal signed-out/revoked states still fail closed | Supports the installed PWA in a gym without turning cached data into general authentication |
| 5 | Explicit sign-out clears device trust and invalidates in-flight cache writes; a wrong-user cache is discarded when an online identity resolves | Prevents stale local access from surviving a deliberate logout or identity mismatch |

**Implemented:** access model and registry mapping, existing-store Dexie cache, explicit own-user
Supabase reads, confirmed activation, app-wide access provider, controlled Auth fallback, and 25
focused tests. Full suite: 355 tests; production PWA build passed. No database migration, service
worker change, Train visual redesign, cartridge prescription change, or logging/webhook change.

---

## 2026-07-22 (cont'd) · A9b cartridge metadata v3 complete

**Context:** Phone review found that variable-width program pills and a raw author-description blob
could not produce a calm, understandable Library. The developer approved the list→detail direction
and benefit-led copy contract before implementation.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Training cartridges require `schemaVersion`, `cartridgeVersion`, `summary`, 2–4 `outcomes`, normalized `tags`, and `requirements.equipment` | Gives any LLM and renderer a strict compatibility, presentation and gym-fit contract instead of inferring UI from prose |
| 2 | `summary`/`outcomes` sell the honest need and expected benefit; `description` remains long context | Prevents raw intake facts, internal IDs, schema notes, shame, urgency or guarantees becoming the first user experience |
| 3 | Library becomes equal-width program list → program detail; Active and Viewing are separate states | Fixes uneven selector geometry and makes program choice understandable without accidental activation |
| 4 | Phases remain conditional; no phase control renders when a cartridge has none | Keeps the universal player useful for combat and non-combat programs without forcing every cartridge into one progression shape |

**Implemented:** v3 spec/authoring kit/reviewer, validator and focused tests, all three canonical
cartridges plus exact app mirrors. Exercise/day/prescription content unchanged. Verification: 49
focused tests, 330 full-suite tests, production build passed. No Library UI changed; A9c is next.

---

## 2026-07-22 (cont'd) · A9a cartridge access foundation live

**Context:** The developer approved the A9 diagnostic's `user_cartridges` model and selected
Foundation as the initial active program for the primary phone account.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Store coach-made-available programs in `user_cartridges`; keep `profiles.assigned_cartridge` as the one-active pointer | Supports several available programs without mixing account access into cartridge JSON |
| 2 | Availability is server-managed; users read only their own rows and may update only their active pointer | Prevents self-assignment and profile-role escalation while still allowing later user activation |
| 3 | Seed primary = both Combat OS/Foundation active; developer = all three/Foundation active; brother = Apex/Apex active | Matches the three real account purposes and gives the developer account full one-at-a-time rendering coverage |

**Implemented:** two live/reproducible migrations, initial assignments, composite active/available
constraint, explicit grants, RLS isolation checks, forbidden-action checks, and advisor rerun. No
Train UI or workout/logging code changed. Next A9 slice is A9b metadata.

---

## 2026-07-22 (cont'd) · Train experience and persistence direction ruled

**Context:** Documentation-only UX/planning session after reviewing the three current Train subtabs,
the Library wireframe, the live cartridge spec, the current in-memory workout state, and Supabase's
live `profiles`/`sessions` tables. No app code, database schema, build, or tests were changed.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Train's subtabs become **Today / Plan / Library**; the five-button main navigation does not grow | Today separates the sweaty-hands execution surface from programme understanding and programme choice |
| 2 | A user can have several coach-made-available cartridges but exactly one active; unassigned bundled cartridges are hidden, not private | Matches the first three users without pretending bundled JSON is secure; another user may legitimately try a different person's programme |
| 3 | Coach controls availability and may set active; v1 user may activate any available cartridge; no separate coach-lock system yet | Covers the real workflow with one active pointer and avoids speculative permissions/UI |
| 4 | Cross-cartridge journeys are part of the next shared cartridge-spec revision for future Checklist work, but are out of Train scope | Keeps the universal format extensible without turning the Train redesign into progression-system work |
| 5 | Unfinished workout drafts stay device-local initially; only deliberate completed logs sync to Supabase | Offline works as the primary path, saves are immediate, and half-finished form state does not create online conflict machinery |
| 6 | Durable draft persistence is **A6.5**, an explicit prerequisite to A7; draft shape remains separate from W26's permanent logged-session payload decision | The interactive renderer must not ship with close/reload data loss, but draft storage must not pre-decide analytics and logging contracts |
| 7 | Same-device account switching is unsupported | Removes multi-account draft merge/partition UI from v1; explicit sign-out still must not expose a previous draft |
| 8 | Ethical attention only: prompts, progress, and defaults must help the user train/recover; no artificial urgency, streak punishment, random rewards, or infinite feeds | The product may guide attention, but only toward user-chosen real-world benefit |
| 9 | Recommended additive metadata: `schemaVersion`, `cartridgeVersion`, short `summary`, structured `outcomes`, normalized `tags`, and `requirements.equipment`; assignment/owner/active state stays in Supabase | These fields have a concrete renderer, compatibility, benefit-copy, or equipment-fit use; identity and access are account state, not programme content. `outcomes` was added after the phone review proved one summary could not replace the cramped author paragraph. |

**Next:** Claude should read `docs/planning/rebuild/TRAIN-EXPERIENCE-PLAN.md`, then run A9 as a
diagnostic only: proposed assignment table, permissions/RLS, migration, Library states, and exact
spec/validator updates. Stop for approval before code or database changes.

---

## 2026-07-22 (cont'd) · Cartridge Viewer UX pass + dev auth-bypass shipped

**Context:** Continuing the same 2026-07-22 thread (third sitting) after the on-device review
flagged the Cartridge Viewer as "dated/noisy." Closed that out, then unblocked local/agent testing
with a dev-only sign-in, then kicked off research for the next real feature.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Cartridge Viewer redesign: quiet block sub-headers (thin accent + colored label, not full-bleed fill) + collapse whole DAYS (not individual blocks) | Developer's explicit choice between offered options; kills the "stack of loud bars" while keeping a full 7-day week scannable on one screen |
| 2 | Cartridge description split (short user-facing summary vs. long author notes) deferred to ride along with A9's tagging/metadata spec bump, not done in the UX pass | Same file, same spec version bump — doing it twice would be wasted motion; the UX pass instead just collapses the existing description behind an "About this program" disclosure |
| 3 | Dev auth-bypass built as a THIRD option — password sign-in behind `import.meta.env.DEV`, reading creds from gitignored `.env.local` — rather than either candidate floated last session (long-lived local session; Gmail-MCP auto-click) | Real Supabase auth (so RLS/DB/sync behave correctly) without an email round-trip; verified via a prod-bundle grep that the whole path is stripped from production — magic-link-only stays true for real users |
| 4 | `docs/planning/CHECKLIST.md` → `archive/` move (left uncommitted-deliberate since 2026-07-10) committed now as its own tiny PR | Zero-risk, already-decided, disjoint from everything else in flight — no reason to keep carrying it as a loose end |

**Also this session:** a rate-limit scare during dev-user setup (magic link + manual Supabase user
creation both appeared to fail) turned out to be Supabase's free-tier email throttle, confirmed via
the project's own auth logs — no damage to the magic-link feature or to manual user creation.
Flagged a real (low-severity) security loose end: the dev password-login user was created with a
placeholder password, which is a live credential against the production Supabase Auth API, not just
the app's UI — needs rotating.

**Not done / deferred:** A9 (cartridge tagging + select/activate) — two research prompts sent out
(design/UX inspiration; DB-connected codebase/schema grounding) but no reports back yet, no plan
made. A10 (Train hub discoverability) only partially addressed (tab contrast, as a side effect).
Playbook/Log redesign; Checklist/Notes + n8n sync; interactive logging renderer (A7, gated on W26).

**To do next session:** read back both A9 research reports, turn into an implementation plan;
rotate the dev Supabase user's password.

---

## 2026-07-22 (cont'd) · Block model shipped live; first on-device UX review

**Context:** Continuing the same 2026-07-22 session. After promoting the block model to spec v2,
built and shipped a read-only Cartridge Viewer into the Train hub, verified via a temporary local
auth-bypass (App.jsx swap, reverted before commit — the real app has no dev auth bypass), then
reviewed live on the developer's phone after merge.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Cartridge Viewer ships as a THIRD, additive Train-hub tab, read-only, zero touch to HUD.jsx/db/webhook | Real live milestone today without touching the frozen logging contract or waiting on W26, which only blocks the interactive half |
| 2 | Cartridge JSON mirrored into `app/src/data/cartridges/` rather than imported across the Vite project root | Avoids relying on undocumented `fs.allow` dev-server behavior; same precedent as `playbook.csv` → `playbook.js` |
| 3 | On-device review treated as a hard stop before further renderer work — Cartridge Viewer UX/UI becomes its own session, not a tack-on | First real device feedback surfaced multiple real problems (dated/noisy header, unreadable description, no collapse, tab visibility) — worth solving deliberately |
| 4 | Cartridge tagging + a "select/activate" mechanism requested; deferred to the UX session | Good instinct for scale (Apex + future clients), not yet urgent enough to interrupt the UX pass |
| 5 | Playbook + Log tab redesign scoped as its OWN, bigger design session | Different altitude: colors, dark/light mode, best-in-class UX bar is a deliberate initiative, not a quick fix |
| 6 | Dev auth-bypass for automated browser testing: NOT built tonight; two candidates identified (local-only long-lived Supabase session vs. Gmail-MCP magic-link auto-click) | Auth-adjacent changes warrant explicit discussion first, even for the developer's own account |

**Also this session:** developer floated an **n8n scheduled workflow** (~every 3 days) to sync
Notes/Checklist data, which would double as the Supabase free-tier keep-alive — not scoped or
built. Spotted (not fixed): `PlaybookViewer.jsx` references undefined CSS vars `--red`/`--white`
(harmless fallback; real tokens are `--alert`/`--text`).

**Not done / deferred:** Cartridge Viewer UX/UI pass; cartridge tagging + activation; Train hub
discoverability; Playbook/Log redesign; dev auth-bypass; Checklist/Notes backend + n8n idea; the
interactive (logging) renderer (W26-gated); small housekeeping.

**To do next session:** developer reviews and suggests a model for the UX/UI work — likely the
smaller Cartridge Viewer polish before the bigger Playbook/Log redesign.

---

## 2026-07-22 · Track A/Stage-2 — Program Authoring Kit + first cartridges + cartridge validator

**Context:** First build session on the cartridge rebuild. Built the model-agnostic authoring
framework, proved it by authoring the developer's own two-phase program, and shipped the first
tested module of the rebuild. Design work on Opus 4.8 high (the fork moments); routine writing on
Sonnet 5 high.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Authoring kit = 3 portable markdown files (`INTAKE-SCHEMA` · `COACH-PROMPT` v1 · `REVIEWER-CHECKLIST`) + README in `docs/authoring/`, NOT a Claude skill or agent | Model-agnostic core is the single decision that lets a future self-hosted model (Hermes on the developer's VPS) run the same process with zero rework. A skill would be a thin wrapper LATER, once the manual process is proven; no agents (that's for code delegation) |
| 2 | Reviewer split into Part A (structural, deterministic → automatable) and Part B (coaching-sanity, LLM/human) | So automated onboarding later needs a model only for the judgment half; Part A lifts straight into code (done this session — #6) |
| 3 | A training program = an ordered SEQUENCE of cartridges (phases), swapped over time; the coach authors ONE phase and names the next | Periodization by cartridge-swap, not by editing one file. Surfaced naturally when the developer's post-chiro state needed a corrective phase before a strength phase |
| 4 | Prescription model for the developer = `rpe`/RIR | Autoregulates around sport fatigue without max testing; fits the stated longevity/sustainability ethos. Firm rec; developer deferred the science |
| 5 | Two cartridges authored: Foundation (Phase 1, 4-wk corrective, spine-friendly, run FIRST) → Operator (Phase 2, heavy strength) | Developer under active chiropractic care (cleared to train): a corrective block rebuilds the striking-neglected stabilisers (glutes, deep anti-movement core, cuff, mid/lower traps) while MAINTAINING strength at RPE 7–8 (you don't need RPE 9 to maintain). S&C supports the sport, doesn't duplicate the 3 fight days' conditioning; full-body ×3 for robustness to the flexible/missed-day schedule |
| 6 | `validateCartridge()` built now as the first rebuild module | Crisp contract (spec rules), immediate use (reviewer Part A made executable + guards the two real cartridges), and **W26-independent** — the one renderer-adjacent piece not blocked by the payload-shape gate |

**Also this session:** ruled **D10** (weekly structure = pool of day-templates + suggested order,
flexible off-plan logging; no schema change; overlaps D9) — in OPEN-DECISIONS.md. Equipment reality
corrected (no hip-thrust → single-leg glute machine; face-pull/cuff flagged as a personal weak
point). **Spec finding:** the five prescription models have no clean power/velocity axis — power
work encoded as far-from-failure (`rir`) + explicit cue, flagged as a known limitation in the coach
prompt. Cartridges will attach to the primary phone account once assignment is built.

**Not done / deferred:** the Train/Playbook renderer (A4 — logging half gated on W26); the Apex
cartridge (A5); the payload-shape lock; goodnight continuity close.

**To do next session:** the renderer's read/render path (W26-independent), or the Apex cartridge as
a second test of the kit; lock the payload shape when W26 lands.

---

## 2026-07-21 · Go-live (Supabase → production) + Track A/Stage-2 planning kickoff

**Context:** Second 07-21 session. Cut Supabase over to production (merge + operator config +
phone verify), shipped the free-tier keep-alive, then opened the Train-tab/cartridge rebuild and
ruled a batch of design decisions.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Go-live ordering is a hard rule: set Cloudflare Production env vars + Supabase redirect **before** the merge builds | Vite bakes `VITE_*` at build time; an env-less Production build renders a dead sign-in wall (`isSupabaseConfigured=false` → a `<SignIn/>` that can't send a link) — bricks the live app |
| 2 | Exercise substitution = **inline per-session override**; the log stores BOTH prescribed (cartridge) + performed (user edit) + a `substituted` flag; per-session only to start (sticky deferred) | Matches real gym UX; no exercise-library to build; captures truth for stats; the swap data seeds a future library. Resolves the exercise-swap fork with no engine |
| 3 | First cartridge = the developer's own new-gym program; **Stage 0 (patch `playbook.csv`) is skipped** | The gym-change fix and the rebuild become the SAME work; no investment in the transitional CSV format |
| 4 | **CSV Program Authoring Kit killed** as a durable deliverable | `playbook.csv` is transitional; the cartridge format supersedes it. Program *content* migrates; only the CSV wrapper is throwaway |
| 5 | Habit / "mental side" = a **checklist cartridge** (curated daily-reset bundles), extending the shipped Checklist hub — not a new system | The hub already has groups/streaks/reset-time (W21/W22); "TRW campus checklist" = a curated bundle. Compete on authoring rigor + results, not on out-featuring Trainerize/Everfit |
| 6 | Coach CRM = **structured data + versioned prompts now, dashboard deferred**; clients in Supabase `profiles`; AI Projects as the working surface | A CRM UI for 2–3 clients is a premature-engine trap; the manual process is the spec; a dashboard earns itself at ~5–10+ clients. The foundation is the data model, not the UI |
| 7 | AI authoring framework = 4 artifacts (intake schema · versioned "coach" prompt that **adapts proven templates, doesn't free-invent** · coaching-sanity reviewer · data feedback loop). Build 1–3 as docs, prove on self; #4 deferred | Program quality is capped by intake quality; adapting proven templates is safer + how real coaches work; re-authoring-from-data needs the rebuilt app + real logs first |
| 8 | Medical/AI disclaimer = one subtle Settings line (not app-wide); **open-source deferred → business path** | Health guidance carries responsibility regardless of licence; results are the current asset; keep the OSS option cheap to exercise |

**Also this session:** resolved a stranded 07-20 goodnight doc-merge (kept the newer 07-21
continuity, dropped the obsolete "rescued" note); shipped the keep-alive Action
(`.github/workflows/supabase-keepalive.yml`) + OPERATIONS notes; noted the staging reshuffle —
Track B (Supabase) shipped *before* the Stage-2 rebuild (out of §8 order), which de-risks it.

**Not done / deferred:** the Train/Playbook renderer build; the authoring-framework docs; the
logging payload shape (gated on W26); the habit checklist-cartridge; the coach dashboard; D9; W26;
the Settings disclaimer; branch cleanup.

**To do next session:** start the Stage-2 build (or the authoring-framework docs), proven on the
developer's own program first; lock the payload shape when W26 lands.

---

## 2026-07-10 · Housekeeping — Session-continuity system established

**Context:** First-ever Combat OS session using structured tracking files.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Adopted sunshine/goodnight skill pattern for session continuity | Ensures each session opens from a position of certainty; mirrors Life-OS session-close pattern scoped to this project |
| 2 | Skills installed at `.agents/skills/` (project-scoped, not global) | These skills are specific to Combat OS; project-scoped keeps them portable with the repo |

**Not done / deferred:** No feature work this session.

**To do next session:** Architect-tier planning for Project B.

---

## 2026-07-10 · Architect session (Fable 5) — roadmap, rulings, Phases 0–3 executed

_(Restored 2026-07-12: this entry was originally committed on the `chore/session-close` branch,
which never got merged to main — rescued into this file during the W23 goodnight.)_

**Context:** The planned priming session, which continued straight into delegated execution.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | D1: soft delete (Apex pattern) replaces shipped hard delete — via W17 | Audit trail; Sheet is the long-term record |
| 2 | D2: day counting stays sequential incl. fight days; cycle extends to Day 7 (custom gym day, free-form) | Matches real training week; FightGymDay machinery reusable |
| 3 | D3: adopt TRW/Discord layered-nav PARADIGM, never the styling — CombatOS keeps tactical-amber identity | 6 flat tabs failed before; paradigm scales, skin stays ours |
| 4 | D4: notepad is concrete (folders/tags/5-star, connector-ready); Hermes connector later, own tab | Capture habit first, integration second |
| 5 | D5: planning layer moved into tracked docs/planning + docs/reference (executed, PR #3) | Plans must survive the laptop and be visible to workers |
| 6 | Adopted branch + PR + CI workflow; merges to main = production deploys | Learning proper practice; CI proved itself same-day |
| 7 | Delegation model: FAST/IMPL agents execute; Fable approves technical diagnostics; developer rules product decisions | Token economics + keeps judgment where it belongs |
| 8 | Policy: deps installed via `npm ci`; lockfile changes need from-scratch regen + clean `npm ci` check; browser globals in tests via `vi.stubGlobal` | Two Windows-vs-Linux CI failures traced to exactly these |
| 9 | CHECKLIST.md declared historical (status note added); ROADMAP.md is the active sequencing doc | Was misread as active plan mid-session |

**Not done / deferred:** W19 sign-off (developer's 5 calls); W16/W17/W10 ready but not run;
Supabase still gated (leaning go); audio-ducking + sell-as-product unchanged.

**To do next session:** W19 §5 rulings → W20/W21 prompts; delegate W16/W17/W10.

---

## 2026-07-10→12 · Delegated feature marathon — W19 sign-off through W23 Notes v1 (PRs #12–#17)

**Context:** One long session: developer ruled on W19 §5, then six items were built by IMPL
workers (diagnostic-first, Fable review pre-merge, developer merging + on-device verification).

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | W19 §6: slot 4 = CHECKLIST hub; Notes = second top tab (became W23); pinned quick-add replaces the FAB; streaks in v1 | The live TRW Android app proved the 5-slot bottom bar + pinned-input patterns; checklist is closer to the daily loop than a notepad |
| 2 | Tags + pin replace D4's 5-star, as the app-wide convention: normalized lowercase-kebab, Dexie multiEntry `*tags`, tag universe always derived (no tags table) | Categorization beats star-granularity nobody uses solo; derived data can't go stale |
| 3 | Data policy: NO new Google Sheets tabs or Apps Script for mutable data, ever. Sheets = append-only workout log; Supabase (D7) = eventual backend; the W23.5 full-backup JSON doubles as its migration seed; `combatos-backup-*.json` gitignored | Mutable documents don't fit append-only Sheets; no throwaway sync plumbing on the most brittle layer |
| 4 | The checklist's configurable reset time is THE logical-day clock for the whole hub — Notes' daily note reuses it | One definition of "today" across habits and journaling |
| 5 | Editor policy: plain text only (rich text/editor libs ruled out as the #1 solo scope trap); inline checklists = tappable `- [ ]` lines; editor is a screen, not a sheet; debounced autosave with visibilitychange/unmount flush; no empty notes ever | 80% of the value at ~5% of the risk; long journal entries must not be losable |
| 6 | Process: interrupted workers get resumed with a done/remaining file inventory, never restarted; the coordinator finishes small remainders directly when re-delegation costs more than the work | Two usage-limit kills (W21, W23) proved the pattern with zero duplicated work |
| 7 | Tests must never hardcode current-schema facts (`verno === 2`) — capture-before/assert-unchanged or `>=` floors | The v3 bump broke 3 such tests; premise-proof assertions end the whack-a-mole |

**Not done / deferred:** W16/W17/W10 (prompts ready, undelegated). W24 Tracking gated on Notes
usage. Initiatives stays an ordinary notes-group until usage proves more is needed. Supabase
gates unchanged; backup restore/import deliberately deferred to the Supabase era.

**To do next session:** delegate W16 (W10 in parallel if desired); W17 when the developer can do
the Apps Script redeploy; tick W23.5/W23 in ROADMAP.md.

---

## 2026-07-16→17 · Delegated feature session — W16/W10/W10.1/W17 (PRs #18–#23)

**Context:** Cleared the whole pending delegation queue (Sonnet workers, Fable review,
developer rulings + on-device verification); one usage-limit kill mid-W10.1 recovered
via inventory-and-resume with zero rework.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | W17 final shape: Status column only (col 66 = BN; blank = active, CANCELLED = deleted); NO local tombstone — local hard delete stays | The audit trail D1 wanted lives on the Sheet; a tombstone would force filters onto 5 read sites for no asked-for benefit; matches shipped Settings copy |
| 2 | webhook.gs v3 uses fixed STATUS_COL=66 plus a grid-width guard (auto-widen before write) | getLastColumn()+1 drifts once the column exists; the guard makes deletes order-independent of the manual header step |
| 3 | Superset/PAP treatment: gym-standard A1/A2 badges + shared left-edge accent bar (Option C) | Strongest at-a-glance pairing signal with zero new wrapper structure |
| 4 | Collapse-state convention: UI-only fields in DBProvider (the hudScrollY pattern), reset per session; mob/str/clr default OPEN, bag/core default COLLAPSED with transition-guarded auto-expand; daily-focus label stays outside the collapse | Survives HUD unmounts; provably can't reach the payload; the day's core work stays visible by default |
| 5 | Day-7 quirk accepted won't-fix: after logging while staying on day 7, session type resets to Combat (the Cardio default only fires on the transition in) | Reviewed post-deploy; next action is switching days; documented in ARCHITECTURE.md |
| 6 | Process: no gh CLI on this machine — agents push branches, developer creates PRs from the web link; the IDE Commit button is never used for agent work-in-progress | The PR page shows CI checks; a panel commit would capture half-finished worker state |

**Not done / deferred:** W24 (gated, prompt unwritten), W18 (parallel-safe, unscheduled),
Supabase gates unchanged, backup-JSON move still on the developer.

**To do next session:** write the W24 prompt once Notes usage is validated; W18 whenever wanted.

---

## 2026-07-17 (evening) · Housekeeping + W18 partial — conventions skill, PR-#11 cleanup (PRs #24–#26)

_(Rescued 2026-07-20: this entry was originally committed on `docs/goodnight-2026-07-17-pm`,
which was never merged to main — so its decisions, and the fact that the full-backup JSON move
was already DONE, were lost. A later session re-opened "confirm backup location" as a pending
item because this record was stranded. Rescued into main during the W15 branch-prune sweep;
verified on disk before restoring: `C:\Users\jmfg9\Documents\CombatOS-backups\` holds
`combatos-backup-2026-07-12 (1).json`.)_

**Context:** Fable session direct (no workers): W18 skill authoring plus a repo-hygiene
sweep triggered by two developer observations (goodnight docs unmerged; stale conflicted PR #11).

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | W18 scope ruled: only combatos-conventions gets written; the other three candidates stay optional/unscheduled | Highest-value one first; a skill nobody asked for yet is speculative documentation |
| 2 | Stale superseded PRs are closed, never conflict-resolved; unique content is rescued onto a fresh branch off main (PR #11 → CLAUDE.md via PR #26) | Resolving conflicts on a week-old close would have regressed all three continuity docs |
| 3 | Branch hygiene convention: remote branches are deleted once fully merged (verified via `git branch -r --merged`); GitHub's Restore button covers resurrection | 16 stale branches had accumulated; merged-branch refs carry zero unique content |
| 4 | CLAUDE.md session bootstrap is live at repo root — new agent sessions auto-load it and get pointed at AGENTS.md + the rituals | The 07-10 orphaned commit's only content main actually lacked |

**Not done / deferred:** W24 (gate unchanged), W18 remainder, Sheets strikethrough rule.
The backup-JSON move is DONE (now at C:\Users\jmfg9\Documents\CombatOS-backups\).

**To do next session:** write the W24 prompt once Notes usage is validated; W18 remainder whenever wanted.

---

## 2026-07-18 · Hygiene + W18 close-out + W24 ruled/built/shipped (PRs #27–#30)

**Context:** one session, start to finish: hygiene items → W18 remainder skills →
ARCHITECTURE.md refresh → W24 gate evaluation → D8 ruling → prompt → implementation →
on-device validation → day-one fix.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | D8: standalone Track system DEFERRED; W24 = counted tasks (`counted`/`count` as non-indexed fields on existing rows — NO Dexie bump; +1 in the row, −1 in the `…` sheet; streaks unchanged by construction; counted one-offs stay visible) | 5 days of honest usage produced zero tracking workarounds; the developer's own first tracker-shaped task died in 5 days; the want-to-track list fails the 2-tap friction test |
| 2 | Counted rows never take the done styling — a tally records occurrences, it completes nothing | Day-one on-device use: strikethrough on "Nicotine Pouches ×1" read as completion/achievement (fixed in PR #30) |
| 3 | Sheets-tab export for checklist/notes re-affirmed OUT; developer ratified "stick to it for now" | The 2026-07-12 data policy stands; history visibility is W26's job, durability is the full backup + Supabase (D7) |
| 4 | W26 scope upgraded: per-day tally history surfacing is a VALIDATED requirement, not a hypothesis | The developer put the date in a task title to "save" daily counts — the per-date data was already stored; the gap is visibility, not storage |
| 5 | D9 opened, NOT ruled: off-programme activity logging (options range from a counted task to webhook-touching session types) | Some options touch the frozen webhook contract; never default silently |

**Not done / deferred:** W25/W26 unstarted; Supabase gates unchanged; backup-JSON location
unconfirmed by the developer.

**Process note:** the W24 planning-docs PR was believed merged mid-session but never was —
caught at goodnight by pulling main and checking before branching; its commit ships inside
this goodnight PR instead (the code PRs never depended on it). Lesson: after a "merged",
pull and verify before building dependent work on the assumption.

**To do next session:** live with counted tasks · W25 whenever wanted · W26 once usage
accumulates · D9 ruling when the developer is ready.

---

## 2026-07-20→21 · Feature delivery (W25/W14/W15/W27) + rebuild & Supabase architecture committed

**Context:** One long session: four small roadmap items shipped via delegate→review→PR, a
branch-prune sweep that rescued a stranded decision-log entry, then a strategic pivot to planning
the app rebuild and kicking off the Supabase backend.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Commit to Track B — Supabase multi-tenant — as the distribution foundation (extends D7 "leaning go" → "in progress") | The open-source/multi-user vision needs a real backend; Sheets + per-user webhook doesn't scale past 2 |
| 2 | One app, cartridge-driven: a program = a BUNDLE of typed cartridges (training + content); Apex becomes a bundle, NOT a sibling app; no per-user forks | Rule of three (CombatOS v1 → Apex → this rebuild) revealed the axes; forking is the pain being escaped |
| 3 | Navigation is a variation axis: config-driven hubs + a "More" catch-all (TRW pattern); Checklist is a universal primary hub | Solves Apex's icon crowding and "no Apex tab in Combat OS" without forking |
| 4 | Clean-slate Supabase migration: wipe/freeze old Sheets data; repoint the write path (syncQueue drain) webhook → Supabase. Deliberately supersedes AGENTS rule 2 for the write path | New schema differs; migrating old rows is translation busywork; developer OK wiping |
| 5 | Supabase `sessions` stores a generic JSONB payload | So the cartridge rebuild changes the payload, not the table — no second DB migration |
| 6 | Supabase work stays OFF main (`feat/supabase-foundation` + preview deploy) until proven | The daily-driver production app must never be at risk mid-migration |
| 7 | Sequencing: Supabase foundation FIRST (current app, single-user), THEN the cartridge rebuild (Track A). Brother NOT pre-staged; magic-link onboard when he + his cartridge are ready | Supabase is the well-understood foundation; the brother's value needs Track A, which comes after |
| 8 | Free-tier keep-alive must be EXTERNAL (n8n per D7, or a GitHub Action cron), never in-app; go Pro when the brother is a daily user | An app can't ping itself when closed; a paused project needs a manual restore, so prevention runs externally |

**Not done / deferred:** Supabase M1 (auth) + M2/M3 (sync repoint, isolation test) unbuilt; CSV
Program Authoring Kit still owed; W26 research running as a parallel session; D9 open; W28
(data-layer phase guard) logged as a candidate.

**Also this session:** shipped W25 (#32), W14 (#33), W15 (#36), W27 (merged) — all on-device
verified. Rescued the stranded 2026-07-17 decision-log entry (confirmed backup JSON location).
Applied the Supabase sessions+profiles+RLS schema (project `pckokypnxrimayjmjgcl`; advisor clean
after locking down the `handle_new_user` trigger).

**To do next session:** build Supabase M1 (auth → phone login) · write the CSV Authoring Kit ·
then M2/M3 · rule D9 · fold in W26 research when it returns.

---

## 2026-07-21 · Supabase M1–M3 built + invite-only + hardening (Track B execution)

**Context:** Execution session — turned the 07-20 Supabase architecture into a working, proven
foundation on `feat/supabase-foundation` (off main).

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Invite-only at TWO layers: project "Allow new users to sign up" OFF + app `shouldCreateUser:false` | Signup never self-serve; the app never mints accounts. Onboarding = add the email first, then they magic-link in |
| 2 | Use the modern publishable key (`sb_publishable_…`) as `VITE_SUPABASE_ANON_KEY`, not the legacy anon JWT | Connector-recommended; public-safe by design (RLS is the real protection) |
| 3 | Supabase DDL captured as repo migrations (`supabase/migrations/`), recovered from the live project | Reproducibility / disaster recovery; schema no longer lives only in the cloud |
| 4 | Cloudflare hosting — Path A: don't fight the accidental Preview Access wall; go live at the production merge. Second Pages project is the escape hatch for a free sandbox URL | Removing the wall needs Zero-Trust Free (card on file); M1–M3 already proven on localhost, so the preview URL is optional. Production isn't behind the preview wall |
| 5 | Braindumps go to `docs/planning/ICEBOX.md`, triaged (evidence / blocking / cost×leverage) at goodnight — never straight to the roadmap; operator runbook `docs/OPERATIONS.md` added | Protects execution focus ("defer with a shape, don't drop"); cuts token spend on repeatable manual ops |
| 6 | Track A (app reads cartridge JSON) explicitly does NOT jump the queue — earns its own planning session | Biggest item in the plan, non-blocking; rushing risks a sloppy foundation + collision with the rebuild |

**Also this session:** M1/M2/M3 built and verified — a real session synced to Supabase tagged to
the user; RLS isolation proven with a real 2nd account (dropped after) + a forged-write block;
profile auto-creation trigger confirmed; 261 tests pass. Diagnosed & fixed the Cloudflare env-var
Preview-scope + build-time-inlining bug. Rescued the stranded 2026-07-20→21 decision entry into
this branch.

**Not done / deferred:** production merge + go-live; free-tier keep-alive; CSV Authoring Kit;
Track A (own session); D9 ruling; W26 research (parallel).

**To do next session:** developer's pick — go-live (merge → prod env + redirect), OR start the CSV
Authoring Kit, OR a Track A planning session.

---

## 2026-07-26 · A6.5 durable active-workout drafts shipped

**Context:** The approved cross-provider A6.5 Plan v2 was implemented, independently reviewed,
hardened through three correction rounds, merged through PR #57, and exercised on the installed
Android PWA. This completed an already-approved design; no new product or architectural decision
was introduced.

**Not done / deferred:** permanent cartridge-session payload lock; A7 interactive renderer; D9;
on-device sign-out testing; active-draft survival across a later PWA update.

**To do next session:** complete the W26-dependent payload architecture required to unlock A7.
Rotate the Supabase developer password after the app work is finished.

---

## 2026-07-30 · A11 canonical exercise identity and catalogue architecture

**Context:** Claude's read-only A11 diagnostic mapped identity across all three real cartridges;
Codex independently verified the slot-ID collisions, validator behavior, payload boundary, and
offline model. The developer approved the amended architecture before implementation.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Keep cartridge `item.id` / logged `itemId` as prescription-slot identity; add optional canonical `exerciseId` | Real item IDs collide across cartridges and history recall already scopes/double-checks them; repurposing would misidentify exercises |
| 2 | Store curated exercise resources in a separate source-controlled catalogue, canonical at `catalogue/exercise-catalogue.json` with an app-bundled mirror | Read-only product content must work offline and does not justify Dexie or Supabase v1 |
| 3 | `exerciseId` is additive schema-v3 metadata; no cartridge schema-version or session-payload change | Old cartridges remain valid and reference metadata never belongs in the locked workout log |
| 4 | Assignment is manual-only; no normalized-name or fuzzy identity matching | Similar names can be materially different movements, and substitutions are unconstrained free text |
| 5 | Authored IDs must pass a deterministic catalogue cross-reference audit while runtime lookup still fails safe | Typos must fail before shipping without turning malformed optional metadata into an app crash |
| 6 | PAP/pair references, real-link curation, Plan UI, and Today UI are outside A11a | Foundation first; Plan proves the interaction before the denser mid-workout Today surface |
| 7 | No external media caching/download, Dexie table, Supabase migration, or new navigation | External video may require network, but the installed workout app and bundled metadata remain offline-capable |

**Next:** implement and independently review A11a from
`docs/planning/roadmap/prompts/A11A-EXERCISE-REFERENCE-FOUNDATION.md`; then curate a deliberately
small reference set before Plan adoption.

---

## 2026-07-31 · Today “Execution Strata” visual baseline accepted

**Context:** After the A11 reference layer was proven in Plan/Library and then Today, Kimi K3
implemented a strictly frontend-only Today experiment under a protected file/behavior contract.
Codex independently reviewed the diff and verification, and the developer accepted the result
after localhost use.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | “Execution Strata” is the accepted active-Today visual baseline: closed blocks recede, the open block is the raised working stratum, and full-height semantic spines preserve block identity | The execution surface now shares the successful Plan/Library material language while making “where am I working?” immediately legible |
| 2 | Workout motivation must come from truthful existing progress and lower cognitive friction, not invented scores or reward mechanics | The header rail mirrors the canonical `done/units` value; no new completion semantics, XP, streaks, readiness, or stored gamification state are justified |
| 3 | Cross-surface visual coherence does not mean identical layouts: Plan/Library stay read-only browsing surfaces; Today remains the denser one-thumb execution surface | Shared typography, materials, and semantic accents create continuity without importing Plan geometry into mid-workout data entry |
| 4 | Future model-led visual passes remain one-surface, diagnostic-first, frontend-bounded tasks with protected data/persistence contracts | The Kimi experiment produced a strong result because creative latitude was broad inside presentation and zero outside it |

**Not done / deferred:** the curated warm-up reference remains the only incomplete A11 slice; A12
Academy / Exercise Guides remains gated on real A11 usage; broader Playbook and Log redesign work
keeps its separate roadmap/research scope.

---

## 2026-07-31 · W15.1 Timer “Instrument Strata” visual baseline accepted

**Context:** Kimi K3 implemented a protected frontend-only Timer experiment covering Basic Timer
and Custom Rounds. Codex inspected the implementation, reran verification, and committed the
developer-accepted application and focused tests as `fc63b5d`.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | “Instrument Strata” is the accepted Timer visual baseline: timing modules use clear textual states, dominant clocks, restrained material depth, and phase/module signal rails | It brings Timer into the accepted app language while retaining its distinct function as a glanceable timing instrument |
| 2 | Timer behavior design follows stable cue → low-friction action → immediate truthful feedback | Clear presets, saved routines, phase labels, and real timer feedback can support repeated use without manipulative rewards or fabricated metrics |
| 3 | Rest completion visually signals the Rest module, never Stopwatch | The main alarm state is produced by Rest countdown completion; the previous Stopwatch flash was semantically false |
| 4 | Timer engine, audio, vibration, wake lock, persistence, and saved-setup ownership remain protected from visual passes | Broad presentational freedom produced a strong result without risking the hard-won timing and offline behavior |

**Not done / deferred:** no new presets, timing calculations, saved-setup behavior, notifications,
analytics, gamification, persistent completion trace, or wider app-header redesign. The full
physical-device checklist was not independently claimed during closeout.

**To do next session:** choose the next roadmap item in a fresh session; treat W15.1 as complete
unless real training use reveals a concrete regression or behavioral-friction follow-up.

---

## 2026-07-31 · Track integration and sustainable repository layout

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Combat OS uses one permanent repository folder, switching between `main` and short-lived task branches | A branch does not require a permanent folder; temporary worktrees are only for genuinely concurrent work |
| 2 | The onboarding site remains a separate repository at `CombatOS-Onboarding` | It has independent code, deployment, dependencies, and release lifecycle |
| 3 | The optional generic warm-up reference is skipped; A11 is complete at its accepted scope | No approved URL exists, and the missing optional reference does not impair the exercise-reference system |
| 4 | The draft onboarding migration remains unapplied and outside `main` pending a dedicated security/privacy review | The questionnaire may collect health-related information and its submission/state-transition boundary is not yet sufficiently constrained |

**Not done / deferred:** onboarding auth, persistence, migration application, notification workflow,
hosting decision, production deployment, and the next Combat OS roadmap item.

**Next:** begin a fresh sunshine session from clean `main` and choose one scoped roadmap item.

---

## 2026-08-04 · Both production surfaces deployed; first real onboarding client invited

**Context:** Track A's Cloudflare Pages project moved to the correct production account (the
pre-existing free-tier project predates that account and is now a frozen rollback reference, Git
disconnected not deleted). Track B went from undeployed to a live Worker with a real client mid-flow.

| # | Decision | Rationale |
|---|----------|-----------|
| 1 | Track A deploys via a new Pages project in the production account, not the old free-tier one | Custom domains need the zone in the same account; the old project stays as a disconnected rollback reference |
| 2 | Supabase Auth "Redirect URLs" gets one additive entry per production hostname, never a Site URL change | Site URL is shared with Track B; both apps already supply their own `emailRedirectTo`, so only the allow-list needed to catch up |
| 3 | Device-migration restore ships scoped to populating an empty database only, not general restore-onto-live-data | The W23.5 "restore is out of scope" ruling was about the harder general case (ID collision, tombstones) — this is a narrower problem it never covered |

**Not done / deferred:** Track B's Cloudflare Access and WAF rate-limit rule — both explicit pre-deploy
checklist items, deliberately deferred to send the first real client's invite sooner (informed
developer call, not an oversight); rotating the Supabase dev password; W14/kimi-trial/Log-hub-test
housekeeping carried over from the prior session.

**To do next session:** close Track B's Access + WAF gap before a second client; then work through
Track A's remaining housekeeping.
