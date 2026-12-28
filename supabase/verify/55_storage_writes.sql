-- Storage writes (0039): only a company's admins write brand-assets and
-- template-backgrounds, under their own company's prefix. A member of the
-- company cannot upload, overwrite, rename or delete an object there; an
-- admin can; an admin of another company never can; reads are unchanged
-- from 0025. Against the real policies (0006, 0025, 0039), applied from the
-- real migrations.
--
-- The Storage API runs an upload, an overwrite (upsert), a move and a
-- delete as the caller's own role against storage.objects, so the storage
-- policies are what decide. This file runs the equivalent statements
-- directly: an upload is an insert, an overwrite an insert ... on conflict
-- do update, a move an update of the name. The storage schema is the
-- shim's (00_shim.sql), which mirrors a real project's RLS switch, table
-- grants, name uniqueness and foldername().
--
-- 30_settings.sql seeds its own tenants; this file does the same so it does
-- not depend on which earlier file cleaned up after itself. assert_that
-- comes from 20_checks.sql.

\set ON_ERROR_STOP on
\pset pager off

insert into auth.users (id, email) values
  ('aa550000-0000-4000-8000-00000000000a', 'storage-admin-a@example.com'),
  ('aa550000-0000-4000-8000-00000000000b', 'storage-member-a@example.com'),
  ('aa550000-0000-4000-8000-00000000000c', 'storage-member-a-admin-b@example.com'),
  ('bb550000-0000-4000-8000-00000000000a', 'storage-admin-b@example.com');

insert into companies (id, name, slug) values
  ('ca550000-0000-4000-8000-00000000000a', 'Storage A', 'storage-a'),
  ('cb550000-0000-4000-8000-00000000000b', 'Storage B', 'storage-b');

-- The third user is a member of A and an admin of B: being an admin
-- somewhere must not let them write under A's prefix.
insert into memberships (user_id, company_id, role) values
  ('aa550000-0000-4000-8000-00000000000a', 'ca550000-0000-4000-8000-00000000000a', 'admin'),
  ('aa550000-0000-4000-8000-00000000000b', 'ca550000-0000-4000-8000-00000000000a', 'member'),
  ('aa550000-0000-4000-8000-00000000000c', 'ca550000-0000-4000-8000-00000000000a', 'member'),
  ('aa550000-0000-4000-8000-00000000000c', 'cb550000-0000-4000-8000-00000000000b', 'admin'),
  ('bb550000-0000-4000-8000-00000000000a', 'cb550000-0000-4000-8000-00000000000b', 'admin');

-- One object per company in each bucket, written the way an Edge Function
-- writes (service role, bypassing RLS), and a bucket the policies do not
-- name.
insert into storage.objects (id, bucket_id, name) values
  ('0b550000-0000-4000-8000-0000000000a1', 'brand-assets',
   'ca550000-0000-4000-8000-00000000000a/logo/seed-logo.png'),
  ('0b550000-0000-4000-8000-0000000000a2', 'template-backgrounds',
   'ca550000-0000-4000-8000-00000000000a/seed-bg.png'),
  ('0b550000-0000-4000-8000-0000000000b1', 'brand-assets',
   'cb550000-0000-4000-8000-00000000000b/logo/seed-logo.png'),
  ('0b550000-0000-4000-8000-0000000000b2', 'template-backgrounds',
   'cb550000-0000-4000-8000-00000000000b/seed-bg.png');

insert into storage.buckets (id, name, public) values
  ('verify-unnamed', 'verify-unnamed', false);

\echo ''
\echo '=== STORAGE WRITES: THE HARNESS ==='

-- Without these the checks below would pass vacuously: a client write would
-- be refused by a missing grant, or allowed with no policy consulted.
do $$
begin
  perform assert_that('storage.objects has row level security on',
    (select relrowsecurity from pg_class
      where oid = 'storage.objects'::regclass));
  perform assert_that('the client roles hold the table privileges, so a refusal is a policy''s',
    has_table_privilege('authenticated', 'storage.objects', 'insert, update, delete')
    and has_table_privilege('anon', 'storage.objects', 'insert, update, delete'));
end $$;

\echo ''
\echo '=== A MEMBER OF THE COMPANY ==='

set role authenticated;
set request.jwt.claim.sub = 'aa550000-0000-4000-8000-00000000000b';
do $$
declare
  b text;
  n int;
  refused boolean;
