-- Connected apps: an outside app, such as Claude, that a person signs in to
-- with their SocialPaint account.
--
-- A token from Supabase's OAuth server carries a client_id claim and
-- otherwise has the person's full rights: its scopes don't limit the
-- database. So the limit lives here. Every tenant policy already goes
-- through current_company_ids() or is_company_admin() (0002, 0006), so both
-- learn about connected apps, and a table added later is covered as long as
-- its policies use them too:
--
--  - current_company_ids(): a connected app reaches one company, the one the
--    person approved it for, and only while that company allows it.
--  - is_company_admin(): never true for a connected app, whoever signed in.
--
-- The policies that go through neither helper get a restrictive twin below.
-- A normal session has no client_id claim, so nothing changes for the app.
--
-- DEPLOY ORDER: push this migration BEFORE the app that reads it deploys.
-- From that build on, every company read selects connected_apps_enabled;
-- without 0057 no workspace loads. Everything here is additive, so the app
-- already in production is unaffected.

-- Off until an admin allows it in Settings, Integrations.
alter table companies
  add column if not exists connected_apps_enabled boolean not null default false;

-- Which company each connection is for: one row per person and app.
create table connected_app_grants (
  user_id    uuid not null references users(id) on delete cascade,
  client_id  text not null,
  company_id uuid not null references companies(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, client_id)
);
create index connected_app_grants_company_idx on connected_app_grants (company_id);
alter table connected_app_grants enable row level security;

create function is_connected_app() returns boolean
  language sql stable set search_path = public as $$
    select (auth.jwt() ->> 'client_id') is not null
  $$;

-- The one company this connection may use, or null. Checked on every request,
-- so turning the setting off, or removing the person, cuts it off at once.
create function connected_app_company() returns uuid
  language sql stable security definer set search_path = public as $$
    select g.company_id
      from connected_app_grants g
      join companies c on c.id = g.company_id and c.connected_apps_enabled
      join memberships m on m.company_id = g.company_id and m.user_id = g.user_id
     where g.user_id = auth.uid()
       and g.client_id = auth.jwt() ->> 'client_id'
  $$;

create or replace function current_company_ids() returns setof uuid
  language sql stable security definer set search_path = public as $$
    select company_id from memberships
     where user_id = auth.uid()
       and (not is_connected_app() or company_id = connected_app_company())
  $$;

create or replace function is_company_admin(cid uuid) returns boolean
  language sql stable security definer set search_path = public as $$
    select not is_connected_app() and exists (
      select 1 from memberships
      where user_id = auth.uid() and company_id = cid and role = 'admin'
    )
  $$;

-- A person approves, moves and removes their own connections, from the app
-- only, and only for a company they belong to that allows it.
create policy self_read_connected_app_grants on connected_app_grants for select
  using (user_id = auth.uid() and not is_connected_app());
create policy self_insert_connected_app_grants on connected_app_grants for insert
  with check (
    user_id = auth.uid() and not is_connected_app()
    and company_id in (select current_company_ids())
    and exists (select 1 from companies c where c.id = company_id and c.connected_apps_enabled)
  );
create policy self_update_connected_app_grants on connected_app_grants for update
  using (user_id = auth.uid() and not is_connected_app())
  with check (
    user_id = auth.uid()
    and company_id in (select current_company_ids())
    and exists (select 1 from companies c where c.id = company_id and c.connected_apps_enabled)
  );
create policy self_delete_connected_app_grants on connected_app_grants for delete
  using (user_id = auth.uid() and not is_connected_app());

-- What the two helpers don't cover: rows a person owns whatever the company.
create policy app_session_only on generate_threads as restrictive for all
  using (not is_connected_app()) with check (not is_connected_app());
create policy app_session_only on member_hints as restrictive for all
  using (not is_connected_app()) with check (not is_connected_app());
create policy app_session_only on user_notification_prefs as restrictive for all
  using (not is_connected_app()) with check (not is_connected_app());
create policy app_session_only on billing_accounts as restrictive for all
  using (not is_connected_app()) with check (not is_connected_app());
create policy app_session_only_insert on usage_events as restrictive for insert
  with check (not is_connected_app());
create policy app_session_only_update on users as restrictive for update
  using (not is_connected_app());
create policy app_session_only_delete on memberships as restrictive for delete
  using (not is_connected_app());
create policy connected_app_reads_its_company on memberships as restrictive for select
  using (not is_connected_app() or company_id = connected_app_company());

-- Files: a connected app may read its company's, never write one.
create policy app_session_only_insert on storage.objects as restrictive for insert
  with check (not is_connected_app());
create policy app_session_only_update on storage.objects as restrictive for update
  using (not is_connected_app());
create policy app_session_only_delete on storage.objects as restrictive for delete
  using (not is_connected_app());

-- Runs with full rights and only checked for a signed-in person (0006).
create or replace function public.create_company_with_admin(p_name text, p_slug text)
  returns public.companies
  language plpgsql security definer set search_path = public as $$
declare
  c public.companies;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if is_connected_app() then
    raise exception 'Not available to connected apps' using errcode = '42501';
  end if;
  insert into companies (name, slug) values (p_name, p_slug) returning * into c;
  insert into memberships (user_id, company_id, role) values (auth.uid(), c.id, 'admin');
  return c;
end $$;

-- Both stay callable by everyone, signed out included: policies call them as
-- the person asking, and they only ever describe the caller's own token.
