-- Creative Studio (Vidu) video output. Generated videos are stored in a Supabase Storage bucket
-- rather than in Postgres, because 4K clips can be 50-150 MB. The run's result JSON keeps the
-- public playback URL, the cover URL and the Vidu task id, so no extra metadata table is needed;
-- "My creations" lists completed runs with mode = 'video'.
--
-- The server uploads with the service-role key (which bypasses RLS). The bucket is public so the
-- browser can play the finished video straight from the Supabase CDN.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'studio-videos', 'studio-videos', true, 209715200,
  array['video/mp4', 'image/jpeg', 'image/webp', 'image/png']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read of objects in this bucket (so the public playback URL works); writes stay limited to
-- the service role, which bypasses RLS.
drop policy if exists "studio-videos public read" on storage.objects;
create policy "studio-videos public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'studio-videos');
