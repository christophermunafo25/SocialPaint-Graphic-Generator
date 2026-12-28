-- Templates (0006, 0026): a member reads their company's published templates
-- and the fields on them. Drafts, and every change to a template or a field,
-- are for that company's admins, and so is the record of what was done with
-- them: who opened and downloaded what, and each public link's history.
-- Another company reads none of it and changes none of it. Against the real
-- policies, applied from the real migrations.
--
-- The writes that have to come to nothing carry no filter, for the reason
-- 22_people.sql gives.
--
-- Seeds its own companies, like 50_generate_threads.sql. assert_that,
-- is_refused and rows_reached come from 20_checks.sql.

\set ON_ERROR_STOP on
\pset pager off

insert into auth.users (id, email) values
  ('aa240000-0000-4000-8000-00000000000a', 'templates-admin-a@example.com'),
  ('aa240000-0000-4000-8000-00000000000b', 'templates-member-a@example.com'),
  ('bb240000-0000-4000-8000-00000000000a', 'templates-admin-b@example.com'),
  -- A member of A who runs B, here for the reason 22_people.sql gives.
  ('ab240000-0000-4000-8000-00000000000a', 'templates-both@example.com');

insert into companies (id, name, slug) values
  ('ca240000-0000-4000-8000-00000000000a', 'Templates A', 'templates-a'),
  ('cb240000-0000-4000-8000-00000000000b', 'Templates B', 'templates-b');

insert into memberships (user_id, company_id, role) values
  ('aa240000-0000-4000-8000-00000000000a', 'ca240000-0000-4000-8000-00000000000a', 'admin'),
  ('aa240000-0000-4000-8000-00000000000b', 'ca240000-0000-4000-8000-00000000000a', 'member'),
  ('bb240000-0000-4000-8000-00000000000a', 'cb240000-0000-4000-8000-00000000000b', 'admin'),
  ('ab240000-0000-4000-8000-00000000000a', 'ca240000-0000-4000-8000-00000000000a', 'member'),
  ('ab240000-0000-4000-8000-00000000000a', 'cb240000-0000-4000-8000-00000000000b', 'admin');

insert into templates (id, company_id, name, status, canvas_width, canvas_height) values
  ('7a240000-0000-4000-8000-000000000001', 'ca240000-0000-4000-8000-00000000000a',
   'A published', 'published', 1080, 1080),
  ('7a240000-0000-4000-8000-000000000002', 'ca240000-0000-4000-8000-00000000000a',
   'A draft', 'draft', 1080, 1080),
  ('7b240000-0000-4000-8000-000000000001', 'cb240000-0000-4000-8000-00000000000b',
   'B published', 'published', 1080, 1080);

-- A template holds one field per key. Every key here is its own, so that rule
-- is never what stops a field from landing on another template.
insert into template_fields (template_id, field_key, label, type, x, y, width, height) values
  ('7a240000-0000-4000-8000-000000000001', 'a_headline', 'Headline', 'text', 0, 0, 100, 100),
  ('7a240000-0000-4000-8000-000000000002', 'a_offer', 'Offer', 'text', 0, 0, 100, 100),
  ('7b240000-0000-4000-8000-000000000001', 'b_quote', 'Quote', 'text', 0, 0, 100, 100);

insert into usage_events (company_id, template_id, action) values
  ('ca240000-0000-4000-8000-00000000000a', '7a240000-0000-4000-8000-000000000001', 'open'),
  ('cb240000-0000-4000-8000-00000000000b', '7b240000-0000-4000-8000-000000000001', 'open');

insert into template_links (id, template_id, token_hash) values
  ('1a240000-0000-4000-8000-000000000001', '7a240000-0000-4000-8000-000000000001',
   encode(sha256('token-templates-a'::bytea), 'hex')),
  ('1b240000-0000-4000-8000-000000000001', '7b240000-0000-4000-8000-000000000001',
   encode(sha256('token-templates-b'::bytea), 'hex'));
insert into template_link_events (link_id, company_id, action) values
  ('1a240000-0000-4000-8000-000000000001', 'ca240000-0000-4000-8000-00000000000a', 'created'),
  ('1b240000-0000-4000-8000-000000000001', 'cb240000-0000-4000-8000-00000000000b', 'created');

\echo ''
\echo '=== TEMPLATES: WHO READS WHAT ==='

