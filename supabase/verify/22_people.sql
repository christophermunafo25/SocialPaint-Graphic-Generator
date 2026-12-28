-- People and their companies (0006, 0028). Adding someone to a company,
-- changing their role and removing them are for that company's admins, and
-- anyone can leave. You list the companies you are in and change the ones you
-- run. You read your own name and email, and an admin reads those of everyone
-- in the company they run. Your notifications are yours to change. Against
-- the real policies, applied from the real migrations.
--
-- An UPDATE or DELETE with no WHERE and no RETURNING reads no column, so
-- Postgres holds it to that command's own policy; with a WHERE the select
-- policy has a say too, and could be the one that stops it. So the writes that
-- have to come to nothing carry no filter, and the rows they reach are
-- counted: none for a member, and only their own for another company's admin.
--
-- Seeds its own companies, like 50_generate_threads.sql. assert_that,
-- is_refused and rows_reached come from 20_checks.sql.

\set ON_ERROR_STOP on
\pset pager off

insert into auth.users (id, email) values
  ('aa220000-0000-4000-8000-00000000000a', 'people-admin-a@example.com'),
  ('aa220000-0000-4000-8000-00000000000b', 'people-member-a@example.com'),
  ('bb220000-0000-4000-8000-00000000000a', 'people-admin-b@example.com'),
  -- A member of A who runs C. An update is held to two rules, one for the row
  -- as it was and one for the row as it would be, and this is who gets by if
  -- either of them asks for less than an admin.
  ('ab220000-0000-4000-8000-00000000000a', 'people-both@example.com'),
  -- An account and no company, which is all that signing up gives anyone.
  ('dd220000-0000-4000-8000-00000000000a', 'people-newcomer@example.com');

insert into companies (id, name, slug) values
  ('ca220000-0000-4000-8000-00000000000a', 'People A', 'people-a'),
  ('cb220000-0000-4000-8000-00000000000b', 'People B', 'people-b'),
  ('cc220000-0000-4000-8000-00000000000c', 'People C', 'people-c');

