-- شغّل مرة واحدة: يسمح للمستخدم بتعديل اسمه فقط (بدون لمس الدور).
create or replace function public.update_my_name(new_name text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set full_name = left(trim(new_name), 80)
  where id = auth.uid() and length(trim(new_name)) >= 2;
$$;
revoke all on function public.update_my_name(text) from public, anon;
grant execute on function public.update_my_name(text) to authenticated;
