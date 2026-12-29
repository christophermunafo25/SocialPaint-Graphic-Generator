-- Minimal stand-ins for the parts of a Supabase project that the migrations
-- reference but that a bare Postgres does not have: the auth schema, the
-- storage schema, and the three PostgREST roles.
--
-- These are STUBS for the surfaces the migrations touch. The policies,
-- functions, grants, and cascades under test are the REAL ones, applied from
-- the real migration files in order.

do $$
declare r record;
begin
  for r in select * from (values
      ('anon', false), ('authenticated', false),
      ('service_role', true), ('supabase_auth_admin', false)
    ) as t(name, bypass) loop
    if not exists (select 1 from pg_roles where rolname = r.name) then
      execute format('create role %I nologin %s', r.name,
                     case when r.bypass then 'bypassrls' else '' end);
    end if;
  end loop;
end $$;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb default '{}'
);

-- Supabase's auth.uid() reads the request's JWT claims. The stub reads a GUC
-- so a test can become a specific user with `set local`.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

-- auth.jwt() is every claim, and null when there is no token. A test becomes
-- a connected app (0057) by putting a client_id in them.
create function auth.jwt() returns jsonb language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb
$$;

-- Supabase's OAuth server keeps an app's request to connect here until its
-- code is used, and no client role may read it. `resource` is the address the
-- app was given (0058). Only the columns the migrations read.
create type auth.oauth_authorization_status as enum ('pending', 'approved', 'denied', 'expired');
create table auth.oauth_authorizations (
  id uuid primary key default gen_random_uuid(),
  authorization_id text not null unique,
  client_id uuid not null,
  user_id uuid references auth.users(id) on delete cascade,
  resource text,
  status auth.oauth_authorization_status not null default 'pending',
  expires_at timestamptz not null default now() + interval '10 minutes'
);

create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text not null,
  owner uuid,
  -- One object per name in a bucket, as on Supabase. An upload with upsert
  -- overwrites through it (insert ... on conflict do update).
  unique (bucket_id, name)
);
-- Supabase's definition: the folders of a path, every segment except the last
-- (the file name). So an object at a bucket's root has no first folder, and
-- a policy that reads (storage.foldername(name))[1] gets null for it.
create function storage.foldername(name text) returns text[]
  language sql immutable as $$
    select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1]
  $$;
-- Supabase ships storage.objects with row level security on, and the client
-- roles reach it through these grants; the policies decide the rest. The
-- service role holds the same grants and bypasses the policies.
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;

grant usage on schema public, auth, storage to anon, authenticated, service_role;
-- Mirrors the default privileges a real Supabase project applies to tables and
-- functions created by `postgres` — without them the column-grant tightening
-- in 0026, and every "revoke ... from anon" on a function, would have nothing
-- to tighten and the checks would pass vacuously.
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to anon, authenticated, service_role;