begin
  foreach b in array array['brand-assets', 'template-backgrounds'] loop
    refused := false;
    begin
      insert into storage.objects (bucket_id, name)
      values (b, 'ca550000-0000-4000-8000-00000000000a/member-upload.png');
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('a member cannot upload to %s under their own company', b),
      refused);

    -- An upload with upsert: the insert policy refuses it before the
    -- existing object is ever reached.
    refused := false;
    begin
      insert into storage.objects (bucket_id, name, owner)
      values (b, case b when 'brand-assets'
                        then 'ca550000-0000-4000-8000-00000000000a/logo/seed-logo.png'
                        else 'ca550000-0000-4000-8000-00000000000a/seed-bg.png' end,
              auth.uid())
      on conflict (bucket_id, name) do update set owner = excluded.owner;
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('a member cannot overwrite an object in %s by upsert', b),
      refused);
  end loop;

  -- The member still reads the objects (0025 is unchanged), so these
  -- filtered writes find the rows and are stopped by the write policies.
  update storage.objects set owner = auth.uid()
   where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2');
  get diagnostics n = row_count;
  perform assert_that('a member''s update of their company''s objects matches zero rows', n = 0);

  update storage.objects set name = 'ca550000-0000-4000-8000-00000000000a/logo/renamed.png'
   where id = '0b550000-0000-4000-8000-0000000000a1';
  get diagnostics n = row_count;
  perform assert_that('a member cannot rename (move) their company''s object', n = 0);

  delete from storage.objects
   where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2');
  get diagnostics n = row_count;
  perform assert_that('a member''s delete of their company''s objects matches zero rows', n = 0);

  -- With no filter only the update and delete policies are consulted, so
  -- these are what fail if either lets a member through.
  update storage.objects set owner = auth.uid();
  get diagnostics n = row_count;
  perform assert_that('not even with no filter (update)', n = 0);
  delete from storage.objects;
  get diagnostics n = row_count;
  perform assert_that('not even with no filter (delete)', n = 0);

  perform assert_that('a member still reads their company''s objects in both buckets',
    (select count(*) from storage.objects
      where id in ('0b550000-0000-4000-8000-0000000000a1',
                   '0b550000-0000-4000-8000-0000000000a2')) = 2);
  perform assert_that('and no other company''s',
    (select count(*) from storage.objects
      where name like 'cb550000-0000-4000-8000-00000000000b/%') = 0);
end $$;
reset role;
reset request.jwt.claim.sub;

do $$
begin
  perform assert_that('company A''s objects are exactly as seeded after the member',
    (select count(*) from storage.objects
      where name like 'ca550000-0000-4000-8000-00000000000a/%') = 2
    and (select bool_and(owner is null) from storage.objects
          where name like 'ca550000-0000-4000-8000-00000000000a/%')
    and (select name from storage.objects where id = '0b550000-0000-4000-8000-0000000000a1')
          = 'ca550000-0000-4000-8000-00000000000a/logo/seed-logo.png');
end $$;

\echo ''
\echo '=== THE COMPANY ADMIN ==='

set role authenticated;
set request.jwt.claim.sub = 'aa550000-0000-4000-8000-00000000000a';
do $$
declare
  b text;
  n int;
  refused boolean;
  failed text;
