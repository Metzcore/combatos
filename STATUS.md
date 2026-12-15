# STATUS
_Last updated: 2026-12-15 · Timer performance + W37 (feature work)_

## Last session
Four PRs merged. "Rest Timer" is now "Timer" (W46, #118). Stopping one timer no longer lets the
screen sleep while another runs (W47, #120). Timer state moved out of the big DB context, so a
running timer no longer redraws the whole app: 800 redraws a second down to 0 (W48, #121). An
account with no programme now sees "No program yet" on Today and Plan, not the developer's own
original programme (W37, #122).

## Current focus
`main` is at `fa699a4`, with tests (1,439) and the build passing. Nothing is open. W47, W48 and
W37 still need checking on a phone.

## Up next
1. Phone checks: W47 (two timers, stop one, screen stays awake), W48 (timers feel the same), W37
   (sign in to the account with no programme on a separate phone or browser profile)
2. Delete the unused account (no programme, no sessions), or keep it for the W37 check first
3. Update `VITE_DEV_PASSWORD`; the dev sign-in button is still broken
4. W32: change password while signed in
