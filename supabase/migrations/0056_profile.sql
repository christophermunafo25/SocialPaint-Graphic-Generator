-- Profiles you edit in Settings, Account: a photo, and an email that follows
-- a confirmed change.
--
-- DEPLOY ORDER: push this migration BEFORE the app that reads it deploys.
-- From that build on, Settings, Account and People select users.avatar_path
-- and upload to the avatars bucket; without 0056 both fail to load. Every
-- change here is additive, so the app already in production is unaffected.
--
--  - users.avatar_path: the profile photo as a bucket-qualified reference,
--    "avatars/<user id>/<random>.jpg" (src/lib/stores/storageRef.ts). Every
--    upload gets a new name, so a cached copy is never the old face; the app
--    deletes the previous object after it writes the new reference. Null is
--    initials. self_update_users (0006) already lets a person write their
--    own row and nobody else's, so no users policy changes. A check keeps
--    the reference inside the owner's own folder, whatever a client writes.
--
--  - The avatars bucket, private like the other two since 0025: the app signs
--    a short-lived URL to show a photo. A photo is a cropped 512 square JPEG,
--    so 2 MB is generous.
--
--  - Storage policies for that bucket alone. The first folder is the owner's
--    user id. You write, replace and delete under your own folder only. You
--    read your own photos, and an admin reads the photos of their
--    workspace's members: the same people read_users lets read a name, since
--    its memberships subquery runs under read_memberships (your own rows,
--    or every row of a workspace you administer). People, the one screen
--    that shows other people's photos, is admin-only. The
--    folder is compared as TEXT, never cast, for the reason 0025 gives: a
--    select policy runs over every row a storage query touches, and one
--    stray name that is not a UUID would make a cast throw for everyone.
--
--  - auth.users -> public.users email mirror on UPDATE. handle_new_user (0006)
--    copies the email once, when the account is made. A change made in
--    Settings applies to auth.users once it is confirmed; this trigger
--    carries it into public.users, where People and invites read it. A stale
--    public.users row that already holds the new address (users.email is
--    unique) must not fail the confirmation inside GoTrue's transaction, so
--    that case logs a warning and leaves public.users as it was.

alter table users add column if not exists avatar_path text;

alter table users drop constraint if exists users_avatar_path_own_folder;
alter table users add constraint users_avatar_path_own_folder
  check (avatar_path is null or avatar_path like 'avatars/' || id::text || '/%');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists avatar_read on storage.objects;
create policy avatar_read on storage.objects for select
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or (storage.foldername(name))[1] in (
        select m.user_id::text from memberships m
        where m.company_id in (select current_company_ids())
      )
    )
  );

drop policy if exists avatar_insert on storage.objects;
create policy avatar_insert on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatar_update on storage.objects;
create policy avatar_update on storage.objects for update
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatar_delete on storage.objects;
create policy avatar_delete on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function public.handle_user_email_change() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    begin
      update public.users set email = new.email where id = new.id;
    exception when unique_violation then
      raise warning 'public.users already has %, so user % keeps their old email there',
        new.email, new.id;
    end;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();