begin
  foreach b in array array['brand-assets', 'template-backgrounds'] loop
    insert into storage.objects (bucket_id, name)
    values (b, 'ca550000-0000-4000-8000-00000000000a/admin-upload.png');
    perform assert_that(format('an admin uploads to %s under their company', b),
      exists (select 1 from storage.objects
               where bucket_id = b
                 and name = 'ca550000-0000-4000-8000-00000000000a/admin-upload.png'));

    update storage.objects
       set name = 'ca550000-0000-4000-8000-00000000000a/admin-upload-renamed.png'
     where bucket_id = b and name = 'ca550000-0000-4000-8000-00000000000a/admin-upload.png';
    get diagnostics n = row_count;
    perform assert_that(format('an admin renames (moves) an object in %s within their company', b),
      n = 1);

    delete from storage.objects
     where bucket_id = b
       and name = 'ca550000-0000-4000-8000-00000000000a/admin-upload-renamed.png';
    get diagnostics n = row_count;
    perform assert_that(format('an admin deletes an object in %s', b), n = 1);

    insert into storage.objects (bucket_id, name, owner)
    values (b, case b when 'brand-assets'
                      then 'ca550000-0000-4000-8000-00000000000a/logo/seed-logo.png'
                      else 'ca550000-0000-4000-8000-00000000000a/seed-bg.png' end,
            auth.uid())
    on conflict (bucket_id, name) do update set owner = excluded.owner;
    perform assert_that(format('an admin overwrites an object in %s by upsert', b),
      (select owner from storage.objects
        where bucket_id = b and name like 'ca550000-0000-4000-8000-00000000000a/%')
        = 'aa550000-0000-4000-8000-00000000000a');

    refused := false;
    begin
      insert into storage.objects (bucket_id, name)
      values (b, 'cb550000-0000-4000-8000-00000000000b/planted.png');
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('an admin cannot upload to %s under another company', b),
      refused);
  end loop;

  refused := false;
  begin
    update storage.objects set name = 'cb550000-0000-4000-8000-00000000000b/moved.png'
     where id = '0b550000-0000-4000-8000-0000000000a1';
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('an admin cannot move their object under another company', refused);

  refused := false;
  begin
    update storage.objects set bucket_id = 'verify-unnamed'
     where id = '0b550000-0000-4000-8000-0000000000a1';
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('nor into a bucket the policies do not name', refused);

  refused := false;
  begin
    insert into storage.objects (bucket_id, name)
    values ('verify-unnamed', 'ca550000-0000-4000-8000-00000000000a/elsewhere.png');
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('an admin cannot upload to a bucket the policies do not name', refused);

  -- foldername() is every segment but the file name, so a file at the
  -- bucket root has no company folder, even when it is named like one.
  refused := false;
  begin
    insert into storage.objects (bucket_id, name)
    values ('brand-assets', 'ca550000-0000-4000-8000-00000000000a');
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('an admin cannot upload to the bucket root, even named as their company',
    refused);

  -- The first segment is compared as text: a malformed name is refused like
  -- any other name outside the company, not an error from a uuid cast.
  refused := false;
  failed := null;
  begin
    insert into storage.objects (bucket_id, name) values ('brand-assets', 'not-a-uuid/x.png');
  exception
    when insufficient_privilege then refused := true;
    when others then failed := sqlerrm;
  end;
  perform assert_that('a malformed first folder is refused, not an error',
    refused and failed is null);

  update storage.objects set owner = null
   where id = '0b550000-0000-4000-8000-0000000000b1';
  get diagnostics n = row_count;
  perform assert_that('an admin''s update of another company''s object matches zero rows', n = 0);

  delete from storage.objects
   where id in ('0b550000-0000-4000-8000-0000000000b1', '0b550000-0000-4000-8000-0000000000b2');
  get diagnostics n = row_count;
  perform assert_that('an admin''s delete of another company''s objects matches zero rows', n = 0);

  perform assert_that('an admin reads their company''s objects in both buckets',
    (select count(*) from storage.objects
      where name like 'ca550000-0000-4000-8000-00000000000a/%') = 2);
  perform assert_that('and no other company''s',
    (select count(*) from storage.objects
      where name like 'cb550000-0000-4000-8000-00000000000b/%') = 0);
end $$;
reset role;
reset request.jwt.claim.sub;

-- With no WHERE, the new row is checked against the update policy's WITH
-- CHECK alone (the move above is also stopped by the select policy, as the
-- moved row would be one the admin cannot read). The name is built without
-- reading a column, so no select policy is consulted.
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'aa550000-0000-4000-8000-00000000000a';
do $$
declare refused boolean := false;
begin
  begin
    update storage.objects
       set name = 'cb550000-0000-4000-8000-00000000000b/moved-' || gen_random_uuid() || '.png';
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('an admin cannot move objects under another company, not even with no filter',
    refused);
end $$;
-- The same for the bucket: the new rows stay in the admin's own folder, so
-- only WITH CHECK's bucket clause can refuse them.
do $$
declare refused boolean := false;
begin
  begin
    update storage.objects set bucket_id = 'verify-unnamed';
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('an admin cannot move objects into a bucket the policies do not name, not even with no filter',
    refused);
end $$;
rollback;

-- The update policy's USING clause with no filter, over every row in the
-- buckets: it touches only this company's objects, and a stray object with a
-- malformed name fails closed instead of failing the statement (0006's
-- ::uuid cast would have thrown here). An object under the company's own
-- folder in a bucket the policies do not name is passed over as well: a
-- USING that lost its bucket clause would take it in, and then fail on WITH
-- CHECK or, with both bucket clauses gone, count three rows.
begin;
insert into storage.objects (bucket_id, name) values ('brand-assets', 'not-a-uuid/stray.png');
insert into storage.objects (bucket_id, name)
values ('verify-unnamed', 'ca550000-0000-4000-8000-00000000000a/other-bucket.png');
set local role authenticated;
set local request.jwt.claim.sub = 'aa550000-0000-4000-8000-00000000000a';
do $$
declare n int; failed text;
begin
  begin
    update storage.objects set owner = null;
    get diagnostics n = row_count;
  exception when others then failed := sqlerrm;
  end;
  perform assert_that('an admin''s unfiltered update passes over a malformed name and an unnamed bucket',
    failed is null);
  perform assert_that('and touches only their company''s objects in the two buckets', n = 2);