set role authenticated;
set request.jwt.claim.sub = 'aa240000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member reads their company''s published templates, not its drafts',
    (select array_agg(name) from templates) = array['A published']);
  perform assert_that('a member reads the fields of a published template, not of a draft',
    (select array_agg(field_key) from template_fields) = array['a_headline']);
  perform assert_that('a member reads no opens or downloads',
    (select count(*) from usage_events) = 0);
  perform assert_that('a member reads no link''s history',
    (select count(*) from template_link_events) = 0);
end $$;

set request.jwt.claim.sub = 'bb240000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin reads their own templates alone',
    (select array_agg(name) from templates) = array['B published']);
  perform assert_that('another company''s admin reads their own templates'' fields alone',
    (select array_agg(field_key) from template_fields) = array['b_quote']);
  perform assert_that('another company''s admin reads their own opens and downloads alone',
    (select array_agg(template_id) from usage_events)
      = array['7b240000-0000-4000-8000-000000000001'::uuid]);
  perform assert_that('another company''s admin reads their own links'' history alone',
    (select array_agg(link_id) from template_link_events)
      = array['1b240000-0000-4000-8000-000000000001'::uuid]);
end $$;

set request.jwt.claim.sub = 'aa240000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin reads their drafts too',
    (select array_agg(name order by name) from templates) = array['A draft', 'A published']);
  perform assert_that('an admin reads the fields of a draft too',
    (select array_agg(field_key order by field_key) from template_fields)
      = array['a_headline', 'a_offer']);
  perform assert_that('an admin reads their company''s opens and downloads',
    (select array_agg(template_id) from usage_events)
      = array['7a240000-0000-4000-8000-000000000001'::uuid]);
  perform assert_that('an admin reads their links'' history',
    (select array_agg(link_id) from template_link_events)
      = array['1a240000-0000-4000-8000-000000000001'::uuid]);
end $$;

\echo ''
\echo '=== TEMPLATES: A MEMBER CHANGES NOTHING ==='

set request.jwt.claim.sub = 'aa240000-0000-4000-8000-00000000000b';
do $$
begin
  perform assert_that('a member can''t add a template',
    is_refused($q$
      insert into templates (company_id, name, canvas_width, canvas_height) values
        ('ca240000-0000-4000-8000-00000000000a', 'Planted', 1080, 1080)$q$));
  perform assert_that('a member changes no template',
    rows_reached($q$update templates set name = 'Renamed'$q$) = 0);
  perform assert_that('a member deletes no template',
    rows_reached('delete from templates') = 0);

  perform assert_that('a member can''t add a field to a template',
    is_refused($q$
      insert into template_fields (template_id, field_key, label, type, x, y, width, height) values
        ('7a240000-0000-4000-8000-000000000001', 'planted', 'Planted', 'text', 0, 0, 100, 100)$q$));
  perform assert_that('a member changes no field',
    rows_reached($q$update template_fields set label = 'Renamed'$q$) = 0);
  perform assert_that('a member deletes no field',
    rows_reached('delete from template_fields') = 0);
end $$;

\echo ''
\echo '=== TEMPLATES: ANOTHER COMPANY''S ADMIN STAYS IN THEIR OWN ==='

-- Rolled back, so every template is still there for what follows.
begin;
set local request.jwt.claim.sub = 'bb240000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('another company''s admin can''t add a template to this one',
    is_refused($q$
      insert into templates (company_id, name, canvas_width, canvas_height) values
        ('ca240000-0000-4000-8000-00000000000a', 'Planted', 1080, 1080)$q$));
  perform assert_that('another company''s admin can''t move a template into this one',
    is_refused($q$
      update templates set company_id = 'ca240000-0000-4000-8000-00000000000a'$q$));
  perform assert_that('another company''s admin changes their own templates alone',
    rows_reached($q$update templates set name = 'Renamed'$q$) = 1);

  perform assert_that('another company''s admin can''t add a field to this one''s template',
    is_refused($q$
      insert into template_fields (template_id, field_key, label, type, x, y, width, height) values
        ('7a240000-0000-4000-8000-000000000001', 'planted', 'Planted', 'text', 0, 0, 100, 100)$q$));
  perform assert_that('another company''s admin can''t move a field onto this one''s template',
    is_refused($q$
      update template_fields set template_id = '7a240000-0000-4000-8000-000000000001'$q$));
  perform assert_that('another company''s admin changes their own templates'' fields alone',
    rows_reached($q$update template_fields set label = 'Renamed'$q$) = 1);

  perform assert_that('another company''s admin can''t record an open or a download here',
    is_refused($q$
      insert into usage_events (company_id, template_id, action) values
        ('ca240000-0000-4000-8000-00000000000a', '7a240000-0000-4000-8000-000000000001', 'open')$q$));

  -- Fields first: a template takes its own with it.
  perform assert_that('another company''s admin deletes their own templates'' fields alone',
    rows_reached('delete from template_fields') = 1);
  perform assert_that('another company''s admin deletes their own templates alone',
    rows_reached('delete from templates') = 1);