insert into memberships (user_id, company_id, role) values
  ('aa220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'admin'),
  ('aa220000-0000-4000-8000-00000000000b', 'ca220000-0000-4000-8000-00000000000a', 'member'),
  ('bb220000-0000-4000-8000-00000000000a', 'cb220000-0000-4000-8000-00000000000b', 'admin'),
  ('ab220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'member'),
  ('ab220000-0000-4000-8000-00000000000a', 'cc220000-0000-4000-8000-00000000000c', 'admin');

insert into user_notification_prefs (user_id) values
  ('aa220000-0000-4000-8000-00000000000b'),
  ('bb220000-0000-4000-8000-00000000000a');

\echo ''
\echo '=== PEOPLE: JOINING A COMPANY ==='

set role authenticated;
set request.jwt.claim.sub = 'dd220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone with an account can''t make themselves an admin of a company',
    is_refused($q$
      insert into memberships (user_id, company_id, role) values
        ('dd220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'admin')$q$));
  perform assert_that('someone with an account can''t join a company as a member',
    is_refused($q$
      insert into memberships (user_id, company_id, role) values
        ('dd220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'member')$q$));
end $$;

set request.jwt.claim.sub = 'bb220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin can''t make themselves an admin of this one',
    is_refused($q$
      insert into memberships (user_id, company_id, role) values
        ('bb220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'admin')$q$));
end $$;

set request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member can''t add anyone to their company',
    is_refused($q$
      insert into memberships (user_id, company_id, role) values
        ('dd220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'member')$q$));
end $$;

\echo ''
\echo '=== PEOPLE: CHANGING A ROLE ==='

do $$
begin
  perform assert_that('a member changes no one''s role, their own included',
    rows_reached($q$update memberships set role = 'admin'$q$) = 0);
end $$;

-- An admin where they stand, so a membership they could move would take that
-- role with it.
set request.jwt.claim.sub = 'bb220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin changes roles in their own company alone',
    rows_reached($q$update memberships set role = 'admin'$q$) = 1);
  perform assert_that('another company''s admin can''t move their own membership into this one',
    is_refused($q$
      update memberships set company_id = 'ca220000-0000-4000-8000-00000000000a'$q$));
end $$;

set request.jwt.claim.sub = 'ab220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('a member who runs another company changes roles in that one alone',
    rows_reached($q$update memberships set role = 'admin'$q$) = 1);
  perform assert_that('a member who runs another company can''t move an admin into this one',
    is_refused($q$
      update memberships set company_id = 'ca220000-0000-4000-8000-00000000000a',
                             user_id = 'dd220000-0000-4000-8000-00000000000a'$q$));
end $$;

\echo ''
\echo '=== PEOPLE: LEAVING AND BEING REMOVED ==='

-- Rolled back, so everyone is still there for what follows.
begin;
set local request.jwt.claim.sub = 'dd220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in no company removes no one',
    rows_reached('delete from memberships') = 0);
end $$;
set local request.jwt.claim.sub = 'bb220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin removes people from their own company alone',
    rows_reached('delete from memberships') = 1);
end $$;
set local request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member can leave, and takes no one with them',
    rows_reached('delete from memberships') = 1);
end $$;
rollback;

\echo ''
\echo '=== PEOPLE: WHAT THE ADMIN CAN DO ==='

begin;
set local request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin adds a person',
    rows_reached($q$
      insert into memberships (user_id, company_id, role) values
        ('dd220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'member')$q$) = 1);
  perform assert_that('an admin changes a person''s role',
    rows_reached($q$
      update memberships set role = 'admin'
       where user_id = 'dd220000-0000-4000-8000-00000000000a'$q$) = 1);
  perform assert_that('an admin removes a person',
    rows_reached($q$
      delete from memberships
       where user_id = 'dd220000-0000-4000-8000-00000000000a'$q$) = 1);
end $$;
rollback;

\echo ''
\echo '=== PEOPLE: THE COMPANIES THEY ARE IN ==='

set request.jwt.claim.sub = 'dd220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in no company lists no company',
    (select count(*) from companies) = 0);
end $$;

set request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member lists their own company',
    (select array_agg(slug) from companies) = array['people-a']);
end $$;

set request.jwt.claim.sub = 'bb220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin lists their own company alone',
    (select array_agg(slug) from companies) = array['people-b']);
  perform assert_that('another company''s admin changes their own company alone',
    rows_reached($q$update companies set name = 'Renamed'$q$) = 1);
end $$;

\echo ''
\echo '=== PEOPLE: WHOSE NAMES THEY READ ==='

set request.jwt.claim.sub = 'dd220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in no company reads no name or email but their own',
    (select array_agg(email) from users) = array['people-newcomer@example.com']);
end $$;

-- The names a person reads follow the memberships they read (0056), and a
-- member reads no membership but their own.
set request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member reads their own membership alone',
    (select array_agg(user_id) from memberships)
      = array['aa220000-0000-4000-8000-00000000000b'::uuid]);
  perform assert_that('a member reads their own name and email, not their colleagues''',
    (select array_agg(email) from users) = array['people-member-a@example.com']);
end $$;

set request.jwt.claim.sub = 'bb220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin reads their own company''s memberships alone',
    (select array_agg(user_id) from memberships)
      = array['bb220000-0000-4000-8000-00000000000a'::uuid]);
  perform assert_that('another company''s admin reads their own people''s names and emails alone',
    (select array_agg(email) from users) = array['people-admin-b@example.com']);
end $$;

set request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin reads the names and emails of everyone in their company',
    (select array_agg(email order by email) from users)
      = array['people-admin-a@example.com', 'people-both@example.com', 'people-member-a@example.com']);
end $$;

\echo ''
\echo '=== PEOPLE: NOTIFICATIONS ==='

do $$
begin
  perform assert_that('an admin changes none of their members'' notifications',
    rows_reached('update user_notification_prefs set weekly_digest = false') = 0);
end $$;

set request.jwt.claim.sub = 'bb220000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in another company changes their own notifications alone',
    rows_reached('update user_notification_prefs set weekly_digest = false') = 1);
  perform assert_that('no one can make their notification choices someone else''s',
    is_refused($q$
      update user_notification_prefs set user_id = 'aa220000-0000-4000-8000-00000000000a'$q$));
end $$;

set request.jwt.claim.sub = 'aa220000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a person changes their own notifications',
    rows_reached($q$
      update user_notification_prefs set link_expiring = false
       where user_id = 'aa220000-0000-4000-8000-00000000000b'$q$) = 1);
end $$;
reset role;
reset request.jwt.claim.sub;

\echo ''
\echo '=== PEOPLE: ANON ==='

set role anon;
do $$
begin
  perform assert_that('anon reads no memberships', (select count(*) from memberships) = 0);
  perform assert_that('anon adds no one to a company',
    is_refused($q$
      insert into memberships (user_id, company_id, role) values
        ('dd220000-0000-4000-8000-00000000000a', 'ca220000-0000-4000-8000-00000000000a', 'admin')$q$));
  perform assert_that('anon changes no one''s role',
    rows_reached($q$update memberships set role = 'admin'$q$) = 0);
  perform assert_that('anon removes no one', rows_reached('delete from memberships') = 0);

  perform assert_that('anon changes no company',
    rows_reached($q$update companies set name = 'Renamed'$q$) = 0);

  perform assert_that('anon reads no names or emails', (select count(*) from users) = 0);
  perform assert_that('anon changes no one''s name',
    rows_reached($q$update users set name = 'Renamed'$q$) = 0);

  perform assert_that('anon reads no one''s notifications',
    (select count(*) from user_notification_prefs) = 0);
  perform assert_that('anon sets no one''s notifications',
    is_refused($q$
      insert into user_notification_prefs (user_id) values
        ('aa220000-0000-4000-8000-00000000000a')$q$));
  perform assert_that('anon changes no one''s notifications',
    rows_reached('update user_notification_prefs set weekly_digest = false') = 0);
end $$;
reset role;
