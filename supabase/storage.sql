-- v12: تخزين الملفات (Supabase Storage). شغّله مرة واحدة بعد v12.sql.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('library', 'library', false, 10485760, array['application/pdf','image/png','image/jpeg','image/webp','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('attachments', 'attachments', false, 5242880, array['application/pdf','image/png','image/jpeg','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "library read" on storage.objects;
create policy "library read" on storage.objects for select to authenticated using (bucket_id = 'library');
drop policy if exists "library admin write" on storage.objects;
create policy "library admin write" on storage.objects for insert to authenticated with check (bucket_id = 'library' and public.my_role() = 'admin');
drop policy if exists "library admin delete" on storage.objects;
create policy "library admin delete" on storage.objects for delete to authenticated using (bucket_id = 'library' and public.my_role() = 'admin');

drop policy if exists "attachments owner or staff read" on storage.objects;
create policy "attachments owner or staff read" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() in ('admin','moderator')));
drop policy if exists "attachments owner write" on storage.objects;
create policy "attachments owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "attachments owner delete" on storage.objects;
create policy "attachments owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() = 'admin'));
