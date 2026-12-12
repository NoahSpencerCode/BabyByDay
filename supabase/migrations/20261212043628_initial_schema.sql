-- BabyByDay schema: a profile per user (when the app last saw them) and their
-- pregnancies.
--
-- Accounts are optional. The app starts with a Supabase anonymous session;
-- anonymous users get the "authenticated" role (with is_anonymous = true in
-- their JWT), so the policies below cover them too. Linking an email later
-- keeps the same auth.users row, and with it all of their data.
--
-- Pregnancy dates are plain calendar dates, never timestamps. The app works
-- out the week and day from due_date and the device's local date
-- (src/features/pregnancy/dating.ts), and keeps how the due date was found
-- (dating_method, dating_date, cycle_length) so it can show or redo it.

-- ---------------------------------------------------------------------------
-- Profiles: one row per user, created by touch_last_seen().
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  last_seen date,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Pregnancies: past ones can be kept, but only one is active at a time.
-- ---------------------------------------------------------------------------

create table public.pregnancies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- What the family calls the baby. Stored trimmed (see the trigger below).
  nickname text check (
    nickname is null or (char_length(nickname) between 1 and 40 and nickname = btrim(nickname, E' \t\r\n'))
  ),
  -- How the due date was found (DatingMethod in dating.ts) and the date that
  -- was entered for it: the due date itself, the first day of the last
  -- period, the day of conception, or the day of an IVF embryo transfer.
  dating_method text not null
    check (dating_method in ('due_date', 'lmp', 'conception', 'ivf_day3', 'ivf_day5')),
  dating_date date not null,
  -- Usual cycle length in days; only the 'lmp' method uses it.
  cycle_length smallint not null default 28 check (cycle_length between 21 and 45),
  due_date date not null,
  region text not null default 'us' check (region in ('us', 'uk', 'other')),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  -- Who is following the pregnancy; null until they say.
  role text check (role in ('mom', 'partner', 'family', 'other')),
  status text not null default 'active' check (status in ('active', 'born', 'loss', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pregnancies_user_idx on public.pregnancies (user_id);

-- One active pregnancy per user, and any number of past ones.
create unique index pregnancies_one_active_per_user_idx
  on public.pregnancies (user_id) where status = 'active';

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger pregnancies_set_updated_at
  before update on public.pregnancies
  for each row execute function public.set_updated_at();

-- Trims nicknames, and stores a blank one as no nickname.
create function public.trim_pregnancy_nickname()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nickname := nullif(btrim(new.nickname, E' \t\r\n'), '');
  return new;
end;
$$;

create trigger pregnancies_trim_nickname
  before insert or update of nickname on public.pregnancies
  for each row execute function public.trim_pregnancy_nickname();

-- ---------------------------------------------------------------------------
-- Row Level Security: people see and change only their own rows.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.pregnancies enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own profile"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own pregnancies"
  on public.pregnancies for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own pregnancies"
  on public.pregnancies for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own pregnancies"
  on public.pregnancies for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own pregnancies"
  on public.pregnancies for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Requests without a session (the bare publishable key) get nothing at all.
revoke all on table public.profiles, public.pregnancies from anon;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Records that the caller opened the app today (UTC), creating their profile
-- the first time. A second call on the same day writes nothing. The cleanup
-- job below uses last_seen to tell abandoned accounts from quiet ones.
create function public.touch_last_seen()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'You need to be signed in' using errcode = '42501';
  end if;
  insert into public.profiles as p (user_id, last_seen)
  values (me, current_date)
  on conflict (user_id) do update
    set last_seen = excluded.last_seen
    where p.last_seen is distinct from excluded.last_seen;
end;
$$;

-- Lets someone permanently delete their account and everything in it (App
-- Store guideline 5.1.1(v)), anonymous accounts included. Runs with elevated
-- rights, so it only ever touches the caller's own row; profiles and
-- pregnancies cascade.
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'You need to be signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.touch_last_seen() from public, anon;
revoke all on function public.delete_account() from public, anon;

grant execute on function public.touch_last_seen() to authenticated;
grant execute on function public.delete_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Monthly cleanup of abandoned anonymous accounts.
--
-- An anonymous account can't be signed back into once its session is lost,
-- so abandoned ones would pile up. On the 1st of each month, anonymous users
-- created more than 13 months ago who haven't been seen for 13 months are
-- deleted, with everything they saved (it cascades).
--
-- Never by creation date alone: a user is kept if profiles.last_seen is
-- within 13 months, and also if they signed in or refreshed a session in that
-- time, so someone whose app never reached touch_last_seen is safe too.
--
-- Supabase preloads pg_cron (cron.database_name = 'postgres'), locally and
-- hosted, so a migration can enable it; Supabase's issue_pg_cron_access event
-- trigger then grants postgres the cron schema. Jobs run as the role that
-- scheduled them: postgres.
-- ---------------------------------------------------------------------------

create extension if not exists pg_cron with schema pg_catalog;

-- Not exposed through the Data API, which serves only public and graphql_public.
create schema if not exists private;

-- Returns how many users it deleted.
create function private.delete_abandoned_anonymous_users()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - interval '13 months';
  deleted integer;
begin
  delete from auth.users u
   where u.is_anonymous
     and u.created_at < cutoff
     and not exists (
       select 1 from public.profiles p
        where p.user_id = u.id and p.last_seen >= cutoff::date
     )
     and coalesce(u.last_sign_in_at, u.created_at) < cutoff
     and not exists (
       select 1 from auth.sessions s
        where s.user_id = u.id
          and greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc') >= cutoff
     );
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

revoke all on function private.delete_abandoned_anonymous_users() from public;

select cron.schedule(
  'delete-abandoned-anonymous-users',
  '17 4 1 * *', -- 04:17 UTC on the 1st of every month
  'select private.delete_abandoned_anonymous_users()'
);
