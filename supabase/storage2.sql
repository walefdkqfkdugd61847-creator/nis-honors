-- v15: مخزن صور الأسئلة. شغّله بعد v15.sql.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('exam-images', 'exam-images', false, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "exam images read" on storage.objects;
create policy "exam images read" on storage.objects for select to authenticated using (bucket_id = 'exam-images');
drop policy if exists "exam images admin write" on storage.objects;
create policy "exam images admin write" on storage.objects for insert to authenticated with check (bucket_id = 'exam-images' and public.my_role() = 'admin');
drop policy if exists "exam images admin delete" on storage.objects;
create policy "exam images admin delete" on storage.objects for delete to authenticated using (bucket_id = 'exam-images' and public.my_role() = 'admin');
