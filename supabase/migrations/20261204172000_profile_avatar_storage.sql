begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_public_read'
  ) then
    create policy typerace_avatars_public_read
      on storage.objects
      for select
      to public
      using (bucket_id = 'avatars');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_owner_insert'
  ) then
    create policy typerace_avatars_owner_insert
      on storage.objects
      for insert
      to authenticated
      with check (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_owner_update'
  ) then
    create policy typerace_avatars_owner_update
      on storage.objects
      for update
      to authenticated
      using (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      )
      with check (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_owner_delete'
  ) then
    create policy typerace_avatars_owner_delete
      on storage.objects
      for delete
      to authenticated
      using (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_owner_insert_fence'
  ) then
    create policy typerace_avatars_owner_insert_fence
      on storage.objects
      as restrictive
      for insert
      to authenticated
      with check (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_owner_update_fence'
  ) then
    create policy typerace_avatars_owner_update_fence
      on storage.objects
      as restrictive
      for update
      to authenticated
      using (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      )
      with check (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'typerace_avatars_owner_delete_fence'
  ) then
    create policy typerace_avatars_owner_delete_fence
      on storage.objects
      as restrictive
      for delete
      to authenticated
      using (
        bucket_id = 'avatars'
        and storage.foldername(name) = array[(select auth.uid())::text]
        and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
      );
  end if;
end
$$;

notify pgrst, 'reload schema';
commit;
