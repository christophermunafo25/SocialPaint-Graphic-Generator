-- The brand (0006): everyone in a company reads its brand kit and its logos,
-- fonts and images, and only its admins change them. Another company reads
-- none of it and changes none of it. Against the real policies, applied from
-- the real migrations.
--
-- The writes that have to come to nothing carry no filter, for the reason
-- 22_people.sql gives.
--
-- Seeds its own companies, like 50_generate_threads.sql. assert_that,
-- is_refused and rows_reached come from 20_checks.sql.

\set ON_ERROR_STOP on
\pset pager off

insert into auth.users (id, email) values
  ('aa260000-0000-4000-8000-00000000000a', 'brand-admin-a@example.com'),
  ('aa260000-0000-4000-8000-00000000000b', 'brand-member-a@example.com'),
  ('bb260000-0000-4000-8000-00000000000a', 'brand-admin-b@example.com');

insert into companies (id, name, slug) values
  ('ca260000-0000-4000-8000-00000000000a', 'Brand A', 'brand-a'),
  ('cb260000-0000-4000-8000-00000000000b', 'Brand B', 'brand-b');

insert into memberships (user_id, company_id, role) values
  ('aa260000-0000-4000-8000-00000000000a', 'ca260000-0000-4000-8000-00000000000a', 'admin'),
  ('aa260000-0000-4000-8000-00000000000b', 'ca260000-0000-4000-8000-00000000000a', 'member'),
  ('bb260000-0000-4000-8000-00000000000a', 'cb260000-0000-4000-8000-00000000000b', 'admin');

insert into brand_kits (company_id) values
  ('ca260000-0000-4000-8000-00000000000a'),
  ('cb260000-0000-4000-8000-00000000000b');

insert into brand_assets (company_id, kind, name, storage_path) values
  ('ca260000-0000-4000-8000-00000000000a', 'logo', 'A logo',
   'ca260000-0000-4000-8000-00000000000a/logo/a.png'),
  ('cb260000-0000-4000-8000-00000000000b', 'logo', 'B logo',
   'cb260000-0000-4000-8000-00000000000b/logo/b.png');

\echo ''
\echo '=== BRAND: A MEMBER READS IT AND CHANGES NOTHING ==='

-- A company has one active kit. The kits planted below are inactive, so that
-- rule is never what stops one.
set role authenticated;
set request.jwt.claim.sub = 'aa260000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member reads their company''s brand kit',
    (select array_agg(company_id) from brand_kits)
      = array['ca260000-0000-4000-8000-00000000000a'::uuid]);
  perform assert_that('a member reads their company''s brand assets',
    (select array_agg(name) from brand_assets) = array['A logo']);

  perform assert_that('a member can''t add a brand kit',
    is_refused($q$
      insert into brand_kits (company_id, is_active) values
        ('ca260000-0000-4000-8000-00000000000a', false)$q$));
  perform assert_that('a member changes no brand kit',
    rows_reached($q$update brand_kits set colors = '[]'$q$) = 0);
  perform assert_that('a member deletes no brand kit',
    rows_reached('delete from brand_kits') = 0);

  perform assert_that('a member can''t add a brand asset',
    is_refused($q$
      insert into brand_assets (company_id, kind, name, storage_path) values
        ('ca260000-0000-4000-8000-00000000000a', 'logo', 'Planted',
         'ca260000-0000-4000-8000-00000000000a/logo/planted.png')$q$));
  perform assert_that('a member changes no brand asset',
    rows_reached($q$update brand_assets set name = 'Renamed'$q$) = 0);
  perform assert_that('a member deletes no brand asset',
    rows_reached('delete from brand_assets') = 0);
end $$;

\echo ''
\echo '=== BRAND: ANOTHER COMPANY''S ADMIN STAYS IN THEIR OWN ==='

