-- Database tests: run with `npm run db:test` (supabase test db).
-- Covers Row Level Security and two-user isolation, one active pregnancy per
-- user, check constraints, anonymous users, touch_last_seen, delete_account
-- and the monthly cleanup of abandoned anonymous accounts. Everything runs in
-- a transaction and rolls back.

begin;
create extension if not exists pgtap with schema extensions;

select plan(72);

-- A and B signed up with an email; C is anonymous.
insert into auth.users (id, email, aud, role, instance_id, is_anonymous)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.dev', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', false),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@test.dev', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', false),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true);

create function pg_temp.act_as(uid uuid, anonymous boolean default false) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', anonymous)::text, true);
  set local role authenticated;
$$;

-- ---------------------------------------------------------------- schema
select is(
  array(select c.relname::text from pg_class c
         where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
         order by 1),
  '{}'::text[],
  'Row Level Security is on for every table in public');
select policies_are('public', 'profiles', array[
  'Users can read their own profile', 'Users can create their own profile',
  'Users can update their own profile', 'Users can delete their own profile']::name[],
  'profiles has one own-row policy per command');
select policies_are('public', 'pregnancies', array[
  'Users can read their own pregnancies', 'Users can add their own pregnancies',
  'Users can update their own pregnancies', 'Users can delete their own pregnancies']::name[],
  'pregnancies has one own-row policy per command');
select is((select count(*)::int from pg_policies where schemaname = 'public' and roles <> '{authenticated}'), 0,
  'every policy is for signed-in users only (anonymous sessions use that role too)');
select ok(
  not has_table_privilege('anon', 'public.profiles', 'select, insert, update, delete, truncate, references, trigger')
  and not has_table_privilege('anon', 'public.pregnancies', 'select, insert, update, delete, truncate, references, trigger'),
  'the anon role has no privileges on either table');
select ok(
  not has_function_privilege('anon', 'public.touch_last_seen()', 'execute')
  and not has_function_privilege('anon', 'public.delete_account()', 'execute')
  and has_function_privilege('authenticated', 'public.touch_last_seen()', 'execute')
  and has_function_privilege('authenticated', 'public.delete_account()', 'execute'),
  'only signed-in users can call touch_last_seen and delete_account');

-- ---------------------------------------------------------------- pregnancies
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select lives_ok(
  $$ insert into public.pregnancies (id, nickname, dating_method, dating_date, due_date)
     values ('a1111111-1111-4111-8111-111111111111', '  Peanut  ', 'lmp', '2026-09-01', '2027-06-08') $$,
  'A can add a pregnancy');
select is(
  (select format('%s|%s|%s|%s|%s|%s|%s', user_id, nickname, cycle_length, region, units, status, coalesce(role, 'none'))
     from public.pregnancies where id = 'a1111111-1111-4111-8111-111111111111'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa|Peanut|28|us|metric|active|none',
  'it belongs to A, the nickname is trimmed, and the defaults apply');

-- One active pregnancy per user.
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date) values ('due_date', '2027-08-01', '2027-08-01') $$,
  '23505', null, 'a second active pregnancy is refused');
select lives_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status) values ('due_date', '2025-03-01', '2025-03-01', 'born') $$,
  'past pregnancies can be kept alongside the active one');
update public.pregnancies set status = 'ended' where id = 'a1111111-1111-4111-8111-111111111111';
select lives_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date) values ('ivf_day5', '2026-11-20', '2027-08-08') $$,
  'once a pregnancy is no longer active, a new one can be');

-- updated_at
insert into public.pregnancies (id, dating_method, dating_date, due_date, status, created_at, updated_at)
values ('a3333333-3333-4333-8333-333333333333', 'due_date', '2024-05-01', '2024-05-01', 'born',
        now() - interval '2 years', now() - interval '2 years');
update public.pregnancies set nickname = 'Bean' where id = 'a3333333-3333-4333-8333-333333333333';
select is((select updated_at from public.pregnancies where id = 'a3333333-3333-4333-8333-333333333333'), now(),
  'updated_at is set on every update');
select is((select created_at from public.pregnancies where id = 'a3333333-3333-4333-8333-333333333333'),
  now() - interval '2 years', 'created_at stays as it was');