end $$;
rollback;

\echo ''
\echo '=== TEMPLATES: A MEMBER WHO RUNS ANOTHER COMPANY IS STILL A MEMBER ==='

set request.jwt.claim.sub = 'ab240000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('a member who runs another company reads this one''s published templates, not its drafts',
    (select array_agg(name order by name) from templates) = array['A published', 'B published']);
  perform assert_that('a member who runs another company reads that one''s public links alone',
    (select array_agg(id) from template_links)
      = array['1b240000-0000-4000-8000-000000000001'::uuid]);

  perform assert_that('a member who runs another company changes that one''s templates alone',
    rows_reached($q$update templates set name = 'B published'$q$) = 1);
  perform assert_that('a member who runs another company can''t move a template into this one',
    is_refused($q$
      update templates set company_id = 'ca240000-0000-4000-8000-00000000000a'$q$));
  perform assert_that('a member who runs another company changes that one''s fields alone',
    rows_reached($q$update template_fields set label = 'Quote'$q$) = 1);
  perform assert_that('a member who runs another company can''t add a field to this one''s template',
    is_refused($q$
      insert into template_fields (template_id, field_key, label, type, x, y, width, height) values
        ('7a240000-0000-4000-8000-000000000001', 'planted', 'Planted', 'text', 0, 0, 100, 100)$q$));
end $$;

\echo ''
\echo '=== TEMPLATES: WHAT THE ADMIN CAN DO ==='

begin;
set local request.jwt.claim.sub = 'aa240000-0000-4000-8000-00000000000a';
do $$
begin
  perform assert_that('an admin adds a template',
    rows_reached($q$
      insert into templates (id, company_id, name, canvas_width, canvas_height) values
        ('7a240000-0000-4000-8000-000000000003', 'ca240000-0000-4000-8000-00000000000a',
         'A new', 1080, 1080)$q$) = 1);
  perform assert_that('an admin adds a field to a template',
    rows_reached($q$
      insert into template_fields (template_id, field_key, label, type, x, y, width, height) values
        ('7a240000-0000-4000-8000-000000000003', 'a_new', 'New', 'text', 0, 0, 100, 100)$q$) = 1);
  perform assert_that('an admin changes a template',
    rows_reached($q$
      update templates set status = 'published'
       where id = '7a240000-0000-4000-8000-000000000003'$q$) = 1);
  perform assert_that('an admin changes a field',
    rows_reached($q$
      update template_fields set label = 'Renamed'
       where template_id = '7a240000-0000-4000-8000-000000000003'$q$) = 1);
  perform assert_that('an admin deletes a field',
    rows_reached($q$
      delete from template_fields
       where template_id = '7a240000-0000-4000-8000-000000000003'$q$) = 1);
  perform assert_that('an admin deletes a template',
    rows_reached($q$
      delete from templates where id = '7a240000-0000-4000-8000-000000000003'$q$) = 1);
end $$;
rollback;
reset role;
reset request.jwt.claim.sub;

\echo ''
\echo '=== TEMPLATES: ANON ==='

set role anon;
do $$
begin
  perform assert_that('anon reads no fields', (select count(*) from template_fields) = 0);
  perform assert_that('anon adds no template',
    is_refused($q$
      insert into templates (company_id, name, canvas_width, canvas_height) values
        ('ca240000-0000-4000-8000-00000000000a', 'Planted', 1080, 1080)$q$));
  perform assert_that('anon changes no template',
    rows_reached($q$update templates set name = 'Renamed'$q$) = 0);
  perform assert_that('anon adds no field',
    is_refused($q$
      insert into template_fields (template_id, field_key, label, type, x, y, width, height) values
        ('7a240000-0000-4000-8000-000000000001', 'planted', 'Planted', 'text', 0, 0, 100, 100)$q$));
  perform assert_that('anon changes no field',
    rows_reached($q$update template_fields set label = 'Renamed'$q$) = 0);
  perform assert_that('anon deletes no field', rows_reached('delete from template_fields') = 0);
  perform assert_that('anon deletes no template', rows_reached('delete from templates') = 0);
  perform assert_that('anon records no opens or downloads',
    is_refused($q$
      insert into usage_events (company_id, template_id, action) values
        ('ca240000-0000-4000-8000-00000000000a', '7a240000-0000-4000-8000-000000000001', 'open')$q$));
end $$;
reset role;
