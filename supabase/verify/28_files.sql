-- Stored files (0006, 0025, 0039, 0056). Every bucket shares one table,
-- storage.objects, and the first folder in a file's name says whose it is: a
-- company's in brand-assets and template-backgrounds, a person's in avatars.
-- A company's files are read by its own people, and only its admins add,
-- replace and delete them. A photo is replaced by the person it belongs to.
-- 55_storage_writes.sql has the rest of the rules for writing a company's
-- files, and 95_profile.sql the rest of the photo rules. Against the real
-- policies, applied from the real migrations.
--
-- The policies for one command add up, so the people below are chosen to have
-- one reason each for what they reach: the admins and the member have no photo
-- of their own, and the newcomer has a photo and no company.
--
-- The writes that have to come to nothing carry no filter, for the reason
-- 22_people.sql gives.
--
-- Seeds its own companies, like 50_generate_threads.sql. assert_that,
-- is_refused and rows_reached come from 20_checks.sql.

\set ON_ERROR_STOP on
\pset pager off

insert into auth.users (id, email) values
  ('aa280000-0000-4000-8000-00000000000a', 'files-admin-a@example.com'),
  ('aa280000-0000-4000-8000-00000000000b', 'files-member-a@example.com'),
  ('aa280000-0000-4000-8000-00000000000c', 'files-pictured-a@example.com'),
  ('bb280000-0000-4000-8000-00000000000a', 'files-admin-b@example.com'),
  ('dd280000-0000-4000-8000-00000000000a', 'files-newcomer@example.com');

insert into companies (id, name, slug) values
  ('ca280000-0000-4000-8000-00000000000a', 'Files A', 'files-a'),
  ('cb280000-0000-4000-8000-00000000000b', 'Files B', 'files-b');

insert into memberships (user_id, company_id, role) values
  ('aa280000-0000-4000-8000-00000000000a', 'ca280000-0000-4000-8000-00000000000a', 'admin'),
  ('aa280000-0000-4000-8000-00000000000b', 'ca280000-0000-4000-8000-00000000000a', 'member'),
  ('aa280000-0000-4000-8000-00000000000c', 'ca280000-0000-4000-8000-00000000000a', 'member'),
  ('bb280000-0000-4000-8000-00000000000a', 'cb280000-0000-4000-8000-00000000000b', 'admin');

insert into storage.objects (bucket_id, name) values
  ('brand-assets', 'ca280000-0000-4000-8000-00000000000a/a-logo.png'),
  ('template-backgrounds', 'ca280000-0000-4000-8000-00000000000a/a-background.png'),
  ('brand-assets', 'cb280000-0000-4000-8000-00000000000b/b-logo.png'),
  ('template-backgrounds', 'cb280000-0000-4000-8000-00000000000b/b-background.png'),
  ('avatars', 'aa280000-0000-4000-8000-00000000000c/pictured.jpg'),
  ('avatars', 'dd280000-0000-4000-8000-00000000000a/newcomer.jpg'),
  -- A company's folder in the photo bucket and a person's in a brand bucket
  -- are no one's: each rule has to stop at its own buckets.
  ('avatars', 'ca280000-0000-4000-8000-00000000000a/stray.jpg'),
  ('brand-assets', 'dd280000-0000-4000-8000-00000000000a/stray.png');

-- What the person signed in can see, by file name.
create or replace function files_seen() returns text[]
  language sql stable as $$
    select array_agg(split_part(name, '/', 2) order by split_part(name, '/', 2))
      from storage.objects
  $$;

\echo ''
\echo '=== FILES: WHO SEES THEM ==='

set role authenticated;
set request.jwt.claim.sub = 'aa280000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member sees their company''s files and no one else''s',
    files_seen() = array['a-background.png', 'a-logo.png']);
end $$;

set request.jwt.claim.sub = 'bb280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin sees their own files alone',
    files_seen() = array['b-background.png', 'b-logo.png']);
end $$;

set request.jwt.claim.sub = 'dd280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in no company sees their own photo alone',
    files_seen() = array['newcomer.jpg']);
end $$;

\echo ''
\echo '=== FILES: A PHOTO IS ITS OWNER''S TO REPLACE ==='

-- This one can be filtered: an admin sees the photo, so the update policy is
-- all that keeps it as it is.
set request.jwt.claim.sub = 'aa280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin sees a member''s photo',
    'pictured.jpg' = any (files_seen()));
  perform assert_that('an admin can''t replace a member''s photo',
    rows_reached($q$
      update storage.objects set owner = null where bucket_id = 'avatars'$q$) = 0);
