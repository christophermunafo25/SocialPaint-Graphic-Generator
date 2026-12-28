-- Connected apps (0057): a token with a client_id claim reads the one company
-- its person approved it for, while that company allows it, and writes
-- nothing, even when the person is an admin. The person's own session, which
-- has no such claim, keeps everything it had. Only that session can approve,
-- move or remove a connection.

\set ON_ERROR_STOP on
\set QUIET on
\pset pager off

insert into auth.users (id, email) values
  ('aa970000-0000-4000-8000-00000000000a', 'apps-admin@example.com'),
  ('aa970000-0000-4000-8000-00000000000b', 'apps-member@example.com'),
  ('aa970000-0000-4000-8000-00000000000c', 'apps-stranger@example.com');

insert into companies (id, name, slug) values
  ('ca970000-0000-4000-8000-000000000001', 'Apps One', 'apps-one'),
  ('ca970000-0000-4000-8000-000000000002', 'Apps Two', 'apps-two'),
  ('ca970000-0000-4000-8000-000000000003', 'Apps Three', 'apps-three');

-- The admin runs One and Two. Three is a stranger's.
insert into memberships (user_id, company_id, role) values
  ('aa970000-0000-4000-8000-00000000000a', 'ca970000-0000-4000-8000-000000000001', 'admin'),
  ('aa970000-0000-4000-8000-00000000000a', 'ca970000-0000-4000-8000-000000000002', 'admin'),
  ('aa970000-0000-4000-8000-00000000000b', 'ca970000-0000-4000-8000-000000000001', 'member'),
  ('aa970000-0000-4000-8000-00000000000c', 'ca970000-0000-4000-8000-000000000003', 'admin');

-- The same brand, templates and file in all three.
insert into brand_kits (company_id)
  select id from companies where slug like 'apps-%';
insert into brand_assets (company_id, kind, name, storage_path)
  select id, 'logo', 'Wordmark', id || '/logo/mark.png' from companies where slug like 'apps-%';
insert into templates (company_id, name, status, canvas_width, canvas_height)
  select c.id, s.status || ' of ' || c.slug, s.status, 1080, 1080
    from companies c, (values ('published'::template_status), ('draft')) s(status)
   where c.slug like 'apps-%';
insert into template_fields (template_id, field_key, label, type, x, y, width, height)
  select id, 'headline', 'Headline', 'text', 0, 0, 1, 1 from templates where name like '% of apps-%';
insert into storage.objects (bucket_id, name)
  select 'brand-assets', id || '/logo/mark.png' from companies where slug like 'apps-%';

-- What the admin has of their own.
insert into storage.objects (bucket_id, name) values
  ('avatars', 'aa970000-0000-4000-8000-00000000000a/photo.jpg');
insert into generate_threads (company_id, user_id) values
  ('ca970000-0000-4000-8000-000000000001', 'aa970000-0000-4000-8000-00000000000a');
insert into member_hints (user_id) values ('aa970000-0000-4000-8000-00000000000a');
insert into user_notification_prefs (user_id) values ('aa970000-0000-4000-8000-00000000000a');
insert into billing_accounts (owner_user_id, stripe_customer_id, livemode) values
  ('aa970000-0000-4000-8000-00000000000a', 'cus_apps', false);
insert into company_canvas_presets (company_id, preset_id, enabled) values
  ('ca970000-0000-4000-8000-000000000001', 'instagram-square', false);
insert into usage_events (company_id, template_id, action, user_id)
  select company_id, id, 'open', 'aa970000-0000-4000-8000-00000000000a'
    from templates where name = 'published of apps-one';

-- request.jwt.claims stays empty for a person's own session. With a client_id
-- in it, the same person is an app they connected.

\echo ''
\echo '=== CONNECTED APPS: APPROVING ==='

set role authenticated;
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
reset request.jwt.claims;