-- Rolled back, so every kit and asset is still there for what follows.
begin;
set local request.jwt.claim.sub = 'bb260000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin reads their own brand kit alone',
    (select array_agg(company_id) from brand_kits)
      = array['cb260000-0000-4000-8000-00000000000b'::uuid]);
  perform assert_that('another company''s admin reads their own brand assets alone',
    (select array_agg(name) from brand_assets) = array['B logo']);

  perform assert_that('another company''s admin can''t add a brand kit to this one',
    is_refused($q$
      insert into brand_kits (company_id, is_active) values
        ('ca260000-0000-4000-8000-00000000000a', false)$q$));
  perform assert_that('another company''s admin can''t move their brand kit into this one',
    is_refused($q$
      update brand_kits set company_id = 'ca260000-0000-4000-8000-00000000000a',
                            is_active = false$q$));
  perform assert_that('another company''s admin changes their own brand kit alone',
    rows_reached($q$update brand_kits set colors = '[]'$q$) = 1);
  perform assert_that('another company''s admin deletes their own brand kit alone',
    rows_reached('delete from brand_kits') = 1);

  perform assert_that('another company''s admin can''t add a brand asset to this one',
    is_refused($q$
      insert into brand_assets (company_id, kind, name, storage_path) values
        ('ca260000-0000-4000-8000-00000000000a', 'logo', 'Planted',
         'cb260000-0000-4000-8000-00000000000b/logo/planted.png')$q$));
  perform assert_that('another company''s admin can''t move a brand asset into this one',
    is_refused($q$
      update brand_assets set company_id = 'ca260000-0000-4000-8000-00000000000a'$q$));
  perform assert_that('another company''s admin changes their own brand assets alone',
    rows_reached($q$update brand_assets set name = 'Renamed'$q$) = 1);
  perform assert_that('another company''s admin deletes their own brand assets alone',
    rows_reached('delete from brand_assets') = 1);
end $$;
rollback;

\echo ''
\echo '=== BRAND: WHAT THE ADMIN CAN DO ==='

begin;
set local request.jwt.claim.sub = 'aa260000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin adds a brand kit',
    rows_reached($q$
      insert into brand_kits (id, company_id, is_active) values
        ('5a260000-0000-4000-8000-000000000001', 'ca260000-0000-4000-8000-00000000000a',
         false)$q$) = 1);
  perform assert_that('an admin changes a brand kit',
    rows_reached($q$
      update brand_kits set colors = '[]'
       where id = '5a260000-0000-4000-8000-000000000001'$q$) = 1);
  perform assert_that('an admin deletes a brand kit',
    rows_reached($q$
      delete from brand_kits where id = '5a260000-0000-4000-8000-000000000001'$q$) = 1);

  perform assert_that('an admin adds a brand asset',
    rows_reached($q$
      insert into brand_assets (id, company_id, kind, name, storage_path) values
        ('5a260000-0000-4000-8000-000000000002', 'ca260000-0000-4000-8000-00000000000a',
         'logo', 'A new logo', 'ca260000-0000-4000-8000-00000000000a/logo/new.png')$q$) = 1);
  perform assert_that('an admin changes a brand asset',
    rows_reached($q$
      update brand_assets set name = 'Renamed'
       where id = '5a260000-0000-4000-8000-000000000002'$q$) = 1);
  perform assert_that('an admin deletes a brand asset',
    rows_reached($q$
      delete from brand_assets where id = '5a260000-0000-4000-8000-000000000002'$q$) = 1);
end $$;
rollback;
reset role;
reset request.jwt.claim.sub;

\echo ''
\echo '=== BRAND: ANON ==='

set role anon;
do $$
begin
  perform assert_that('anon reads no brand assets', (select count(*) from brand_assets) = 0);
  perform assert_that('anon adds no brand kit',
    is_refused($q$
      insert into brand_kits (company_id, is_active) values
        ('ca260000-0000-4000-8000-00000000000a', false)$q$));
  perform assert_that('anon changes no brand kit',
    rows_reached($q$update brand_kits set colors = '[]'$q$) = 0);
  perform assert_that('anon deletes no brand kit', rows_reached('delete from brand_kits') = 0);
  perform assert_that('anon adds no brand asset',
    is_refused($q$
      insert into brand_assets (company_id, kind, name, storage_path) values
        ('ca260000-0000-4000-8000-00000000000a', 'logo', 'Planted',
         'ca260000-0000-4000-8000-00000000000a/logo/planted.png')$q$));
  perform assert_that('anon changes no brand asset',
    rows_reached($q$update brand_assets set name = 'Renamed'$q$) = 0);
  perform assert_that('anon deletes no brand asset',
    rows_reached('delete from brand_assets') = 0);
end $$;
reset role;
