-- One connector address per company.
--
-- Every company has its own address to add to Claude, and an approval is for
-- the company at it:
--
--   https://<project>.supabase.co/functions/v1/mcp/<connector_code>
--
-- An app names the address it was given when it asks to connect, and
-- Supabase's OAuth server keeps it with the request, as `resource`. An
-- approval counts for the company at that address, from someone in it, and for
-- nothing else.
--
-- DEPLOY ORDER: this migration, then mcp, then the app.
--  - mcp finds the company by its connector_code, and has to name the
--    company's own address before the app can approve anything at it.
--  - From the new app on, every company read selects connector_code; without
--    0058 no workspace loads. The app already in production keeps working,
--    except that it can't approve a connection: that waits for the new one.
--  - Connections made before this end here, at the push.

-- Filled in by the database, for every company here and every one to come.
alter table companies
  add column connector_code text not null unique
    default replace(gen_random_uuid()::text, '-', '')
    check (connector_code ~ '^[0-9a-f]{32}$');

-- Which company a request is for. No row when it isn't open to the person
-- asking: unknown, answered, run out or someone else's. A row with no company
-- when it is open and names none of theirs.
--
-- The whole address has to match, host included. A token's issuer is this
-- project's own address with /auth/v1 after it, so nothing is written down
-- here that differs between projects. plpgsql, because the OAuth server makes
-- its own table and this has to load without it.
create function connected_app_request_company(p_authorization_id text)
  returns table (company_id uuid)
  language plpgsql stable security definer set search_path = '' as $$
begin
  return query
    select (
      select c.id
        from public.companies c
        join public.memberships m on m.company_id = c.id and m.user_id = auth.uid()
       where rtrim(a.resource, '/')
           = replace(auth.jwt() ->> 'iss', '/auth/v1', '/functions/v1/mcp/') || c.connector_code
    )
      from auth.oauth_authorizations a
     where a.authorization_id = p_authorization_id
       and a.status = 'pending'
       and a.expires_at > now()
       and (a.user_id is null or a.user_id = auth.uid())
       and not public.is_connected_app();
end $$;

-- Approves a request for the company it names, while that company allows it.
-- The only way in: the app and the company come from the request itself, not
-- from whoever calls this. Approving the same app again moves it.
create function approve_connected_app(p_authorization_id text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.connected_app_grants (user_id, client_id, company_id)
    select auth.uid(), a.client_id::text, c.id
      from public.connected_app_request_company(p_authorization_id) r
      join public.companies c on c.id = r.company_id and c.connected_apps_enabled
      join auth.oauth_authorizations a on a.authorization_id = p_authorization_id
    on conflict (user_id, client_id) do update set company_id = excluded.company_id;
  if not found then
    raise exception 'This request can''t be approved' using errcode = '42501';
  end if;
end $$;

drop policy self_insert_connected_app_grants on connected_app_grants;
drop policy self_update_connected_app_grants on connected_app_grants;

revoke all on function connected_app_request_company(text) from public, anon;
revoke all on function approve_connected_app(text) from public, anon;
grant execute on function connected_app_request_company(text) to authenticated;
grant execute on function approve_connected_app(text) to authenticated;

-- Every company shared one address until now, and mcp stops answering there.
-- Whoever has a connection from it connects again, at their company's own.
delete from connected_app_grants;
