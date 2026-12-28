-- Profiles (0056): a person writes their own photo reference and nobody
-- else's, and only one inside their own folder; avatar objects are written
-- only under your own folder, and read by you and by the admins of your
-- workspaces (as read_users reads names); a confirmed email change reaches
-- public.users, and a stale row holding the new address doesn't block it.

\set ON_ERROR_STOP on
\pset pager off

insert into auth.users (id, email) values
  ('aa950000-0000-4000-8000-00000000000a', 'profile-a@example.com'),
  ('aa950000-0000-4000-8000-00000000000b', 'profile-b@example.com'),
  ('aa950000-0000-4000-8000-00000000000c', 'profile-c@example.com');

insert into companies (id, name, slug) values
  ('ca950000-0000-4000-8000-00000000000a', 'Profile A', 'profile-a'),
  ('ca950000-0000-4000-8000-00000000000c', 'Profile C', 'profile-c');

-- A and B share a workspace; C is in another one.
insert into memberships (user_id, company_id, role) values
  ('aa950000-0000-4000-8000-00000000000a', 'ca950000-0000-4000-8000-00000000000a', 'admin'),
  ('aa950000-0000-4000-8000-00000000000b', 'ca950000-0000-4000-8000-00000000000a', 'member'),
  ('aa950000-0000-4000-8000-00000000000c', 'ca950000-0000-4000-8000-00000000000c', 'admin');

-- Objects B and C already have, put there as the service would.
insert into storage.objects (bucket_id, name) values
  ('avatars', 'aa950000-0000-4000-8000-00000000000b/b-photo.jpg'),
  ('avatars', 'aa950000-0000-4000-8000-00000000000c/c-photo.jpg');

\echo ''
\echo '=== PROFILE ==='

do $$
begin
  perform assert_that('the avatars bucket is private, with a 2 MB limit',
    (select not public and file_size_limit = 2097152 from storage.buckets where id = 'avatars'));
  perform assert_that('a new person has no photo',
    (select avatar_path is null from users where id = 'aa950000-0000-4000-8000-00000000000a'));
end $$;

set role authenticated;
set request.jwt.claim.sub = 'aa950000-0000-4000-8000-00000000000a';

update users set avatar_path = 'avatars/aa950000-0000-4000-8000-00000000000a/a-photo.jpg'
  where id = 'aa950000-0000-4000-8000-00000000000a';
update users set avatar_path = 'avatars/aa950000-0000-4000-8000-00000000000a/a-photo.jpg'
  where id = 'aa950000-0000-4000-8000-00000000000b';

insert into storage.objects (bucket_id, name)
  values ('avatars', 'aa950000-0000-4000-8000-00000000000a/a-photo.jpg');

do $$
declare refused boolean := false;
declare outside boolean := false;
begin
  begin
    update users set avatar_path = 'avatars/aa950000-0000-4000-8000-00000000000b/b-photo.jpg'
      where id = 'aa950000-0000-4000-8000-00000000000a';
  exception when check_violation then
    outside := true;
  end;
  perform assert_that('your photo reference can''t point into someone else''s folder', outside);

  begin
    insert into storage.objects (bucket_id, name)
      values ('avatars', 'aa950000-0000-4000-8000-00000000000b/planted.jpg');
  exception when insufficient_privilege then
    refused := true;
  end;
  perform assert_that('you can''t upload into someone else''s folder', refused);

  perform assert_that('you see your own photo',
    exists (select 1 from storage.objects
             where bucket_id = 'avatars' and name like 'aa950000-0000-4000-8000-00000000000a/%'));
  perform assert_that('as an admin, the photo of a member of your workspace',
    exists (select 1 from storage.objects
             where bucket_id = 'avatars' and name like 'aa950000-0000-4000-8000-00000000000b/%'));
  perform assert_that('but not the photo of someone who doesn''t',
    not exists (select 1 from storage.objects
                 where bucket_id = 'avatars' and name like 'aa950000-0000-4000-8000-00000000000c/%'));
end $$;

-- A member reads only their own photo: read_memberships shows them their
-- own rows, so the policy finds no one else to let through.
set request.jwt.claim.sub = 'aa950000-0000-4000-8000-00000000000b';

do $$
begin
  perform assert_that('a member sees their own photo',
    exists (select 1 from storage.objects
             where bucket_id = 'avatars' and name like 'aa950000-0000-4000-8000-00000000000b/%'));
  perform assert_that('and not their admin''s',
    not exists (select 1 from storage.objects
                 where bucket_id = 'avatars' and name like 'aa950000-0000-4000-8000-00000000000a/%'));
  perform assert_that('a member can''t move their photo to another bucket',
    is_refused($q$update storage.objects set bucket_id = 'brand-assets'$q$));
end $$;

set request.jwt.claim.sub = 'aa950000-0000-4000-8000-00000000000a';

delete from storage.objects
  where bucket_id = 'avatars' and name = 'aa950000-0000-4000-8000-00000000000b/b-photo.jpg';
delete from storage.objects
  where bucket_id = 'avatars' and name = 'aa950000-0000-4000-8000-00000000000a/a-photo.jpg';

reset role;
reset request.jwt.claim.sub;

do $$
begin
  perform assert_that('a person sets their own photo',
    (select avatar_path = 'avatars/aa950000-0000-4000-8000-00000000000a/a-photo.jpg'
       from users where id = 'aa950000-0000-4000-8000-00000000000a'));
  perform assert_that('and not someone else''s',
    (select avatar_path is null from users where id = 'aa950000-0000-4000-8000-00000000000b'));
  perform assert_that('you delete your own photo',
    not exists (select 1 from storage.objects
                 where name = 'aa950000-0000-4000-8000-00000000000a/a-photo.jpg'));
  perform assert_that('and not a workspace mate''s',
    exists (select 1 from storage.objects
             where name = 'aa950000-0000-4000-8000-00000000000b/b-photo.jpg'));
end $$;

-- Supabase writes auth.users once the person follows the confirmation link.
update auth.users set email = 'profile-a-new@example.com'
  where id = 'aa950000-0000-4000-8000-00000000000a';

do $$
begin
  perform assert_that('a confirmed email change reaches public.users',
    (select email = 'profile-a-new@example.com'
       from users where id = 'aa950000-0000-4000-8000-00000000000a'));
  perform assert_that('and touches nobody else',
    (select email = 'profile-b@example.com'
       from users where id = 'aa950000-0000-4000-8000-00000000000b'));
end $$;

-- A public.users row left holding an address (no auth user behind it) must
-- not fail someone else's confirmed change to that address.
insert into users (id, email) values
  ('aa950000-0000-4000-8000-0000000000ff', 'profile-stale@example.com');
update auth.users set email = 'profile-stale@example.com'
  where id = 'aa950000-0000-4000-8000-00000000000b';

do $$
begin
  perform assert_that('a change to an address a stale row holds still confirms',
    (select email = 'profile-stale@example.com'
       from auth.users where id = 'aa950000-0000-4000-8000-00000000000b'));
  perform assert_that('and public.users keeps the old address',
    (select email = 'profile-b@example.com'
       from users where id = 'aa950000-0000-4000-8000-00000000000b'));
end $$;