-- Check constraints (rows marked 'ended' so the one-active rule stays out of the way).
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status) values ('guess', '2026-01-01', '2026-10-08', 'ended') $$,
  '23514', null, 'dating_method must be one of the five methods');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, cycle_length) values ('lmp', '2026-01-01', '2026-10-01', 'ended', 20) $$,
  '23514', null, 'a cycle shorter than 21 days is refused');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, cycle_length) values ('lmp', '2026-01-01', '2026-10-26', 'ended', 46) $$,
  '23514', null, 'a cycle longer than 45 days is refused');
select lives_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, cycle_length)
     values ('lmp', '2026-01-01', '2026-10-01', 'ended', 21), ('lmp', '2026-01-01', '2026-10-25', 'ended', 45) $$,
  'cycles of 21 and 45 days are fine');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, region) values ('due_date', '2026-01-01', '2026-01-01', 'ended', 'fr') $$,
  '23514', null, 'region must be us, uk or other');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, units) values ('due_date', '2026-01-01', '2026-01-01', 'ended', 'stones') $$,
  '23514', null, 'units must be metric or imperial');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, role) values ('due_date', '2026-01-01', '2026-01-01', 'ended', 'grandpa') $$,
  '23514', null, 'role must be mom, partner, family or other');
select lives_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status, role, region, units)
     values ('due_date', '2026-01-01', '2026-01-01', 'ended', 'partner', 'uk', 'imperial') $$,
  'a valid role, region and units are fine');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status) values ('due_date', '2026-01-01', '2026-01-01', 'paused') $$,
  '23514', null, 'status must be active, born, loss or ended');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status) values ('due_date', null, '2026-01-01', 'ended') $$,
  '23502', null, 'dating_date is required');
select throws_ok(
  $$ insert into public.pregnancies (dating_method, dating_date, due_date, status) values ('due_date', '2026-01-01', null, 'ended') $$,
  '23502', null, 'due_date is required');
select throws_ok(
  format($$ insert into public.pregnancies (dating_method, dating_date, due_date, status, nickname) values ('due_date', '2026-01-01', '2026-01-01', 'ended', %L) $$,
         repeat('x', 41)),
  '23514', null, 'a nickname over 40 characters is refused');
insert into public.pregnancies (id, dating_method, dating_date, due_date, status, nickname)
values ('a4444444-4444-4444-8444-444444444444', 'due_date', '2026-01-01', '2026-01-01', 'ended', '  ' || repeat('x', 40) || E'\t'),
       ('a5555555-5555-4555-8555-555555555555', 'due_date', '2026-01-01', '2026-01-01', 'ended', '   ');
select is((select char_length(nickname) from public.pregnancies where id = 'a4444444-4444-4444-8444-444444444444'), 40,
  'a 40-character nickname fits, once the space around it is trimmed');
select is((select nickname from public.pregnancies where id = 'a5555555-5555-4555-8555-555555555555'), null,
  'a blank nickname is stored as no nickname');

reset role;
alter table public.pregnancies disable trigger pregnancies_trim_nickname;
select throws_ok(
  $$ insert into public.pregnancies (user_id, dating_method, dating_date, due_date, status, nickname)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'due_date', '2026-01-01', '2026-01-01', 'ended', ' Bean ') $$,
  '23514', null, 'the table itself refuses an untrimmed nickname, trigger or not');
alter table public.pregnancies enable trigger pregnancies_trim_nickname;

-- ---------------------------------------------------------------- touch_last_seen
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

select lives_ok($$ select public.touch_last_seen() $$, 'A can record a visit');
select is((select last_seen from public.profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), current_date,
  'the first visit creates the profile with today''s date');
update public.profiles set last_seen = current_date - 3;
select public.touch_last_seen();
select is((select last_seen from public.profiles), current_date, 'a visit on a later day moves last_seen forward');
select set_config('test.ctid', (select ctid::text from public.profiles), true);
select public.touch_last_seen();
select is((select ctid::text from public.profiles), current_setting('test.ctid'),
  'a second visit on the same day writes nothing');

select set_config('test.a_pregnancies', (select count(*)::text from public.pregnancies), true);

-- ---------------------------------------------------------------- isolation
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

