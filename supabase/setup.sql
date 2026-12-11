-- شغّل هذا الملف مرة واحدة بعد schema.sql
-- ينشئ صف profile تلقائيًا لكل مستخدم جديد (دور الطالب افتراضيًا).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 'student')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- لو سجّلت حسابات قبل تشغيل هذا الملف، أنشئ لها profiles:
insert into public.profiles (id, full_name, role)
select id, coalesce(raw_user_meta_data->>'full_name', split_part(email,'@',1)), 'student' from auth.users
on conflict (id) do nothing;

-- لترقية حسابك إلى مدير (غيّر البريد ثم شغّل السطر):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
