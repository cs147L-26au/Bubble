-- Bubble: duck health history + physical duck backend (run after schema.sql).
-- Supabase dashboard → SQL Editor → paste this file → Run. Safe to run again.
--
--   health_days   one row per user per day: the duck's score and what made it (replaces the hard-coded numbers)
--   duck_devices  each physical duck: its id, who it is paired to, battery, last seen
--   duck_secrets  sha256 of each duck's secret (no app access at all; only claim_duck() and the Edge Function read it)
--   duck_signals  everything the duck (or the phone) reports: phone docked/undocked, button, squeeze, heartbeat,
--                 blocked-app opens. The app listens to new rows in realtime.
--   claim_duck()  pairs a physical duck to the signed-in user (needs the code printed on the duck)
--   seed_demo_history()  fills the signed-in user's account with 3 weeks of sample history for demos

create extension if not exists pgcrypto with schema extensions;

-- ───────────── health history ─────────────
create table if not exists public.health_days (
  user_id                 uuid not null references auth.users(id) on delete cascade,
  day                     date not null,                 -- the user's local calendar day
  score                   integer not null check (score between 0 and 100),
  focus                   integer not null check (focus between 0 and 100),
  rest                    integer not null check (rest between 0 and 100),
  streak_days             integer not null default 0 check (streak_days >= 0),
  mood                    text not null check (mood in ('healthy', 'okay', 'sick')),
  focused_minutes         integer not null default 0 check (focused_minutes >= 0),
  longest_stretch_minutes integer not null default 0 check (longest_stretch_minutes >= 0),
  blocked_opens           integer not null default 0 check (blocked_opens >= 0),
  sleep_minutes           integer check (sleep_minutes >= 0),       -- null = no duck data that night
  breaks                  integer check (breaks >= 0),              -- null = no duck data
  late_phone_minutes      integer check (late_phone_minutes >= 0),  -- null = no duck data
  updated_at              timestamptz not null default now(),
  primary key (user_id, day)
);