select lives_ok(
  $$ insert into public.pregnancies (id, dating_method, dating_date, due_date)
     values ('b1111111-1111-4111-8111-111111111111', 'conception', '2026-10-01', '2027-06-24') $$,
  'B can have an active pregnancy while A has one too');
select is((select count(*)::int from public.pregnancies), 1, 'B sees only B''s own pregnancy');
with changed as (update public.pregnancies set nickname = 'hacked' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning 1)
select is(count(*)::int, 0, 'B cannot update A''s pregnancies') from changed;
with gone as (delete from public.pregnancies where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning 1)
select is(count(*)::int, 0, 'B cannot delete A''s pregnancies') from gone;
select throws_ok(
  $$ insert into public.pregnancies (user_id, dating_method, dating_date, due_date, status)
     values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'due_date', '2027-01-01', '2027-01-01', 'ended') $$,
  '42501', null, 'B cannot add a pregnancy for A');
select throws_ok(
  $$ update public.pregnancies set user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' where id = 'b1111111-1111-4111-8111-111111111111' $$,
  '42501', null, 'B cannot hand a pregnancy over to A');
select is((select count(*)::int from public.profiles), 0, 'B cannot see A''s profile');
with changed as (update public.profiles set last_seen = '2000-01-01' returning 1)
select is(count(*)::int, 0, 'B cannot change A''s last_seen') from changed;
with gone as (delete from public.profiles returning 1)
select is(count(*)::int, 0, 'B cannot delete A''s profile') from gone;
select throws_ok(
  $$ insert into public.profiles (user_id, last_seen) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2000-01-01') $$,
  '42501', null, 'B cannot write a profile for A');

reset role;
select is((select count(*)::text from public.pregnancies where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  current_setting('test.a_pregnancies'), 'all of A''s pregnancies are still there');
select is((select count(*)::int from public.pregnancies where nickname = 'hacked'), 0, 'none of them were renamed');
select is((select last_seen from public.profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), current_date,
  'A''s profile is untouched');

-- ---------------------------------------------------------------- anonymous users
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc', true);

select is(auth.jwt() ->> 'is_anonymous', 'true', 'C is signed in anonymously');
select lives_ok(
  $$ insert into public.pregnancies (nickname, dating_method, dating_date, due_date) values ('Sprout', 'due_date', '2027-05-01', '2027-05-01') $$,
  'an anonymous user can add a pregnancy');
select is((select array_agg(format('%s %s', user_id, nickname)) from public.pregnancies),
  array['cccccccc-cccc-4ccc-8ccc-cccccccccccc Sprout'], 'and reads back only their own');
with changed as (update public.pregnancies set units = 'imperial' returning 1)
select is(count(*)::int, 1, 'and can update it') from changed;
select lives_ok($$ select public.touch_last_seen() $$, 'an anonymous user can record a visit');
select is((select last_seen from public.profiles), current_date, 'and read their own profile');

-- ---------------------------------------------------------------- signed out
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.pregnancies $$, '42501', null, 'signed-out requests cannot read pregnancies');
select throws_ok($$ select count(*) from public.profiles $$, '42501', null, 'or profiles');
select throws_ok($$ select public.touch_last_seen() $$, '42501', null, 'or call touch_last_seen');
select throws_ok($$ select public.delete_account() $$, '42501', null, 'or call delete_account');
reset role;

select set_config('request.jwt.claims', '{"role": "authenticated"}', true);
set local role authenticated;
select throws_ok($$ select public.touch_last_seen() $$, '42501', 'You need to be signed in',
  'touch_last_seen needs a user');
select throws_ok($$ select public.delete_account() $$, '42501', 'You need to be signed in',
  'delete_account needs a user');
reset role;

