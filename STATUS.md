# STATUS
_Last updated: 2026-12-12 · Timer + audio polish (feature work)_

## Last session
Six timer and audio fixes shipped, PRs #112–#117. The bell no longer turns down Spotify or YouTube
Music when the app opens. Bells ring offline, and the screen stays awake after switching apps
(W42). The countdown keeps real time while the app is in the background (W43). The round bell is a
louder three-ring version (W44). The Basic timer cards turn solid red while running and amber when
paused, so you can read them from across the gym (W45). The developer checked W44 and W45 on their
phone after merging.

"Rest Timer" is renamed "Timer" (W46, PR #118, open). The roadmap was also brought up to date:
W34, W38–W40 and W42–W45 are now ticked off.

## Current focus
`main` is at `7ae872c`. PR #118 is open, with tests (1,422) and the build passing.

## Up next
1. Merge PR #118 (the Timer rename)
2. Timer speed work: write a plan first. While a timer runs, about 16 parts of the app redraw up
   to 100 times a second. This also covers the wake-lock bug.
3. W37: accounts with no programme assigned. Do this before the next client is onboarded.
4. Update `VITE_DEV_PASSWORD`; the dev sign-in button is still broken
5. W32: change password while signed in