-- ───────────── physical ducks ─────────────
create table if not exists public.duck_devices (
  id            text primary key check (id ~ '^[a-z0-9-]{3,40}$'),   -- e.g. 'duck-001', burned into the firmware
  user_id       uuid references auth.users(id) on delete set null, -- null until someone pairs it
  name          text not null default 'Duck',
  firmware      text,
  battery       integer check (battery between 0 and 100),
  last_seen_at  timestamptz,
  paired_at     timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists public.duck_secrets (
  device_id     text primary key references public.duck_devices(id) on delete cascade,
  secret_hash   text not null                                      -- sha256 hex of the duck's secret; the duck keeps the secret
);

create table if not exists public.duck_signals (
  id           bigint generated always as identity primary key,
  client_id    text unique,                       -- made by the sender, so retries never duplicate
  user_id      uuid not null references auth.users(id) on delete cascade,
  device_id    text references public.duck_devices(id) on delete set null,
  source       text not null check (source in ('duck', 'phone')),
  type         text not null check (type in ('phone_docked', 'phone_undocked', 'button', 'squeeze', 'heartbeat', 'blocked_app_open')),
  value        jsonb not null default '{}',
  occurred_at  timestamptz not null,
  received_at  timestamptz not null default now()
);
create index if not exists duck_signals_user_time on public.duck_signals (user_id, occurred_at);
create index if not exists duck_signals_device on public.duck_signals (device_id);
create index if not exists duck_devices_user on public.duck_devices (user_id);

-- ───────────── row-level security ─────────────
alter table public.health_days  enable row level security;
alter table public.duck_devices enable row level security;
alter table public.duck_signals enable row level security;
alter table public.duck_secrets enable row level security;   -- no policies: nobody but the service role reads it

drop policy if exists "own health" on public.health_days;
create policy "own health" on public.health_days for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Users see and rename their own ducks. Pairing goes through claim_duck(); the duck itself writes via the
-- duck-signal Edge Function with the service role, so there is no insert policy for devices.
drop policy if exists "see own ducks" on public.duck_devices;
create policy "see own ducks" on public.duck_devices for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "rename own ducks" on public.duck_devices;
create policy "rename own ducks" on public.duck_devices for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Users read all their signals; the phone may only add phone-sourced ones (duck signals come from the Edge Function).
drop policy if exists "read own signals" on public.duck_signals;
create policy "read own signals" on public.duck_signals for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "phone adds own signals" on public.duck_signals;
create policy "phone adds own signals" on public.duck_signals for insert to authenticated
  with check ((select auth.uid()) = user_id and source = 'phone');

revoke all on table public.health_days, public.duck_devices, public.duck_signals from anon;
revoke all on table public.duck_secrets from anon, authenticated;
grant select, insert, update, delete on table public.health_days to authenticated;
grant select (id, user_id, name, firmware, battery, last_seen_at, paired_at, created_at) on table public.duck_devices to authenticated;
grant update (name) on table public.duck_devices to authenticated;
grant select, insert on table public.duck_signals to authenticated;

-- ───────────── pairing ─────────────
-- Pair a duck to the signed-in user. p_code is the secret printed on the duck's sticker.
create or replace function public.claim_duck(p_device_id text, p_code text)
returns public.duck_devices
language plpgsql security definer set search_path = '' as $$
declare
  d public.duck_devices;
  h text;
begin
  if auth.uid() is null then raise exception 'Sign in to pair a duck.'; end if;
  select * into d from public.duck_devices where id = lower(trim(p_device_id)) for update;
  select secret_hash into h from public.duck_secrets where device_id = d.id;
  if d.id is null or h is null or h <> encode(extensions.digest(trim(p_code), 'sha256'), 'hex') then
    raise exception 'That duck ID and code don''t match. Check the sticker under your duck.';
  end if;
  if d.user_id is not null and d.user_id <> auth.uid() then
    raise exception 'This duck is paired to another account. Unpair it there first.';
  end if;
  update public.duck_devices set user_id = auth.uid(), paired_at = coalesce(paired_at, now()) where id = d.id returning * into d;
  return d;
end $$;

create or replace function public.unpair_duck(p_device_id text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.duck_devices set user_id = null, paired_at = null where id = p_device_id and user_id = auth.uid();
end $$;

revoke all on function public.claim_duck(text, text) from public, anon;
revoke all on function public.unpair_duck(text) from public, anon;
grant execute on function public.claim_duck(text, text) to authenticated;
grant execute on function public.unpair_duck(text) to authenticated;

-- ───────────── demo history ─────────────
-- Fills the signed-in user's account with 20 days of believable sessions and duck signals (improving over time,
-- one rest day a week). The app computes health from them like any real data. Ids start with 'demo-'.
create or replace function public.seed_demo_history()
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  d int;
  base timestamptz;
  focused int;
  n int := 0;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  for d in 1..20 loop
    continue when d % 7 = 6;  -- a rest day each week
    base := date_trunc('day', now() - make_interval(days => d)) + interval '10 hours';
    focused := round(120 * (0.5 + 0.45 * (20 - d) / 20.0));
    insert into public.sessions (id, user_id, start_at, end_at, planned_minutes, focused_minutes, distracted_minutes)
    values ('demo-' || me || '-' || d, me, base, base + interval '120 minutes', 120, focused, 120 - focused)
    on conflict (id) do nothing;
    -- a night on the duck: docked ~23:30, undocked ~07:00; a blocked-app open on older days
    insert into public.duck_signals (client_id, user_id, source, type, occurred_at)
    values ('demo-dock-' || me || '-' || d, me, 'duck', 'phone_docked', base - interval '10 hours 30 minutes' + make_interval(mins => (d % 4) * 20)),
           ('demo-undock-' || me || '-' || d, me, 'duck', 'phone_undocked', base - interval '3 hours')
    on conflict (client_id) do nothing;
    if d > 7 then
      insert into public.duck_signals (client_id, user_id, source, type, value, occurred_at)
      values ('demo-open-' || me || '-' || d, me, 'phone', 'blocked_app_open', '{"app":"instagram"}', base + interval '40 minutes')
      on conflict (client_id) do nothing;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.seed_demo_history() from public, anon;
grant execute on function public.seed_demo_history() to authenticated;

-- ───────────── realtime ─────────────
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'duck_signals') then
    alter publication supabase_realtime add table public.duck_signals;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'duck_devices') then
    alter publication supabase_realtime add table public.duck_devices;
  end if;