end $$;

set request.jwt.claim.sub = 'dd280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in no company replaces their own photo and no other file',
    rows_reached('update storage.objects set owner = null') = 1);
  perform assert_that('no one can move their photo into someone else''s folder',
    is_refused($q$
      update storage.objects
         set name = 'aa280000-0000-4000-8000-00000000000c/planted.jpg'$q$));
end $$;

\echo ''
\echo '=== FILES: NOTHING FROM OUTSIDE LANDS IN A COMPANY''S FOLDER ==='

do $$
begin
  perform assert_that('someone in no company can''t add a brand file to one',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('brand-assets', 'ca280000-0000-4000-8000-00000000000a/planted.png')$q$));
  perform assert_that('someone in no company can''t add a brand file under their own name either',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('brand-assets', 'dd280000-0000-4000-8000-00000000000a/planted.png')$q$));
end $$;

set request.jwt.claim.sub = 'bb280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin can''t add a brand file to this one',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('brand-assets', 'ca280000-0000-4000-8000-00000000000a/planted.png')$q$));
  perform assert_that('another company''s admin can''t add a template background to this one',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('template-backgrounds', 'ca280000-0000-4000-8000-00000000000a/planted.png')$q$));
  perform assert_that('another company''s admin replaces their own files alone',
    rows_reached('update storage.objects set owner = null') = 2);
  perform assert_that('another company''s admin can''t move a file into this one''s folder',
    is_refused($q$
      update storage.objects
         set name = 'ca280000-0000-4000-8000-00000000000a/planted.png'$q$));
end $$;

\echo ''
\echo '=== FILES: A MEMBER ADDS AND REPLACES NONE ==='

set request.jwt.claim.sub = 'aa280000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member can''t add a brand file to their company',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('brand-assets', 'ca280000-0000-4000-8000-00000000000a/planted.png')$q$));
  perform assert_that('a member can''t add a template background to their company',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('template-backgrounds', 'ca280000-0000-4000-8000-00000000000a/planted.png')$q$));
  perform assert_that('a member replaces none of their company''s files and no colleague''s photo',
    rows_reached('update storage.objects set owner = null') = 0);
end $$;

\echo ''
\echo '=== FILES: WHO DELETES THEM ==='

-- Rolled back, so every file is still there for what follows.
begin;
set local request.jwt.claim.sub = 'aa280000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member deletes none of their company''s files and no colleague''s photo',
    rows_reached('delete from storage.objects') = 0);
end $$;
set local request.jwt.claim.sub = 'bb280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin deletes their own files alone',
    rows_reached('delete from storage.objects') = 2);
end $$;
set local request.jwt.claim.sub = 'dd280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('someone in no company deletes their own photo and no other file',
    rows_reached('delete from storage.objects') = 1);
end $$;
rollback;

\echo ''
\echo '=== FILES: WHAT THE ADMIN CAN DO ==='

begin;
set local request.jwt.claim.sub = 'aa280000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin replaces their company''s files, and nothing past its two buckets',
    rows_reached('update storage.objects set owner = null') = 2);
  perform assert_that('an admin adds a brand file and a template background',
    rows_reached($q$
      insert into storage.objects (bucket_id, name) values
        ('brand-assets', 'ca280000-0000-4000-8000-00000000000a/new.png'),
        ('template-backgrounds', 'ca280000-0000-4000-8000-00000000000a/new.png')$q$) = 2);
  perform assert_that('an admin can''t add a file to another bucket under their company''s name',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('avatars', 'ca280000-0000-4000-8000-00000000000a/new.jpg')$q$));
  perform assert_that('an admin deletes their company''s files, and nothing past its two buckets',
    rows_reached('delete from storage.objects') = 4);
end $$;
rollback;
reset role;
reset request.jwt.claim.sub;

\echo ''
\echo '=== FILES: ANON ==='

set role anon;
do $$
begin
  perform assert_that('anon sees no files', files_seen() is null);
  perform assert_that('anon adds no file',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('brand-assets', 'ca280000-0000-4000-8000-00000000000a/planted.png')$q$));
  perform assert_that('anon adds no photo',
    is_refused($q$
      insert into storage.objects (bucket_id, name) values
        ('avatars', 'aa280000-0000-4000-8000-00000000000c/planted.jpg')$q$));
  perform assert_that('anon replaces no file',
    rows_reached('update storage.objects set owner = null') = 0);
  perform assert_that('anon deletes no file',
    rows_reached('delete from storage.objects') = 0);
end $$;
reset role;
