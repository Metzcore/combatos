-- seed.sql — LOCAL STACK ONLY. Never run against the production project.
--
-- `supabase start` / `supabase db reset` replay ./migrations, then run this file.
-- It creates two password accounts so the app can be signed into (by a person or
-- a coding agent) without touching production users or data. The password below
-- is a throwaway for 127.0.0.1 and is deliberately committed: the local stack is
-- not reachable from outside this machine. app/.env.localstack carries the same
-- values for the dev sign-in button.
--
--   dev@combatos.test        has a programme (foundation active, operator available)
--   noprogram@combatos.test  no programme at all: the W37 "No program yet" state
--
-- Both use the password: combatos-local-dev
--
-- The `handle_new_user` trigger (migrations 1 and 3) creates each profile row.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated', 'authenticated', 'dev@combatos.test',
    extensions.crypt('combatos-local-dev', extensions.gen_salt('bf')),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}', '{}',
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated', 'authenticated', 'noprogram@combatos.test',
    extensions.crypt('combatos-local-dev', extensions.gen_salt('bf')),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}', '{}',
    '', '', '', ''
  );

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data,
  last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id, u.id::text, 'email',
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.email in ('dev@combatos.test', 'noprogram@combatos.test');

-- Programme access for the dev account only. The active cartridge must be one
-- the user can see (profiles_active_cartridge_available_fkey).
insert into public.user_cartridges (user_id, cartridge_id)
values
  ('11111111-1111-4111-8111-111111111111', 'combatos-foundation-2026'),
  ('11111111-1111-4111-8111-111111111111', 'combatos-operator-2026');

update public.profiles
set assigned_cartridge = 'combatos-foundation-2026',
    display_name = 'Local Dev'
where id = '11111111-1111-4111-8111-111111111111';

update public.profiles
set display_name = 'Local No Programme'
where id = '22222222-2222-4222-8222-222222222222';
