-- v16: مخزن تسليمات الواجبات. شغّله بعد v16.sql.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('submissions', 'submissions', false, 8388608, array['application/pdf','image/png','image/jpeg','image/webp','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "submissions owner write" on storage.objects;
create policy "submissions owner write" on storage.objects for insert to authenticated with check (bucket_id = 'submissions' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "submissions owner update" on storage.objects;
create policy "submissions owner update" on storage.objects for update to authenticated using (bucket_id = 'submissions' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "submissions owner or staff read" on storage.objects;
create policy "submissions owner or staff read" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() in ('admin','moderator','teacher')));
drop policy if exists "submissions owner delete" on storage.objects;
create policy "submissions owner delete" on storage.objects for delete to authenticated using (bucket_id = 'submissions' and (storage.foldername(name))[1] = auth.uid()::text);
