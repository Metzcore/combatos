# Local Supabase stack

A copy of the Combat OS backend that runs in Docker on this machine, so the app can be signed
into and clicked through, by a person or a coding agent, **without touching production users or
data**. Added 2026-12-15 because the old dev sign-in button signed into production with a real
account's password, which broke whenever that password changed and which an agent may not use.

## What it is

- `supabase/config.jsonc`: the local stack's settings (Supabase CLI 3.x). **Local only.** Nothing
  in it changes the production project's Auth settings (`SHARED-SUPABASE-BOUNDARY.md` R6).
- `supabase/migrations/`: the same files that are the production schema ledger (R5). The local
  stack replays them in order on every start or reset. This also proves, every time, that the
  ledger really does rebuild the live schema.
- `supabase/seed.sql`: two test accounts, run after the migrations.

  | Account | State |
  |---|---|
  | `dev@combatos.test` | Has a programme: `combatos-foundation-2026` active, `combatos-operator-2026` available |
  | `noprogram@combatos.test` | No programme: shows "No program yet" on Today and Plan (W37) |

  Both use the throwaway password written in `seed.sql`. It is committed on purpose: the stack
  only listens on `127.0.0.1`.
- `app/.env.localstack`: points the app at `http://127.0.0.1:54321` and fills the dev sign-in
  button with `dev@combatos.test`. Vite loads it only in `--mode localstack`, and a mode file
  outranks `app/.env.local`, so your normal `npm run dev` is unchanged.

## Use it

Docker Desktop must be running. From the repo root:

```powershell
npx supabase@3.6.0 start -x realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
```

The `-x` list skips services the app does not use. Leave it off if you want Studio (the
dashboard) at `http://127.0.0.1:54323`. Then, in `app/`:

```powershell
npm run dev:local
```

and open `http://localhost:5182`. Press the dev sign-in button, or sign in by hand as
`noprogram@combatos.test` to see the no-programme state.

- Reset the database to migrations + seed: `npx supabase@3.6.0 db reset`
- Emails (password reset, W32) land in Mailpit at `http://127.0.0.1:54324`, never a real inbox.
- Stop: `npx supabase@3.6.0 stop`

## Rules

- **Never `supabase link`, `db push` or `db pull` from this repo.** Those talk to the production
  project. Production migrations are still applied through the Supabase MCP connector and recorded
  under their live version (R5), as before.
- A new migration goes in `supabase/migrations/` as before. Run `db reset` locally to check it
  replays cleanly before it is applied to production.
- Local data is disposable. One account per device still applies in the browser (D15): switching
  between the two seeded accounts on one browser profile shares checklist, notes and settings.
  Use a second profile, or clear site data, when the difference matters.