end $$;

-- ───────────── adding a duck (team only) ─────────────
-- Each physical duck needs a row. Pick an id and a secret, flash both into the firmware, print them on a sticker:
--   insert into public.duck_devices (id) values ('duck-002');
--   insert into public.duck_secrets (device_id, secret_hash)
--   values ('duck-002', encode(extensions.digest('the-secret', 'sha256'), 'hex'));

-- ───────────── pairing by pressing the duck's button ─────────────
-- An unpaired duck that sends a "button" signal is findable for 2 minutes (duck-signal sets last_press_at);
-- the app's "Looking for your duck…" screen finds it and pairs it to the signed-in user.
alter table public.duck_devices add column if not exists last_press_at timestamptz;

create or replace function public.find_pressed_duck()
returns table (id text, name text)
language sql security definer set search_path = '' stable as $$
  select d.id, d.name from public.duck_devices d
  where auth.uid() is not null and d.user_id is null and d.last_press_at > now() - interval '2 minutes'
  order by d.last_press_at desc limit 1;
$$;

create or replace function public.claim_pressed_duck(p_device_id text)
returns public.duck_devices
language plpgsql security definer set search_path = '' as $$
declare d public.duck_devices;
begin
  if auth.uid() is null then raise exception 'Sign in to pair a duck.'; end if;
  update public.duck_devices
     set user_id = auth.uid(), paired_at = now(), last_press_at = null
   where id = p_device_id and user_id is null and last_press_at > now() - interval '3 minutes'
  returning * into d;
  if d.id is null then raise exception 'That duck stopped looking. Press its button and try again.'; end if;
  return d;
end $$;

revoke all on function public.find_pressed_duck() from public, anon;
revoke all on function public.claim_pressed_duck(text) from public, anon;
grant execute on function public.find_pressed_duck() to authenticated;
grant execute on function public.claim_pressed_duck(text) to authenticated;

-- ───────────── Mac tracker (scripts/mac-tracker.mjs) ─────────────
-- Minutes per app / website per day, sent by the tracker signed in as the user. Feeds the Focus score.
create table if not exists public.computer_usage (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,                         -- the user's local calendar day
  app        text not null,                         -- front app, e.g. 'Visual Studio Code', or '(idle)'
  site       text not null default '',              -- website host when the app is a browser, e.g. 'youtube.com'
  category   text not null check (category in ('productive', 'distracting', 'neutral', 'idle')),
  minutes    integer not null default 0 check (minutes >= 0 and minutes <= 1440),
  updated_at timestamptz not null default now(),
  primary key (user_id, day, app, site)
);
alter table public.computer_usage enable row level security;
drop policy if exists "own computer usage" on public.computer_usage;
create policy "own computer usage" on public.computer_usage for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on table public.computer_usage from anon;
grant select, insert, update, delete on table public.computer_usage to authenticated;

alter table public.health_days
  add column if not exists productive_minutes  integer check (productive_minutes >= 0),
  add column if not exists distracting_minutes integer check (distracting_minutes >= 0),
  add column if not exists idle_minutes        integer check (idle_minutes >= 0);

-- ───────────── app blocking: focus_gate (One Sec style) ─────────────
-- The iPhone Shortcut asks the focus-gate Edge Function "is this user focusing?" with a private token, and only then
-- opens Bubble's block screen. The app, the duck's button (duck-signal) and the Mac tracker keep it current.
create table if not exists public.focus_gate (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  token            text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  open_url         text,
  blocked_apps     text[] not null default '{}',
  blocking_enabled boolean not null default true,
  focus_started_at timestamptz,
  focus_until      timestamptz,
  unlocked_until   timestamptz,
  changed_by       text not null default 'app' check (changed_by in ('app', 'duck')),
  updated_at       timestamptz not null default now()
);
alter table public.focus_gate enable row level security;
drop policy if exists "own focus gate" on public.focus_gate;
create policy "own focus gate" on public.focus_gate for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on table public.focus_gate from anon;
grant select, insert, update on table public.focus_gate to authenticated;