do $$
declare refused boolean := false;
begin
  perform assert_that('a company starts with connected apps off',
    (select bool_and(not connected_apps_enabled) from companies));
  begin
    insert into connected_app_grants (user_id, client_id, company_id) values
      ('aa970000-0000-4000-8000-00000000000a', 'claude', 'ca970000-0000-4000-8000-000000000001');
  exception when insufficient_privilege then refused := true;
  end;
  perform assert_that('nobody can approve an app while the company has them off', refused);
end $$;

-- One and Two are the admin's to turn on. Three is already on.
update companies set connected_apps_enabled = true;
reset role;
update companies set connected_apps_enabled = true
  where id = 'ca970000-0000-4000-8000-000000000003';
set role authenticated;

do $$
declare
  elsewhere boolean := false;
  for_another boolean := false;
begin
  begin
    insert into connected_app_grants (user_id, client_id, company_id) values
      ('aa970000-0000-4000-8000-00000000000a', 'claude', 'ca970000-0000-4000-8000-000000000003');
  exception when insufficient_privilege then elsewhere := true;
  end;
  perform assert_that('you can''t approve an app for a company you aren''t in', elsewhere);
  begin
    insert into connected_app_grants (user_id, client_id, company_id) values
      ('aa970000-0000-4000-8000-00000000000b', 'claude', 'ca970000-0000-4000-8000-000000000001');
  exception when insufficient_privilege then for_another := true;
  end;
  perform assert_that('or in someone else''s name', for_another);
end $$;

-- What the approval page writes: the first time, then again from Two.
insert into connected_app_grants (user_id, client_id, company_id) values
  ('aa970000-0000-4000-8000-00000000000a', 'claude', 'ca970000-0000-4000-8000-000000000001')
  on conflict (user_id, client_id) do update set company_id = excluded.company_id;
insert into connected_app_grants (user_id, client_id, company_id) values
  ('aa970000-0000-4000-8000-00000000000a', 'claude', 'ca970000-0000-4000-8000-000000000002')
  on conflict (user_id, client_id) do update set company_id = excluded.company_id;

do $$
begin
  perform assert_that('approving again from another company moves the connection there',
    (select array_agg(company_id) = array['ca970000-0000-4000-8000-000000000002'::uuid]
       from connected_app_grants));
end $$;
update connected_app_grants set company_id = 'ca970000-0000-4000-8000-000000000001';

-- With no filter, the update policy alone decides (22_people.sql says why).
-- The member has no connection yet, so a duplicate key is never what stops
-- the hand-over.
do $$
begin
  perform assert_that('you can''t move a connection to a company you aren''t in',
    is_refused($q$
      update connected_app_grants set company_id = 'ca970000-0000-4000-8000-000000000003'$q$));
  perform assert_that('you can''t hand a connection to someone else',
    is_refused($q$
      update connected_app_grants set user_id = 'aa970000-0000-4000-8000-00000000000b'$q$));
end $$;

-- Two turns them off while One, the admin's other company, keeps them on.
update companies set connected_apps_enabled = false
  where id = 'ca970000-0000-4000-8000-000000000002';
do $$
begin
  perform assert_that('you can''t approve an app for your company that has them off',
    is_refused($q$
      insert into connected_app_grants (user_id, client_id, company_id) values
        ('aa970000-0000-4000-8000-00000000000a', 'another-app', 'ca970000-0000-4000-8000-000000000002')$q$));
  perform assert_that('or move a connection there',
    is_refused($q$
      update connected_app_grants set company_id = 'ca970000-0000-4000-8000-000000000002'$q$));
end $$;
update companies set connected_apps_enabled = true
  where id = 'ca970000-0000-4000-8000-000000000002';

set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000b';
reset request.jwt.claims;
-- The admin's is the only one so far and the member has none, so a duplicate
-- key is never what stops this.
do $$
begin
  perform assert_that('you can''t take over someone else''s connection',
    rows_reached($q$
      update connected_app_grants set user_id = 'aa970000-0000-4000-8000-00000000000b'$q$) = 0);
