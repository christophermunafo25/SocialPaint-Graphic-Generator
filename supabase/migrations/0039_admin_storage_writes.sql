-- Only admins write the brand and template buckets
-- (docs/design/generate-designs/PROMPT.md §16, CJ decision D9).
--
-- 0006 let any member insert or update objects under their company's prefix
-- in brand-assets and template-backgrounds. Every upload the app makes is by
-- an admin (Brand Studio, the Template Builder, onboarding's creating admin)
-- or by an Edge Function with the service role, which bypasses these
-- policies. Generate now reuses template artwork automatically, so a member
-- must not be able to overwrite a piece that other members' designs place.
-- Deletes were already admin-only; reads are unchanged (0025). The first path
-- segment is compared as text, as 0025 does, so a malformed name fails
-- closed instead of failing the query on a uuid cast.
drop policy tenant_insert_storage on storage.objects;
drop policy tenant_update_storage on storage.objects;

create policy tenant_insert_storage on storage.objects for insert
  with check (
    bucket_id in ('brand-assets', 'template-backgrounds')
    and exists (
      select 1 from current_company_ids() c
      where c::text = (storage.foldername(name))[1] and is_company_admin(c))
  );
create policy tenant_update_storage on storage.objects for update
  using (
    bucket_id in ('brand-assets', 'template-backgrounds')
    and exists (
      select 1 from current_company_ids() c
      where c::text = (storage.foldername(name))[1] and is_company_admin(c))
  )
  with check (
    bucket_id in ('brand-assets', 'template-backgrounds')
    and exists (
      select 1 from current_company_ids() c
      where c::text = (storage.foldername(name))[1] and is_company_admin(c))
  );