end $$;
reset role;
do $$
begin
  perform assert_that('another company''s objects are untouched by it',
    (select count(*) from storage.objects
      where name like 'cb550000-0000-4000-8000-00000000000b/%' and owner is null) = 2);
end $$;
rollback;

do $$
begin
  perform assert_that('company B''s objects are exactly as seeded after company A''s admin',
    (select count(*) from storage.objects
      where name like 'cb550000-0000-4000-8000-00000000000b/%') = 2
    and (select bool_and(owner is null) from storage.objects
          where name like 'cb550000-0000-4000-8000-00000000000b/%'));
  perform assert_that('nothing landed outside a company folder or in the unnamed bucket',
    not exists (select 1 from storage.objects
                 where name in ('not-a-uuid/x.png', 'ca550000-0000-4000-8000-00000000000a')
                    or bucket_id = 'verify-unnamed'));
end $$;

\echo ''
\echo '=== AN ADMIN OF ANOTHER COMPANY ==='

set role authenticated;
set request.jwt.claim.sub = 'bb550000-0000-4000-8000-00000000000a';
do $$
declare
  b text;
  n int;
  refused boolean;
begin
  foreach b in array array['brand-assets', 'template-backgrounds'] loop
    refused := false;
    begin
      insert into storage.objects (bucket_id, name)
      values (b, 'ca550000-0000-4000-8000-00000000000a/cross-tenant.png');
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('another company''s admin cannot upload to %s under company A', b),
      refused);

    refused := false;
    begin
      insert into storage.objects (bucket_id, name, owner)
      values (b, case b when 'brand-assets'
                        then 'ca550000-0000-4000-8000-00000000000a/logo/seed-logo.png'
                        else 'ca550000-0000-4000-8000-00000000000a/seed-bg.png' end,
              auth.uid())
      on conflict (bucket_id, name) do update set owner = excluded.owner;
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('nor overwrite company A''s object in %s by upsert', b), refused);

    -- The refusal is about the company, not a policy that refuses everyone.
    insert into storage.objects (bucket_id, name)
    values (b, 'cb550000-0000-4000-8000-00000000000b/admin-b-upload.png');
    perform assert_that(format('while they upload to %s under their own company', b),
      exists (select 1 from storage.objects
               where bucket_id = b
                 and name = 'cb550000-0000-4000-8000-00000000000b/admin-b-upload.png'));
  end loop;

  update storage.objects set owner = auth.uid()
   where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2');
  get diagnostics n = row_count;
  perform assert_that('another company''s admin updates none of company A''s objects', n = 0);

  delete from storage.objects
   where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2');
  get diagnostics n = row_count;
  perform assert_that('and deletes none', n = 0);

  perform assert_that('another company''s admin reads none of company A''s objects',
    (select count(*) from storage.objects
      where name like 'ca550000-0000-4000-8000-00000000000a/%') = 0);
end $$;
reset role;
reset request.jwt.claim.sub;

-- With no filter only the update and delete policies are consulted. Each
-- runs in a transaction that is rolled back, so company B's own objects
-- are left for the sections after it.
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'bb550000-0000-4000-8000-00000000000a';
update storage.objects set owner = auth.uid();
delete from storage.objects;
reset role;
do $$
begin
  perform assert_that('an unfiltered update and delete by another company''s admin leave company A''s objects alone',
    (select count(*) from storage.objects
      where name like 'ca550000-0000-4000-8000-00000000000a/%'
        and owner = 'aa550000-0000-4000-8000-00000000000a') = 2);
end $$;
rollback;

\echo ''
\echo '=== A MEMBER OF ONE COMPANY WHO ADMINS ANOTHER ==='

-- The admin check belongs to the company in the path: admin of B, member
-- of A, writes under B only.
set role authenticated;
set request.jwt.claim.sub = 'aa550000-0000-4000-8000-00000000000c';
do $$
declare
  b text;
  n int;
  refused boolean;
