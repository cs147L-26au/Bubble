-- Bubble database schema (Supabase / Postgres).
-- Run once: Supabase dashboard → SQL Editor → paste this file → Run.
-- Every table has row-level security, so each signed-in user can only read and write their own rows.

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text,
  email       text,
  onboarded   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.settings (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  blocked_app_ids      text[]  not null default '{}',
  allowed_app_ids      text[]  not null default '{}',
  allowed_contact_ids  text[]  not null default '{}',
  focus_blocks         jsonb   not null default '[]',   -- [{id, days:[0-6], startMinute, endMinute}]
  use_calendar         boolean not null default false,
  blocking_enabled     boolean not null default true,
  calendar_ids         text[]  not null default '{}',
  updated_at           timestamptz not null default now()
);

create table if not exists public.ducks (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  connection  text    not null default 'unpaired' check (connection in ('unpaired', 'pairing', 'paired')),
  coins       integer not null default 70 check (coins >= 0),
  owned       text[]  not null default '{}',
  wearing     jsonb   not null default '{}',             -- {background, hat, outfit, accessory}
  updated_at  timestamptz not null default now()
);

create table if not exists public.sessions (
  id                  text primary key,                  -- made on the phone, so retries never duplicate
  user_id             uuid not null references auth.users(id) on delete cascade,
  start_at            timestamptz not null,
  end_at              timestamptz not null,
  planned_minutes     integer not null check (planned_minutes >= 0),
  focused_minutes     integer not null check (focused_minutes >= 0),
  distracted_minutes  integer not null default 0 check (distracted_minutes >= 0),
  created_at          timestamptz not null default now()
);
create index if not exists sessions_user_start on public.sessions (user_id, start_at);

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.ducks    enable row level security;
alter table public.sessions enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own duck" on public.ducks;
create policy "own duck" on public.ducks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- New Supabase projects require explicit grants for Data API access.
grant select, insert, update on table public.profiles, public.settings, public.ducks, public.sessions to authenticated;