-- ---------------------------------------------------------------- delete_account
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select lives_ok($$ select public.delete_account() $$, 'A can delete their account');
reset role;
select is((select count(*)::int from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0, 'A''s user is gone');
select is((select count(*)::int from public.profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0,
  'so is A''s profile');
select is((select count(*)::int from public.pregnancies where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0,
  'and every one of A''s pregnancies');
select is((select count(*)::int from public.pregnancies where user_id in
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')), 2,
  'other people''s pregnancies are untouched');

select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc', true);
select lives_ok($$ select public.delete_account() $$, 'an anonymous user can delete their account too');
reset role;
select is(
  (select count(*)::int from auth.users where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')
  + (select count(*)::int from public.profiles where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc')
  + (select count(*)::int from public.pregnancies where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  0, 'with everything in it');

-- ---------------------------------------------------------------- cleanup job
select has_extension('pg_catalog'::name, 'pg_cron'::name, 'pg_cron is enabled');
select is(
  (select format('%s | %s | %s', schedule, command, username) from cron.job where jobname = 'delete-abandoned-anonymous-users'),
  '17 4 1 * * | select private.delete_abandoned_anonymous_users() | postgres',
  'the cleanup runs on the 1st of every month, as postgres');
select ok(
  not has_schema_privilege('anon', 'private', 'usage')
  and not has_schema_privilege('authenticated', 'private', 'usage')
  and not has_function_privilege('authenticated', 'private.delete_abandoned_anonymous_users()', 'execute'),
  'the cleanup can''t be run through the API');

-- d1, d2: abandoned. e1-e5: each kept for a different reason.
insert into auth.users (id, email, aud, role, instance_id, is_anonymous, created_at, last_sign_in_at)
values
  ('d1111111-1111-4111-8111-111111111111', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true,
   now() - interval '14 months', now() - interval '14 months'),
  ('d2222222-2222-4222-8222-222222222222', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true,
   now() - interval '20 months', null),
  ('e1111111-1111-4111-8111-111111111111', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true,
   now() - interval '2 years', now() - interval '2 years'),
  ('e2222222-2222-4222-8222-222222222222', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true,
   now() - interval '14 months', now() - interval '14 months'),
  ('e3333333-3333-4333-8333-333333333333', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true,
   now() - interval '13 months' + interval '1 day', now() - interval '13 months' + interval '1 day'),
  ('e4444444-4444-4444-8444-444444444444', 'linked@test.dev', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', false,
   now() - interval '3 years', now() - interval '3 years'),
  ('e5555555-5555-4555-8555-555555555555', null, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', true,
   now() - interval '14 months', now() - interval '14 months');
insert into public.profiles (user_id, last_seen)
values
  ('d1111111-1111-4111-8111-111111111111', (now() - interval '14 months')::date), -- not seen for 14 months
  ('e1111111-1111-4111-8111-111111111111', current_date - 1),                     -- old account, seen yesterday
  ('e4444444-4444-4444-8444-444444444444', (now() - interval '2 years')::date),   -- quiet, but linked to an email
  ('e5555555-5555-4555-8555-555555555555', (now() - interval '13 months')::date); -- seen exactly 13 months ago
insert into public.pregnancies (user_id, dating_method, dating_date, due_date)
values ('d1111111-1111-4111-8111-111111111111', 'due_date', '2025-10-01', '2025-10-01');
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at)
values
  (gen_random_uuid(), 'd1111111-1111-4111-8111-111111111111', now() - interval '14 months', now() - interval '14 months',
   (now() - interval '14 months') at time zone 'utc'),
  -- e2 never reached touch_last_seen, but refreshed a session last week.
  (gen_random_uuid(), 'e2222222-2222-4222-8222-222222222222', now() - interval '14 months', now() - interval '7 days',
   (now() - interval '7 days') at time zone 'utc');

select is(private.delete_abandoned_anonymous_users(), 2, 'the cleanup deletes the two abandoned anonymous users');
select is(
  -- Only this test's own users (d1111111-…, e2222222-…), not any left in a local database.
  array(select id::text from auth.users where id::text ~ '^[de]([1-9])\1{6}-' order by 1),
  array['e1111111-1111-4111-8111-111111111111', 'e2222222-2222-4222-8222-222222222222', 'e3333333-3333-4333-8333-333333333333',
        'e4444444-4444-4444-8444-444444444444', 'e5555555-5555-4555-8555-555555555555'],
  'and never goes by creation date alone: recent visits, sessions, newer accounts and emails are kept');
select is((select count(*)::int from public.pregnancies where user_id = 'd1111111-1111-4111-8111-111111111111'), 0,
  'an abandoned account''s pregnancies go with it');
select ok(exists (select 1 from auth.users where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 'today''s users are untouched');
select is(private.delete_abandoned_anonymous_users(), 0, 'a second run finds nothing more to delete');

select * from finish();
rollback;