end $$;
insert into connected_app_grants (user_id, client_id, company_id) values
  ('aa970000-0000-4000-8000-00000000000b', 'claude', 'ca970000-0000-4000-8000-000000000001');
do $$
begin
  perform assert_that('a member approves for themselves, and sees no one else''s connections',
    (select array_agg(user_id) = array['aa970000-0000-4000-8000-00000000000b'::uuid]
       from connected_app_grants));
end $$;
reset role;

\echo ''
\echo '=== CONNECTED APPS: READING ==='

set role authenticated;
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
set request.jwt.claims = '{"client_id": "claude"}';

do $$
begin
  perform assert_that('an app reads the one company it was approved for, not the other its admin runs',
    (select array_agg(slug) = array['apps-one'] from companies));
  perform assert_that('that company''s brand',
    (select count(*) = 1 from brand_kits) and (select count(*) = 1 from brand_assets));
  perform assert_that('its published templates, and no draft though its person is an admin',
    (select array_agg(name) = array['published of apps-one'] from templates));
  perform assert_that('the fields of those templates alone',
    (select count(*) = 1 from template_fields));
  perform assert_that('its files, and no other company''s',
    (select array_agg(name) = array['ca970000-0000-4000-8000-000000000001/logo/mark.png']
       from storage.objects where bucket_id = 'brand-assets'));
  perform assert_that('of the people, only the one who connected it',
    (select array_agg(email) = array['apps-admin@example.com'] from users));
  perform assert_that('of the memberships, only the one it runs on',
    (select array_agg(company_id) = array['ca970000-0000-4000-8000-000000000001'::uuid] from memberships));
  perform assert_that('none of the person''s chats, hints, notification choices or billing',
    not exists (select 1 from generate_threads)
    and not exists (select 1 from member_hints)
    and not exists (select 1 from user_notification_prefs)
    and not exists (select 1 from billing_accounts));
  perform assert_that('no usage, and no list of connections',
    not exists (select 1 from usage_events) and not exists (select 1 from connected_app_grants));
  perform assert_that('and it is never an admin',
    not is_company_admin('ca970000-0000-4000-8000-000000000001'));
end $$;
reset role;

\echo ''
\echo '=== CONNECTED APPS: WRITING ==='

-- One row of the admin's, or of company One, for every table a client can
-- write. Each is written back by the person and by the app.
create temp table app_samples (label text primary key, tbl regclass not null, sample jsonb not null);
insert into app_samples
  select 'companies', 'companies'::regclass, to_jsonb(t) from companies t where slug = 'apps-one'
  union all select 'users', 'users', to_jsonb(t) from users t where email = 'apps-admin@example.com'
  union all select 'memberships', 'memberships', to_jsonb(t) from memberships t
    where user_id = 'aa970000-0000-4000-8000-00000000000a'
      and company_id = 'ca970000-0000-4000-8000-000000000001'
  union all select 'brand_kits', 'brand_kits', to_jsonb(t) from brand_kits t
    where company_id = 'ca970000-0000-4000-8000-000000000001'
  union all select 'brand_assets', 'brand_assets', to_jsonb(t) from brand_assets t
    where company_id = 'ca970000-0000-4000-8000-000000000001'
  union all select 'company_canvas_presets', 'company_canvas_presets', to_jsonb(t)
    from company_canvas_presets t where company_id = 'ca970000-0000-4000-8000-000000000001'
  union all select 'templates', 'templates', to_jsonb(t) from templates t
    where name = 'published of apps-one'
  union all select 'template_fields', 'template_fields', to_jsonb(f)
    from template_fields f join templates t on t.id = f.template_id
    where t.name = 'published of apps-one'
  union all select 'usage_events', 'usage_events', to_jsonb(t) from usage_events t
    where company_id = 'ca970000-0000-4000-8000-000000000001'
  union all select 'generate_threads', 'generate_threads', to_jsonb(t) from generate_threads t
    where company_id = 'ca970000-0000-4000-8000-000000000001'
  union all select 'member_hints', 'member_hints', to_jsonb(t) from member_hints t
    where user_id = 'aa970000-0000-4000-8000-00000000000a'
  union all select 'user_notification_prefs', 'user_notification_prefs', to_jsonb(t)
    from user_notification_prefs t where user_id = 'aa970000-0000-4000-8000-00000000000a'
  union all select 'connected_app_grants', 'connected_app_grants', to_jsonb(t)
    from connected_app_grants t where user_id = 'aa970000-0000-4000-8000-00000000000a'
  union all select 'brand files', 'storage.objects', to_jsonb(t) from storage.objects t
    where name = 'ca970000-0000-4000-8000-000000000001/logo/mark.png'
  union all select 'avatars', 'storage.objects', to_jsonb(t) from storage.objects t
    where name = 'aa970000-0000-4000-8000-00000000000a/photo.jpg';