begin
  foreach b in array array['brand-assets', 'template-backgrounds'] loop
    refused := false;
    begin
      insert into storage.objects (bucket_id, name)
      values (b, 'ca550000-0000-4000-8000-00000000000a/dual-upload.png');
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('an admin of B cannot upload to %s under A, where they are a member', b),
      refused);

    insert into storage.objects (bucket_id, name)
    values (b, 'cb550000-0000-4000-8000-00000000000b/dual-upload.png');
    perform assert_that(format('while they upload to %s under B', b),
      exists (select 1 from storage.objects
               where bucket_id = b
                 and name = 'cb550000-0000-4000-8000-00000000000b/dual-upload.png'));
  end loop;

  update storage.objects set owner = auth.uid()
   where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2');
  get diagnostics n = row_count;
  perform assert_that('and update none of A''s objects', n = 0);

  delete from storage.objects
   where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2');
  get diagnostics n = row_count;
  perform assert_that('or delete them', n = 0);

  -- The old row is B's, which they admin, so the update policy's USING
  -- passes; the new row is A's, which they read as a member, so the select
  -- policy passes too. Only the admin check in WITH CHECK can refuse this,
  -- and it must be an admin check on the new row's company, not on any
  -- company of the caller's.
  refused := false;
  begin
    update storage.objects
       set name = 'ca550000-0000-4000-8000-00000000000a/moved-from-b.png'
     where bucket_id = 'brand-assets'
       and name = 'cb550000-0000-4000-8000-00000000000b/dual-upload.png';
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('an admin of B cannot move B''s object into A, where they are a member',
    refused);

  perform assert_that('they read both companies'' objects, as a member of each',
    (select count(*) from storage.objects
      where id in ('0b550000-0000-4000-8000-0000000000a1', '0b550000-0000-4000-8000-0000000000a2',
                   '0b550000-0000-4000-8000-0000000000b1', '0b550000-0000-4000-8000-0000000000b2'))
      = 4);
end $$;
reset role;
reset request.jwt.claim.sub;

\echo ''
\echo '=== ANON ==='

set role anon;
do $$
declare
  b text;
  n int;
  refused boolean;
begin
  foreach b in array array['brand-assets', 'template-backgrounds'] loop
    refused := false;
    begin
      insert into storage.objects (bucket_id, name)
      values (b, 'ca550000-0000-4000-8000-00000000000a/anonymous.png');
    exception when insufficient_privilege then refused := true;
    end;
    perform assert_that(format('anon cannot upload to %s', b), refused);
  end loop;

  update storage.objects set owner = null;
  get diagnostics n = row_count;
  perform assert_that('anon updates nothing', n = 0);
  delete from storage.objects;
  get diagnostics n = row_count;
  perform assert_that('anon deletes nothing', n = 0);
  perform assert_that('anon reads nothing',
    (select count(*) from storage.objects) = 0);
end $$;
reset role;

\echo ''
\echo '=== THE SERVICE ROLE ==='

-- Edge Functions write with the service role, which bypasses RLS, so every
-- server-side upload keeps working.
set role service_role;
do $$
declare n int;
begin
  insert into storage.objects (bucket_id, name) values
    ('brand-assets', 'ca550000-0000-4000-8000-00000000000a/server-upload.png'),
    ('template-backgrounds', 'ca550000-0000-4000-8000-00000000000a/server-upload.png');
  perform assert_that('the service role uploads to both buckets',
    (select count(*) from storage.objects
      where name = 'ca550000-0000-4000-8000-00000000000a/server-upload.png') = 2);

  delete from storage.objects
   where name = 'ca550000-0000-4000-8000-00000000000a/server-upload.png';
  get diagnostics n = row_count;
  perform assert_that('and deletes from them', n = 2);
end $$;
reset role;

\echo ''
\echo '=== AFTERWARDS ==='

do $$
begin
  perform assert_that('company A holds exactly its two seeded objects, overwritten by its admin',
    (select count(*) from storage.objects
      where name like 'ca550000-0000-4000-8000-00000000000a/%') = 2
    and (select bool_and(owner = 'aa550000-0000-4000-8000-00000000000a') from storage.objects
          where name like 'ca550000-0000-4000-8000-00000000000a/%'));
  perform assert_that('company B holds its seeds and its own admins'' uploads, none of them touched by A',
    (select count(*) from storage.objects
      where name like 'cb550000-0000-4000-8000-00000000000b/%') = 6
    and (select bool_and(owner is null) from storage.objects
          where id in ('0b550000-0000-4000-8000-0000000000b1',
                       '0b550000-0000-4000-8000-0000000000b2')));
end $$;