grant select on app_samples to authenticated;

do $$
begin
  perform assert_that('every table a client can write is tried here',
    (select coalesce(array_agg(distinct tablename::text), '{}') = '{}' from pg_policies
      where schemaname in ('public', 'storage') and permissive = 'PERMISSIVE' and cmd <> 'SELECT'
        and format('%I.%I', schemaname, tablename)::regclass not in (select tbl from app_samples)));
end $$;

-- The writes that get past the policies, each undone. An update sets a column
-- to the sample's own value, and neither it nor the delete names a row, so a
-- policy that hides a row can't make an open write look closed.
create or replace function writes_allowed() returns text[]
  language plpgsql as $$
declare
  s record;
  op text;
  col text;
  touched bigint;
  allowed text[] := '{}';
begin
  for s in select * from app_samples order by label loop
    select attname into col from pg_attribute
     where attrelid = s.tbl and attnum > 0 and not attisdropped order by attnum limit 1;
    foreach op in array array['insert', 'update', 'delete'] loop
      begin
        execute case op
          when 'insert' then format('insert into %1$s select * from jsonb_populate_record(null::%1$s, $1)', s.tbl)
          when 'update' then format(
            'update %1$s set %2$I = (select %2$I from jsonb_populate_record(null::%1$s, $1))', s.tbl, col)
          else format('delete from %s where $1 is not null', s.tbl)
        end using s.sample;
        get diagnostics touched = row_count;
        raise exception using errcode = 'P0057', message = 'undo';
      exception
        when sqlstate 'P0057' then null;
        when insufficient_privilege then touched := 0;
        -- Past the policy, and stopped by a key or a constraint.
        when integrity_constraint_violation then touched := 1;
      end;
      if touched > 0 then allowed := allowed || (s.label || ' ' || op); end if;
    end loop;
  end loop;
  return allowed;
end $$;

set role authenticated;
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
reset request.jwt.claims;
do $$
declare
  allowed text[] := writes_allowed();
  before text[] := array[
    'avatars delete', 'avatars insert', 'avatars update',
    'brand files delete', 'brand files insert', 'brand files update',
    'brand_assets delete', 'brand_assets insert', 'brand_assets update',
    'brand_kits delete', 'brand_kits insert', 'brand_kits update',
    'companies update',
    'company_canvas_presets delete', 'company_canvas_presets insert', 'company_canvas_presets update',
    'connected_app_grants delete', 'connected_app_grants insert', 'connected_app_grants update',
    'generate_threads delete', 'generate_threads insert', 'generate_threads update',
    'member_hints insert', 'member_hints update',
    'memberships delete', 'memberships insert', 'memberships update',
    'template_fields delete', 'template_fields insert', 'template_fields update',
    'templates delete', 'templates insert', 'templates update',
    'usage_events insert',
    'user_notification_prefs insert', 'user_notification_prefs update',
    'users update'];
begin
  if not before <@ allowed then
    raise exception 'FAIL: the person lost %',
      (select array_agg(w) from unnest(before) w where w <> all (allowed));
  end if;
  raise notice 'pass  the person''s own session makes every write it could before';
end $$;

set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
set request.jwt.claims = '{"client_id": "claude"}';
do $$
declare
  allowed text[] := writes_allowed();
  f text;
begin
  if allowed <> '{}' then raise exception 'FAIL: a connected app can write %', allowed; end if;
  raise notice 'pass  an app its admin connected makes none of them';

  foreach f in array array[
    $q$create_company_with_admin('Planted', 'planted')$q$,
    $q$workspace_plan('ca970000-0000-4000-8000-000000000001')$q$,
    'note_template_chat_started()',
    'mark_plus_opened()'
  ] loop
    begin
      execute 'select * from ' || f;
      raise exception 'FAIL: a connected app ran %', f;
    exception when insufficient_privilege then
      raise notice 'pass  it is refused %', split_part(f, '(', 1);
    end;
  end loop;
end $$;
reset role;

\echo ''
\echo '=== CONNECTED APPS: CUTTING ONE OFF ==='

set role authenticated;
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
set request.jwt.claims = '{"client_id": "another-app"}';
do $$
begin
  perform assert_that('an app the person never approved reads nothing',
    not exists (select 1 from companies) and not exists (select 1 from templates));
end $$;

set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
reset request.jwt.claims;
update companies set connected_apps_enabled = false
  where id = 'ca970000-0000-4000-8000-000000000001';
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
set request.jwt.claims = '{"client_id": "claude"}';
do $$
begin
  perform assert_that('turning the setting off cuts a connection at once',
    not exists (select 1 from companies)
    and not exists (select 1 from brand_kits)
    and not exists (select 1 from templates)
    and not exists (select 1 from memberships)
    and not exists (select 1 from storage.objects where bucket_id = 'brand-assets'));
end $$;

set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
reset request.jwt.claims;
update companies set connected_apps_enabled = true
  where id = 'ca970000-0000-4000-8000-000000000001';
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
set request.jwt.claims = '{"client_id": "claude"}';
do $$
begin
  perform assert_that('turning it back on restores it, with nothing to approve again',
    (select array_agg(slug) = array['apps-one'] from companies));
end $$;

-- The admin removes the member, whose app was reading a moment before.
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000b';
set request.jwt.claims = '{"client_id": "claude"}';
do $$
begin
  perform assert_that('a member''s app reads the same company',
    (select array_agg(slug) = array['apps-one'] from companies));
end $$;
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000a';
reset request.jwt.claims;
delete from memberships where user_id = 'aa970000-0000-4000-8000-00000000000b';
set request.jwt.claim.sub = 'aa970000-0000-4000-8000-00000000000b';
set request.jwt.claims = '{"client_id": "claude"}';
do $$
begin
  perform assert_that('and nothing once its person is removed',
    not exists (select 1 from companies) and not exists (select 1 from templates));
end $$;

reset role;
reset request.jwt.claim.sub;
reset request.jwt.claims;

\echo ''
\echo '=== CONNECTED APPS: ANON ==='

-- Both connections are still in the table: removing the member cut theirs off
-- without deleting it.
set role anon;
do $$
begin
  perform assert_that('anon reads no connections',
    (select count(*) from connected_app_grants) = 0);
  perform assert_that('anon approves no app',
    is_refused($q$
      insert into connected_app_grants (user_id, client_id, company_id) values
        ('aa970000-0000-4000-8000-00000000000a', 'planted', 'ca970000-0000-4000-8000-000000000001')$q$));
  perform assert_that('anon changes no connection',
    rows_reached($q$
      update connected_app_grants set company_id = 'ca970000-0000-4000-8000-000000000002'$q$) = 0);
  perform assert_that('anon removes no connection',
    rows_reached('delete from connected_app_grants') = 0);
end $$;
reset role;
